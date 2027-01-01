# QR it on Ubuntu

Use a Linux host running systemd, Docker Engine and Apache. MySQL runs separately.
The container uses host networking so Apache and a local MySQL instance can
connect over loopback. Only run trusted images with this network mode.

## First installation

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
| Docker volume `qrit-storage` | `/app/server/storage` | Read/write as UID 1000 |
| Optional file `/etc/qrit/firebase.json` | `/run/firebase.json` | Read-only as UID 1000 |

The launcher overrides `STORAGE_DIR=/app/server/storage` after reading the env
file. Leave it out of `server.env`. Setting a host path there has no effect.
Docker creates the [named volume](https://docs.docker.com/engine/storage/volumes/)
on first use and reuses it after container replacement. MySQL stores relative
paths to PNG and SVG files under `qr/` and optional images under `logos/`.
Back up and restore the volume alongside MySQL, including when MySQL is remote.

To use a specific host directory instead, prepare it with
`sudo install -d -o 1000 -g 1000 -m 0700 /srv/qrit/storage` and replace the
volume mount in the launch script with
`--mount type=bind,src=/srv/qrit/storage,dst=/app/server/storage`.
Keep the container path unchanged. Stop the service and migrate existing data
before switching mounts. The installer overwrites the installed launcher on update.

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

The installer pulls the pinned release, enables Docker and QR it at boot,
restarts QR it and checks database readiness. It leaves Apache and env files
alone. Configure Apache to forward to 127.0.0.1 on the selected port.
If migrating existing files, restore them to Docker volume qrit-storage
with UID 1000 ownership before starting. Back up the volume and MySQL together.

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

Use `sudo qritctl start`, `stop`, `restart` or `logs` for operations.
A stopped container is removed automatically. The named volume remains.
Systemd restarts exited containers. An unhealthy database alone does not trigger a restart.

## Updates and rollback

Record the current reference with `sudo cat /etc/qrit/image` before upgrading.
Run `sudo ./deploy/ubuntu/install.sh mislam094/qrit@sha256:<digest>` with
the new manifest digest, or with the prior digest to roll back. Running the
installer without an argument always selects its bundled release.

## Publishing

On a build machine, configure client/.env with the four Firebase web values,
authenticate to Docker Hub and install Docker Buildx with Linux AMD64 and ARM64
support. Commit the intended source first. From the project root run
`./build.sh test` or `./build.sh publish`. Both build from Git HEAD and
smoke-test both architectures. Publish also pushes the revision tag and
latest to mislam094/qrit. Use the returned index digest for deployment.
Changing public web configuration can change the digest even at the same commit.
