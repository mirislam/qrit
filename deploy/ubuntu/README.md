# QR it on Ubuntu

Use a Linux host running systemd, Docker Engine and Apache. MySQL runs separately.
The container uses host networking so Apache and a local MySQL instance can
connect over loopback. Only run trusted images with this network mode.

## One-time setup or migration

Run the installer once on a new host or once to replace the old digest-based
launcher. After that, use `qritctl` from any directory. Application upgrades
require Docker Hub access only. Back up the database and saved files before
the initial migration. Keep your existing database and Firebase settings.

From the repository root, prepare the server configuration you manage.

```sh
sudo install -d -m 0700 /etc/qrit
sudoedit /etc/qrit/server.env
sudo chmod 600 /etc/qrit/server.env
```

[The launcher](run.sh) reads `/etc/qrit/server.env` using Docker's `--env-file`.
Use one unquoted `KEY=value` per line. Docker passes the values into the process.
It does not mount the env file. Start with these settings and replace the database
credentials before launch.

```dotenv
CLIENT_ORIGIN=https://qrit.snjent.com
PORT=4000
STORAGE_DIR=/var/lib/qrit/storage
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=qr_it
DB_USER=qrit
DB_PASSWORD=replace-with-your-database-password
```

### MySQL on the same host or a remote host

