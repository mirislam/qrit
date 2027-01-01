#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
case "${1:-test}" in
  test|publish) ;;
  *) echo "Usage: ./build.sh [test|publish]" >&2; exit 2 ;;
esac
image="${IMAGE:-mislam094/qrit}"
builder="${BUILDER:-multiplatform-builder}"
config=$(mktemp)
trap 'rm -f "$config"' EXIT
# Never source env files or forward the server environment.
grep -E '^(VITE_FIREBASE_(API_KEY|AUTH_DOMAIN|PROJECT_ID|APP_ID)|SITE_(ORIGIN|GOOGLE_VERIFICATION|BING_VERIFICATION))=' client/.env > "$config"
for field in API_KEY AUTH_DOMAIN PROJECT_ID APP_ID; do
  grep -Eq "^VITE_FIREBASE_${field}=.+$" "$config" || { echo "Missing Firebase web $field" >&2; exit 1; }
done
if ! docker buildx inspect "$builder" >/dev/null 2>&1; then
  docker buildx create --name "$builder" --driver docker-container
fi
revision=$(git rev-parse HEAD)
tag="sha-${revision:0:12}"
if [[ ${1:-test} == publish && -n $(git status --porcelain -uno) ]]; then
  echo "Commit tracked changes before publishing." >&2
  exit 1
fi
build() {
  git archive HEAD Dockerfile .dockerignore client server | docker buildx build --builder "$builder" \
    --secret "id=webconfig,src=$config" --build-arg "WEB_CONFIG_HASH=$(shasum -a 256 "$config" | cut -d' ' -f1)" \
    --label "org.opencontainers.image.revision=$revision" "$@" -
}
for arch in arm64 amd64; do
  localtag="$image:test-$arch"
  build --platform "linux/$arch" --load -t "$localtag"
  docker run --rm --network none --read-only --tmpfs /tmp --platform "linux/$arch" "$localtag" \
    node --input-type=module -e '
      import {app} from "./dist/app.js";
      import {once} from "node:events";
      import {access, constants} from "node:fs/promises";
      if (!process.getuid()) throw Error("Running as root");
      await access(process.env.STORAGE_DIR, constants.R_OK);
      const server = app.listen(0,"127.0.0.1");
      await once(server,"listening");
      try {
        for (const [path,status] of [["/",200],["/privacy",200],["/api/history",401],["/missing",404]]) {
          const res = await fetch("http://127.0.0.1:"+server.address().port+path);
          if (res.status !== status) throw Error(path+" status "+res.status);
          if (status === 200 && !(await res.text()).includes("<h1>")) throw Error(path);
        }
        console.log(process.arch, "smoke checks passed");
      } finally { server.close(); }
    '
done
if [[ ${1:-test} == publish ]]; then
  build --platform linux/amd64,linux/arm64 --push -t "$image:$tag" -t "$image:latest"
  docker buildx imagetools inspect "$image:$tag"
fi
