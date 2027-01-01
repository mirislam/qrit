#!/bin/bash
# Run only in a disposable, network-isolated test container.
set -euo pipefail
[[ -f /.dockerenv && ${QR_DEPLOY_TEST:-} == isolated && ! -e /etc/qrit ]] || exit 1
mkdir -p /etc/qrit /etc/systemd/system /legacy/qr /usr/local/sbin
echo sample > /legacy/qr/example
chown -R 1000:1000 /legacy
echo STORAGE_DIR=/srv/qrit/storage > /etc/qrit/server.env
cat >/usr/bin/systemctl <<'MOCK'
#!/bin/bash
echo "$*" >>/tmp/services
MOCK
cat >/usr/bin/docker <<'MOCK'
#!/bin/bash
set -eu
echo "$*" >>/tmp/calls
case "$1 $2" in
  "volume ls") echo qrit-storage ;;
  "volume inspect") echo /legacy ;;
  "pull mislam094/qrit:latest") echo "${LATEST:-1.0.0}" > /tmp/pulled ;;
  "pull "*) echo "${2##*:}" > /tmp/pulled ;;
  "image inspect")
    name=${!#}
    [[ $name != *:latest ]] || name=$(cat /tmp/pulled)
    echo "${name##*:}" ;;
  "inspect --format") echo healthy ;;
  "run --name") echo "$*" ;;
  *) exit 1 ;;
esac
MOCK
chmod +x /usr/bin/{docker,systemctl}
install -d -o 1000 -g 1000 /srv/qrit/storage
touch /srv/qrit/storage/conflict
if ./install.sh; then exit 1; fi
test ! -e /srv/qrit/storage/qr
unlink /srv/qrit/storage/conflict
./install.sh
cmp /legacy/qr/example /srv/qrit/storage/qr/example
qritctl version | grep -Fx mislam094/qrit:1.0.0
LATEST=1.0.1 qritctl update
qritctl version | grep -Fx mislam094/qrit:1.0.1
qritctl rollback
qritctl version | grep -Fx mislam094/qrit:1.0.0
qritctl stop
qritctl start 1.0.1
qritctl restart
touch /etc/qrit/firebase.json
args=$(/usr/local/lib/qrit/run.sh)
[[ $args == *'type=bind,src=/srv/qrit/storage,dst=/app/server/storage'* &&
   $args == *'dst=/run/firebase.json,readonly'* && $args == *'mislam094/qrit:1.0.1' ]]
[[ $(grep -c '^pull ' /tmp/calls) == 4 ]]
qritctl start
qritctl version | grep -Fx mislam094/qrit:1.0.0
echo 'STORAGE_DIR=$(touch /tmp/injected)' >/etc/qrit/server.env
if qritctl start; then exit 1; fi
test ! -f /tmp/injected
echo "Deployment controls passed"
