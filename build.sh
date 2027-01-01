#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
case "${1:-test}" in
  test|publish) ;;
  *) echo "Usage: ./build.sh [test|publish [patch|minor|major]]" >&2; exit 2 ;;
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
tag=dev
if [[ ${1:-test} == publish && -n $(git status --porcelain -uno) ]]; then
  echo "Commit tracked changes before publishing." >&2
  exit 1
fi
if [[ ${1:-test} == publish ]]; then
  # Remote release tags are the shared counter, including on fresh checkouts.
  [[ $(git branch --show-current) == main ]] || { echo "Publish from main" >&2; exit 1; }
  git fetch origin main
  git merge-base --is-ancestor FETCH_HEAD "$revision" || { echo "Sync main before publishing." >&2; exit 1; }
  tags=$(git ls-remote --tags --refs origin 'refs/tags/v*')
  last=$(printf '%s\n' "$tags" | sed -nE 's@^.*refs/tags/v([0-9]+\.[0-9]+\.[0-9]+)$@\1@p' |
    sort -t. -k1,1n -k2,2n -k3,3n | tail -1)
  IFS=. read -r major minor patch <<< "${last:-0.0.0}"
  case "${2:-patch}" in
    patch) tag="$major.$minor.$((patch+1))" ;;
    minor) tag="$major.$((minor+1)).0" ;;
    major) tag="$((major+1)).0.0" ;;
    *) echo "Expected patch, minor or major" >&2; exit 2 ;;
  esac
  if [[ -z $last ]]; then tag=1.0.0; fi
  if result=$(docker buildx imagetools inspect "$image:$tag" 2>&1); then
    echo "Refusing to overwrite $image:$tag" >&2; exit 1
  elif [[ $result != *"not found"* && $result != *"manifest unknown"* ]]; then
    echo "$result" >&2; exit 1
  fi
  echo "Building $image:$tag from $revision"
fi
build() {
  git archive "$revision" Dockerfile .dockerignore client server | docker buildx build --builder "$builder" \
    --secret "id=webconfig,src=$config" --build-arg "WEB_CONFIG_HASH=$(shasum -a 256 "$config" | cut -d' ' -f1)" \
    --label "org.opencontainers.image.version=$tag" --label "org.opencontainers.image.revision=$revision" "$@" -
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
  digest() { docker buildx imagetools inspect "$1" | awk '/^Digest:/ {print $2}'; }
  published=$(digest "$image:$tag")
  [[ $published == sha256:* && $published == "$(digest "$image:latest")" ]] ||
    { echo "Registry verification failed" >&2; exit 1; }
  git tag -a "v$tag" "$revision" -m "$image:$tag $published"
  git push --atomic origin "$revision:refs/heads/main" "refs/tags/v$tag"
  echo "Published $image:$tag and latest ($published)"
fi
