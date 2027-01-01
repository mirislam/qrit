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

Use Docker env-file syntax, one unquoted KEY=value per line. See
[the server example](../../server/.env.example). Set CLIENT_ORIGIN=https://qrit.snjent.com,
PORT=4000 and the MySQL credentials. Use DB_HOST=127.0.0.1 for host MySQL.
Supply Firebase Admin fields with literal backslash-n line breaks or place
a service account file at /etc/qrit/firebase.json readable by container
UID 1000 (keep the parent directory root-only). The launcher mounts it read-only.
The public Firebase web config is compiled into the image.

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

Check that Firebase Admin is configured and test sign-in and saving separately.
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
