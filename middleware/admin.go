package middleware

import (
	"errors"
	"github.com/gin-gonic/gin"
	"github.com/pomment/pomment/v2/auth"
	"github.com/pomment/pomment/v2/utils"
	"net/http"
	"strings"
)

var crossOrigin = http.NewCrossOriginProtection()

// SameOrigin 拒绝其他来源的页面发出的写请求。同一主域名下的其他子域名也算其他来源，而 Cookie 的 SameSite 不会拦截它们。
func SameOrigin(c *gin.Context) {
	err := crossOrigin.Check(c.Request)
	if err != nil {
		utils.AjaxError(c, http.StatusForbidden, err)
		c.Abort()
		return
	}
	c.Next()
}

// requestToken 读取请求中的管理员 token。Cookie 由浏览器自动携带，因此使用它时要检查来源。
func requestToken(r *http.Request) (token string, err error) {
	token, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if ok {
		return token, nil
	}
	cookie, err := r.Cookie(auth.CookieName)
	if err != nil {
		return "", errors.New("admin token is missing")
	}
	return cookie.Value, crossOrigin.Check(r)
}

func VerifyToken(c *gin.Context) {
	token, err := requestToken(c.Request)
	if err == nil {
		_, err = auth.ValidateToken(token)
	}
	if err != nil {
		println("Admin token validation failed!")
		utils.AjaxError(c, http.StatusForbidden, err)
		c.Abort()
		return
	}
	c.Next()
}

func NoVerifyToken(c *gin.Context) {
	c.Next()
}
