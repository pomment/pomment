// Package dashboard 提供嵌入在二进制文件中的管理面板
package dashboard

import (
	"embed"
	"io/fs"
	"net/http"
	"path"
	"strings"

	"github.com/gin-gonic/gin"
)

// 部分构建产物的文件名以下划线开头，不加 all: 会被忽略
//
//go:embed all:dist
var files embed.FS

// InitRoutes 挂载管理面板。没有构建过前端时不挂载，返回 false。
func InitRoutes(engine gin.IRouter, prefix string) bool {
	_, err := fs.Stat(files, "dist/index.html")
	if err != nil {
		return false
	}

	engine.GET(prefix, func(c *gin.Context) {
		// 使用相对地址，反向代理添加路径前缀后仍然有效
		c.Header("Location", path.Base(prefix)+"/")
		c.Status(http.StatusFound)
	})
	engine.GET(prefix+"/*filepath", serveFile)
	return true
}

func serveFile(c *gin.Context) {
	name := "dist" + c.Param("filepath")
	if name == "dist/" {
		name = "dist/index.html"
	}
	info, err := fs.Stat(files, name)
	if err != nil || info.IsDir() {
		c.Status(http.StatusNotFound)
		return
	}

	// assets 中的文件名包含内容哈希
	if strings.HasPrefix(name, "dist/assets/") {
		c.Header("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		c.Header("Cache-Control", "no-cache")
	}
	http.ServeFileFS(c.Writer, c.Request, files, name)
}
