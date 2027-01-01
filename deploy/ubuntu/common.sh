# Shared by the one-time installer, qritctl and systemd. Run as root.
repo=mislam094/qrit
version_re='^[0-9]+\.[0-9]+\.[0-9]+$'
die() { echo "$*" >&2; exit 1; }

load_storage() {
  local paths
  mapfile -t paths < <(sed -n 's/^STORAGE_DIR=//p' /etc/qrit/server.env | tr -d '\r')
  storage=${paths[0]:-}
  [[ ${#paths[@]} == 1 && $storage == /* && $storage != / && $storage != *,* &&
     $(realpath -m -- "$storage") == "$storage" ]] ||
    die "Set STORAGE_DIR once to a dedicated absolute host path, e.g. /var/lib/qrit/storage (no symlinks or trailing slash)."
}

select_release() {
  local requested=$1 pulled version
  [[ $requested == latest || $requested =~ $version_re ]] || die "Expected latest or X.Y.Z"
  docker pull "$repo:$requested"
  pulled=$(docker image inspect --format '{{.Id}}' "$repo:$requested")
  version=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$pulled")
  [[ $version =~ $version_re && ($requested == latest || $requested == "$version") ]] ||
    die "Missing or mismatched release label on $repo:$requested"
  # Keep a stable, readable version tag even when latest moves.
  release="$repo:$version"
  if docker image inspect "$release" >/dev/null 2>&1; then
    [[ $(docker image inspect --format '{{.Id}}' "$release") == "$pulled" ]] ||
      die "A different image already has the local tag $release"
  else
    docker tag "$pulled" "$release"
  fi
}

check_release() {
  [[ ${1%:*} == "$repo" && ${1##*:} =~ $version_re ]] || die "Invalid stored release"
  docker image inspect "$1" >/dev/null || die "Missing local image $1. Run qritctl update ${1##*:}"
}

save_release() {
  printf '%s\n' "$2" > "/etc/qrit/$1.new"
  mv -f "/etc/qrit/$1.new" "/etc/qrit/$1"
}

wait_healthy() {
  local attempt
  for attempt in {1..45}; do
    if [[ $(docker inspect --format '{{.State.Health.Status}}' qrit 2>/dev/null || true) == healthy ]]; then
      return 0
    fi
    sleep 2
  done
  echo "Health check failed. Check sudo qritctl logs." >&2
  return 1
}
