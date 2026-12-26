# backend

Comments are stored in `pomment.db` (SQLite), next to `config.toml`. The file is created on first start.

## Reply emails

The author of a comment is emailed about replies if they opted in when posting it. Admin replies to admin comments are not emailed.

Set `system.url` to the public address Pomment is served from, including any path prefix. Unsubscribe links in the emails are `<system.url>/web/unsubscribe/...`.

## Upgrading from v1

The module path is now `github.com/pomment/pomment/v2`.

To move the JSON data into SQLite, stop the server and run this in the directory containing `config.toml`:

```sh
pomment-go import-json
```

Pass a directory if `index.json` and `threads/` are somewhere else. The database must not contain any threads yet. The slug of each thread is the last segment of its URL path; if two URLs end up with the same slug, nothing is imported.

API changes:

- Thread and post `id`, and post `parent`, are integers. `parent` is `0` for top-level posts.
- Threads have a `slug`, which is what identifies them. `thread/meta/byUrl`, `thread/meta/byUrls` and `posts/byUrl` are replaced by `thread/meta/bySlug`, `thread/meta/bySlugs` and `posts/bySlug`.
- `posts/add` requires `slug` and no longer accepts `id`. It returns 403 if the thread is locked.
- `PUT admin/thread/meta` only changes `slug`, `url`, `title` and `locked`.
- `PUT admin/posts/:id` only changes `name`, `email`, `website`, `content`, `hidden`, `byAdmin` and `receiveEmail`. Omitted fields keep their value.