The image contains the web app and API. Supply an existing MySQL server.
The launcher uses [Docker host networking](https://docs.docker.com/engine/network/drivers/host/).
Express binds to `HOST=127.0.0.1` for Apache. `DB_HOST` independently selects where
the application connects to MySQL over TCP.

| MySQL location | Settings in server.env | What to check |
| --- | --- | --- |
| Native MySQL on the Ubuntu host | `DB_HOST=127.0.0.1`, `DB_PORT=3306` | MySQL listens on loopback TCP. A Unix socket alone is insufficient. |
| Separate MySQL container on that host | `DB_HOST=127.0.0.1`, `DB_PORT=3307` | For a mapping such as `127.0.0.1:3307:3306`, use the published host port. Docker Compose service names are not available over host networking. |
| Remote MySQL | `DB_HOST=db.internal.example`, `DB_PORT=3306` | Substitute the reachable private DNS name or IP and actual port. Allow the Ubuntu server's source address in both the database firewall and MySQL account grants. |

Use a dedicated database user. [Startup](../../server/src/db.ts) issues
`CREATE DATABASE IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS`. Check that
schema creation and normal reads and writes are permitted for the selected database.
The current client has no MySQL TLS configuration. For remote connections use
an encrypted tunnel or VPN. For a local tunnel use its loopback address and
listening port. A provider that requires native MySQL TLS needs additional client configuration.

To test with the MySQL CLI on Ubuntu, substitute the same host, port, user
and database. The password is prompted. Omit the database name before first creation.

```sh
mysql --protocol=TCP -h 127.0.0.1 -P 3306 -u qrit -p qr_it -e 'SELECT 1'
```

### MySQL authentication on loopback

`PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` means the driver reached MySQL but refused
to fetch an unverified authentication key. For a trusted MySQL process on
the same Ubuntu host, you can opt in via `/etc/qrit/server.env`.

```dotenv
DB_HOST=127.0.0.1
DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true
```

This defaults to off. Only literal `127.0.0.1` and `::1` qualify. The flag
is ignored for hostnames (including localhost), other IP addresses and
connections with a pinned key. Only use this setting when you trust the
local listener. A substituted key can expose the password. This option
does not encrypt queries. Recreate the container after editing the env file
with `sudo qritctl restart` once the new release is installed.

For stronger authentication, use a trusted copy of the server's
**public** RSA key. This requires an image with `DB_SERVER_PUBLIC_KEY` support.
The original `sha-9aea9527e697` release ignores this setting.

For native MySQL on Ubuntu, check the configured key location locally.

```sh
sudo mysql -NBe "SELECT @@datadir, @@caching_sha2_password_public_key_path"
```

Resolve a relative filename against the returned data directory. For the
default location, print a single env-file line with literal backslash-n escapes.

```sh
sudo awk 'BEGIN {printf "DB_SERVER_PUBLIC_KEY="} {printf "%s\\n", $0} END {print ""}' /var/lib/mysql/public_key.pem
```

Place that line unquoted in `/etc/qrit/server.env`. Never use the private key.
Restart after changes and update the pinned key if MySQL rotates it.
This protects the password exchange only. Remote queries still require
a secure transport.

### Saved files and STORAGE_DIR

| Host resource | Inside the container | Access |
| --- | --- | --- |
| Host path from `STORAGE_DIR` | `/app/server/storage` | Read/write as UID 1000 |
| Optional file `/etc/qrit/firebase.json` | `/run/firebase.json` | Read-only as UID 1000 |

Set `STORAGE_DIR` once in `/etc/qrit/server.env` to a dedicated absolute host
directory, for example `/var/lib/qrit/storage`. Replace any old `./storage`
entry. Avoid symlinks, trailing slashes and commas. The installer creates
the directory for UID 1000. The launcher bind-mounts that path read/write
and sets the in-container value to `/app/server/storage`. The database uses
relative paths for `qr/` and `logos/`. Back up the host directory and MySQL together.

On the first migration the installer stops the old service, copies the local
`qrit-storage` volume to the empty destination, compares the contents and
retains the original volume. It refuses to merge into a populated directory.
The `/etc/qrit/storage-migrated` marker prevents another import. Verify that old
QR codes download correctly before retiring any backups. To change storage
later, stop QR it, move the files preserving ownership, edit the path and restart.

### Firebase Admin SDK

The SDK is already installed in the image. Supply credentials for the same
Firebase project as the compiled web client. Choose one method.

**Service account JSON (recommended).** Copy the key on the Ubuntu machine
before starting the service. The parent directory stays accessible only to root.

```sh
sudo install -o 1000 -g 1000 -m 0400 /secure/path/service-account.json /etc/qrit/firebase.json
```

When that file exists, the launcher adds these Docker arguments automatically.

```sh
--mount type=bind,src=/etc/qrit/firebase.json,dst=/run/firebase.json,readonly
-e GOOGLE_APPLICATION_CREDENTIALS=/run/firebase.json
```

Leave the Firebase credential variables out of `server.env` in this case.
The SDK reads the [read-only mount](https://docs.docker.com/engine/storage/bind-mounts/)
using the container path. Keep the key out of Git and the image.

**Environment fields.** Alternatively, omit the JSON file and set
`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`
in `server.env`. Keep the entire private key on one line using literal `\n`
for line breaks. The server gives a complete set of these fields precedence
over the JSON file. Run `sudo qritctl restart` after rotating either credential
source or editing the env file.

### Start and verify

The installer pulls the latest release by default. To choose a specific
version, append its number to the install command. It enables Docker and
QR it on boot, starts QR it and checks database readiness. Configure Apache
to forward to 127.0.0.1 on the selected port.

```sh
sudo ./deploy/ubuntu/install.sh
sudo qritctl status
sudo qritctl health
curl -fsS http://127.0.0.1:4000/api/health
```

Use the configured port if different. Expect `database` to be `connected`
and `firebaseAdmin` to be `configured`. HTTP 200 alone checks database health.
Verify sign-in, save and re-download separately. Inspect the actual mounts
without printing credentials. The last command applies only to JSON authentication.

```sh
sudo docker inspect qrit --format '{{range .Mounts}}{{println .Source .Destination .RW}}{{end}}'
sudo docker exec qrit test -w /app/server/storage
sudo docker exec qrit test -r /run/firebase.json
```

## Operations

| Command | Effect |
| --- | --- |
| `sudo qritctl start` or `sudo qritctl update` | Pull latest and start or replace the container |
| `sudo qritctl start 1.0.0` or `sudo qritctl update 1.0.0` | Pull and run that release |
| `sudo qritctl stop` | Stop the service and remove the container, preserving files |
| `sudo qritctl restart` | Reload configuration using the installed image without pulling |
| `sudo qritctl rollback` | Switch to the previous locally retained version |
| `sudo qritctl version` | Print the selected repository and version |
| `sudo qritctl status`, `health`, `logs` | Inspect systemd, Docker health or follow logs |

The controller resolves `latest` to its release label. Docker shows a name
such as `mislam094/qrit:1.0.0`. Reboots and systemd restarts use that local
version, even if another release has appeared on Docker Hub. Keep the previous
image locally for offline rollback. If pruned, use `qritctl update X.Y.Z` to fetch
it again. A failed health check leaves the selected version available for
diagnosis. Check the logs before rolling back. Rollback changes the application
image only. It does not revert files, configuration or MySQL.

## Publishing from the build machine

Configure the four public Firebase settings in `client/.env`, authenticate
to Docker Hub and GitHub and use a Buildx builder supporting Linux AMD64 and
ARM64. Commit the intended source on main. Run only one publisher at a time.

- `./build.sh test` builds and smoke-tests both architectures from HEAD locally.
- `./build.sh publish` starts at 1.0.0 and increments the patch by default.
- `./build.sh publish minor` and `./build.sh publish major` bump the corresponding component.

Remote Git tags matching `vX.Y.Z` track releases. Publishing verifies the
version and latest tags on Docker Hub, then pushes main and an annotated Git
tag with the digest. If that final Git push fails, reconcile the existing
release before retrying. The script refuses to overwrite an existing version.
