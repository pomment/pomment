# backend

Comments are stored in `pomment.db` (SQLite), next to `config.toml`. The file is created on first start.

## Installing with Docker

Images for amd64 and arm64 are published to `ghcr.io/pomment/pomment`. In an empty directory, download [`docker-compose.yml`](docker-compose.yml) and create `data/` with the example configuration:

```sh
curl -fLO https://raw.githubusercontent.com/pomment/pomment/main/docker-compose.yml
mkdir data
docker run --rm --user "$(id -u):$(id -g)" --entrypoint cp -v ./data:/data ghcr.io/pomment/pomment:2 -r /example/. /data
```

Edit `data/config.toml`, and replace at least `salt` and the admin users. Keep `system.host` and `system.port` as they are: the container has to listen on `0.0.0.0:8080`. The `password` of a user is a bcrypt hash; this command asks for a password and prints its hash after `admin:`

```sh
docker run --rm -it httpd:2-alpine htpasswd -nBC 10 admin
```

Then start the server:

```sh
docker compose up -d
```

It listens on `127.0.0.1:8080`, so that a reverse proxy on the same machine can serve it over HTTPS.

- To upgrade, run `docker compose pull && docker compose up -d`. The tag `2` follows all 2.x releases. Each release also has its full version as a tag, such as `2.3.0`.
- To move an existing site into Docker, stop it and copy `config.toml`, `template/` and all `pomment.db*` files into `data/` instead of the example. Change `system.host` to `0.0.0.0` and `system.port` to `8080` if they are different, and note that `localhost` in `config.toml` now means the container.
- Other commands work through Compose, such as `docker compose run --rm pomment import-json`. They only see files in `data/`.

The server runs as the owner of `data/`, so you can edit the files without `sudo`. If the owner is root, everything in `data/` is handed over to the unprivileged ID 65532 instead.

## Installing without Docker

Download the archive for your platform from [Releases](https://github.com/pomment/pomment/releases). It contains `pomment-go` and an `example/` directory.

For a new site, copy the contents of `example/` next to the binary, edit `config.toml`, and replace at least `salt` and the admin users, whose `password` is a bcrypt hash. Then run `pomment-go start` in that directory. To upgrade, only replace the binary.

`config.toml`, `pomment.db` and `template/` are read from the current directory by default. Pass `--path` to keep them somewhere else, either before or after the command:

```sh
pomment-go --path /srv/pomment start
pomment-go start --path /srv/pomment
```

## Building

`make` builds the dashboard and embeds it in `pomment-go`. It needs Go, Node.js and pnpm.

`go build -o pomment-go ./cli/main` only needs Go. It embeds whatever is in `dashboard/dist`, so the dashboard is missing unless it was built before. It is also missing from binaries installed with `go install`.

Pushing an annotated tag such as `v2.1.0` builds all platforms, publishes a release and pushes the Docker image. The message of the tag becomes the release notes.

The Docker image is made from the release archives. To build it locally, run `make dashboard`, `scripts/package.sh dev` and then `docker build .`.

## Agent Skills

Project-level Agent Skills are pinned in `skills-lock.json` and installed into `.agents/skills/`; Claude Code gets symlinks in `.claude/skills/`, and Codex reads `.agents/skills/` directly. Run `make skills` (or `make init`) to restore them from the lockfile. It requires Node.js 22.20 or newer because the CLI runs through `npx`, and it does not need a `package.json`. The target uses `--frozen-lockfile`, so it never updates skill versions; run `npx skills update` deliberately when you want a newer version.

## Dashboard

The server has an admin dashboard at `/dashboard/`. Log in with a user from `config.toml`.

It also works behind a reverse proxy that adds a path prefix. If the site is served over plain HTTP, the proxy must pass on the original `Host` header, otherwise logging in fails with 403.

To work on the dashboard, start the server on port 8080 with an `http://` address in `system.url`, then run `pnpm install` and `pnpm dev` in `dashboard/`.

## Reply emails

The author of a comment is emailed about replies if they opted in when posting it. Admin replies to admin comments are not emailed.

Set `system.url` to the public address Pomment is served from, including any path prefix. Unsubscribe links in the emails are `<system.url>/web/unsubscribe/...`.

To check the `[email]` settings, send yourself a sample notification from the dashboard's mail test page (发信测试). It works before `email.enabled` is turned on. Restart the server after editing `config.toml`.

## Admin API

`POST admin/auth` with a `username` and `password` returns a token to send as `Authorization: Bearer <token>`.

Web pages should use `POST admin/login` instead. It takes the same body and keeps the token in an HttpOnly cookie; `POST admin/logout` removes it. Requests that rely on the cookie must come from a page on the same origin. If `system.url` starts with `https://`, browsers only send the cookie over HTTPS.

Tokens expire after 24 hours.

`GET admin/email` returns the email settings without any passwords or keys. `POST admin/email/test` with an `email` sends a sample notification to it and returns `sent` and `error`; an email that could not be sent is still a 200.

## Upgrading from v1

The module path is now `github.com/pomment/pomment/v2`.

To move the JSON data into SQLite, stop the server and run this in the directory containing `config.toml`:

```sh
pomment-go import-json
```

The database is written to the data path, so `--path` works here too. Pass a directory if `index.json` and `threads/` are somewhere else. The database must not contain any threads yet. The slug of each thread is the last segment of its URL path; if two URLs end up with the same slug, nothing is imported.

API changes:

- Admin tokens expire, and tokens issued without an expiry are rejected. Log in again after upgrading.
- Thread and post `id`, and post `parent`, are integers. `parent` is `0` for top-level posts.
- Threads have a `slug`, which is what identifies them. `thread/meta/byUrl`, `thread/meta/byUrls` and `posts/byUrl` are replaced by `thread/meta/bySlug`, `thread/meta/bySlugs` and `posts/bySlug`.
- `posts/add` requires `slug` and no longer accepts `id`. It returns 403 if the thread is locked.
- `PUT admin/thread/meta` only changes `slug`, `url`, `title` and `locked`.
- `PUT admin/posts/:id` only changes `name`, `email`, `website`, `content`, `hidden`, `byAdmin` and `receiveEmail`. Omitted fields keep their value.
