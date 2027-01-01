#!/bin/bash
set -euo pipefail
source /usr/local/lib/qrit/common.sh
cd /etc/qrit
image=$(cat image)
check_release "$image"
load_storage
[[ -d $storage ]] || die "Storage directory missing: $storage"
args=()
if [[ -f firebase.json ]]; then
  args+=(--mount type=bind,src=/etc/qrit/firebase.json,dst=/run/firebase.json,readonly
         -e GOOGLE_APPLICATION_CREDENTIALS=/run/firebase.json)
fi
exec /usr/bin/docker run --name qrit --rm --init --pull never \
  --network host --read-only --cap-drop ALL --security-opt no-new-privileges \
  --tmpfs /tmp:rw,noexec,nosuid,size=32m --log-opt max-size=10m --log-opt max-file=3 \
  --env-file server.env "${args[@]}" \
  -e NODE_ENV=production -e DEV_AUTH_BYPASS=false -e HOST=127.0.0.1 \
  -e STORAGE_DIR=/app/server/storage \
  --mount "type=bind,src=$storage,dst=/app/server/storage" "$image"
