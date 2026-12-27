# Pomment

评论服务：Go 的 RESTful API（`cli/main`）+ `dashboard/` 里的 React 管理面板（构建产物嵌入二进制）。
数据是 `config.toml` 旁边的 `pomment.db`（SQLite）。

## 验证改动

- `make dashboard`：构建管理面板（`pnpm install --frozen-lockfile && pnpm build`）
- `go vet ./...`
- `go test -race ./...`

## 界面截图与录屏

脚本 `dashboard/scripts/ui-capture.mjs`，场景 `dashboard/scripts/ui-capture-scenes.mjs`。
脚本自己准备假数据、起服务、拍完关掉，参数是编译好的 `pomment-go`：

```sh
node dashboard/scripts/ui-capture.mjs before|after|record <pomment-go> [输出目录]
node dashboard/scripts/ui-capture.mjs compare [输出目录]
```

产物默认 `dashboard/docs-screenshots/`（`before/`、`after/`、`compare/`、`record/`），不入库；
`UI_CAPTURE_ONLY=<前缀>` 只拍名字以它开头的场景。
