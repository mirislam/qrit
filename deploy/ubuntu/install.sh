#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source ./common.sh
[[ $EUID == 0 ]] || die "Run with sudo"
[[ -s /etc/qrit/server.env ]] || die "Prepare /etc/qrit/server.env first."
exec 9>/run/qrit-control.lock
flock -n 9 || die "Another QR it operation is in progress"
load_storage
systemctl enable --now docker.service
select_release "${1:-latest}"

# The old installer used a Docker-managed volume. Never merge or delete data.
legacy=
if [[ ! -e /etc/qrit/storage-migrated ]]; then
  volumes=$(docker volume ls --format '{{.Name}}')
  if grep -qx qrit-storage <<< "$volumes"; then
    legacy=$(docker volume inspect --format '{{.Mountpoint}}' qrit-storage)
    [[ -d $legacy ]] || die "Legacy volume is not locally accessible"
    [[ "$storage/" != "$legacy/"* ]] || die "Choose a directory outside the old volume"
  fi
fi
if [[ ! -e $storage ]]; then
  install -d -o 1000 -g 1000 -m 0700 -- "$storage"
fi
[[ -d $storage && $(stat -c %u -- "$storage") == 1000 ]] ||
  die "Use a dedicated storage directory owned by UID 1000"
if [[ -n $legacy && -n $(ls -A -- "$storage") ]]; then
  die "Legacy volume found. Choose an empty storage directory for migration."
fi

if systemctl is-active --quiet qrit.service; then
  systemctl stop qrit.service
  trap 'systemctl start qrit.service' ERR
fi
if [[ -n $legacy ]]; then
  cp -a -- "$legacy/." "$storage/"
  diff -qr --no-dereference -- "$legacy" "$storage"
  echo "Copied and verified qrit-storage. Original volume retained."
fi
touch /etc/qrit/storage-migrated
trap - ERR
install -d -m 0755 /usr/local/lib/qrit
install -m 0755 run.sh common.sh /usr/local/lib/qrit/
install -m 0755 qritctl /usr/local/sbin/qritctl
install -m 0644 qrit.service /etc/systemd/system/qrit.service
save_release image "$release"
systemctl daemon-reload
systemctl enable qrit.service
systemctl restart qrit.service
wait_healthy
echo "$release is healthy"
