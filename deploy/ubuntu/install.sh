#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
[[ $EUID == 0 ]] || { echo "Run with sudo." >&2; exit 1; }
image=${1:-mislam094/qrit@sha256:8dc6ff3e726d2f45c671e2232e66200dab247366fe4281ca4173ac911b8d9de7}
[[ "$image" =~ ^mislam094/qrit@sha256:[a-f0-9]{64}$ ]] || { echo "Expected mislam094/qrit@sha256:<digest>" >&2; exit 1; }
[[ -s /etc/qrit/server.env ]] || { echo "Prepare /etc/qrit/server.env first." >&2; exit 1; }
systemctl enable --now docker.service
/usr/bin/docker pull "$image"
install -d -m 0755 /usr/local/lib/qrit
install -m 0755 run.sh /usr/local/lib/qrit/run.sh
install -m 0755 qritctl /usr/local/sbin/qritctl
install -m 0644 qrit.service /etc/systemd/system/qrit.service
printf '%s\n' "$image" > /etc/qrit/image
systemctl daemon-reload
systemctl enable qrit.service
systemctl restart qrit.service
for attempt in {1..45}; do
  if [[ $(/usr/local/sbin/qritctl health 2>/dev/null || true) == healthy ]]; then
    echo "QR it is healthy."
    exit 0
  fi
  sleep 2
done
echo "Health check failed. Check sudo qritctl logs and MySQL connectivity." >&2
exit 1
