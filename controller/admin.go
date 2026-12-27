package controller

import (
	"errors"
	"fmt"
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/pomment/pomment/v2/auth"
	"github.com/pomment/pomment/v2/config"
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/message"
	"github.com/pomment/pomment/v2/model"
	"github.com/pomment/pomment/v2/utils"
	"net/http"
	"strings"
)

// checkLogin 校验用户名和密码，并生成 token。失败时直接返回错误响应，ok 为 false。
func checkLogin(c *gin.Context) (token string, ok bool) {
	req := struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}{}

	// 用户输入内容预检
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return "", false
	}

	// 密码检查
	err = auth.CheckPassword(req.Username, req.Password)
	if err != nil {
		utils.AjaxError(c, http.StatusForbidden, err)
		return "", false
	}

	// 生成 JWT 令牌
	token, err = auth.GenerateToken(req.Username)
	if err != nil {
		utils.AjaxError(c, http.StatusInternalServerError, err)
		return "", false
	}
	return token, true
}

func setTokenCookie(c *gin.Context, token string, maxAge int) {
	// 不设置 Path，浏览器会使用请求路径所在的目录。这样反向代理添加路径前缀后仍然有效。
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     auth.CookieName,
		Value:    token,
		MaxAge:   maxAge,
		Secure:   strings.HasPrefix(config.Content.System.URL, "https://"),
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})
}

// Auth 鉴权，返回 token
func Auth(c *gin.Context) {
	token, ok := checkLogin(c)
	if !ok {
		return
	}
	utils.AjaxSuccess(c, token)
}

// Login 浏览器登录，token 只保存在脚本无法读取的 Cookie 中
func Login(c *gin.Context) {
	token, ok := checkLogin(c)
	if !ok {
		return
	}
	setTokenCookie(c, token, int(auth.TokenTTL.Seconds()))
	utils.AjaxSuccess(c, nil)
}

// Logout 删除浏览器登录的 Cookie
func Logout(c *gin.Context) {
	setTokenCookie(c, "", -1)
	utils.AjaxSuccess(c, nil)
}

// ThreadList 评论串元数据列表
func ThreadList(c *gin.Context) {
	list, err := model.GetThreadList()
	if err != nil {
		modelError(c, err)
		return
	}
	utils.AjaxSuccess(c, list)
}

// ThreadID 评论串单个
func ThreadID(c *gin.Context) {
	id, ok := paramID(c, "id")
	if !ok {
		return
	}
	list, err := model.GetPosts(id)
	if err != nil {
		modelError(c, err)
		return
	}
	utils.AjaxSuccess(c, list)
}

// PostID 评论单个
func PostID(c *gin.Context) {
	threadID, ok := paramID(c, "threadId")
	if !ok {
		return
	}
	postID, ok := paramID(c, "postId")
	if !ok {
		return
	}
	item, err := model.GetPost(threadID, postID)
	if err != nil {
		modelError(c, err)
		return
	}
	utils.AjaxSuccess(c, item)
}

// PostsList 全部评论（跨讨论，按时间排序，包含隐藏评论）
func PostsList(c *gin.Context) {
	args, err := postsListArgs(c)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	list, err := model.ListPosts(args)
	if err != nil {
		modelError(c, err)
		return
	}

	utils.AjaxSuccess(c, list)
}

// postsListArgs 读取全部评论列表的查询参数。limit、offset 和 order 有默认值，
// 格式不对或超出范围都算非法参数。
func postsListArgs(c *gin.Context) (args model.ListPostsArgs, err error) {
	limit, err := queryInt(c, "limit", 20)
	if err != nil || limit < 1 || limit > 100 {
		return args, errors.New("limit must be an integer between 1 and 100")
	}
	offset, err := queryInt(c, "offset", 0)
	if err != nil || offset < 0 {
		return args, errors.New("offset must be a non-negative integer")
	}
	order := c.DefaultQuery("order", "desc")
	if order != "desc" && order != "asc" {
		return args, errors.New("order must be either desc or asc")
	}
	from, err := queryOptionalInt(c, "from")
	if err != nil {
		return args, err
	}
	to, err := queryOptionalInt(c, "to")
	if err != nil {
		return args, err
	}
	return model.ListPostsArgs{Limit: limit, Offset: offset, Order: order, From: from, To: to}, nil
}

// ThreadMetaIDEdit 评论串元数据单个编辑
func ThreadMetaIDEdit(c *gin.Context) {
	// 数据解析
	req := model.EditThreadMetaArgs{}
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	// 数据校验
	validate := validator.New()
	err = validate.Struct(req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	// 数据操作
	res, err := model.EditThreadMeta(req)
	if err != nil {
		modelError(c, err)
		return
	}

	utils.AjaxSuccess(c, res)
}

// PostsAddAdmin 新增评论
func PostsAddAdmin(c *gin.Context) {
	threadID, ok := paramID(c, "id")
	if !ok {
		return
	}
	// 数据解析
	req := model.AppendPostAdminArgs{}
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	// 数据校验
	validate := validator.New()
	err = validate.Struct(req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	// 数据操作
	res, err := model.AppendPostAdmin(threadID, req)
	if err != nil {
		modelError(c, err)
		return
	}

	utils.AjaxSuccess(c, res)
}

// PostsEdit 编辑评论
func PostsEdit(c *gin.Context) {
	threadID, ok := paramID(c, "id")
	if !ok {
		return
	}
	// 数据解析
	req := model.EditPostArgs{}
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	// 数据校验
	validate := validator.New()
	err = validate.Struct(req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	// 数据操作
	res, err := model.EditPost(threadID, req)
	if err != nil {
		modelError(c, err)
		return
	}

	utils.AjaxSuccess(c, res)
}

// FCMTokenReplace 替换 FCM 令牌
func FCMTokenReplace(c *gin.Context) {
	// 未启用推送，不进行任何操作
	if !config.Content.Push.Enabled {
		utils.AjaxSuccess(c, nil)
		return
	}

	req := struct {
		OldToken string `json:"oldToken"`
		NewToken string `json:"newToken"`
	}{}

	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}
	err = model.ReplaceFCMToken(req.OldToken, req.NewToken)
	if err != nil {
		utils.AjaxError(c, http.StatusInternalServerError, err)
		return
	}
	utils.AjaxSuccess(c, nil)
}

// FCMTokenDelete 删除 FCM 令牌
func FCMTokenDelete(c *gin.Context) {
	// 未启用推送，不进行任何操作
	if !config.Content.Push.Enabled {
		utils.AjaxSuccess(c, nil)
		return
	}

	req := struct {
		Token string `json:"token"`
	}{}

	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}
	err = model.DeleteFCMToken(req.Token)
	if err != nil {
		utils.AjaxError(c, http.StatusInternalServerError, err)
		return
	}
	utils.AjaxSuccess(c, nil)
}

// EmailSettings 发信设置，不包含密码和密钥
func EmailSettings(c *gin.Context) {
	emailConfig := config.Content.Email
	server := emailConfig.MailgunDomain
	if emailConfig.Mode == "smtp" {
		server = emailConfig.SMTPAddr()
	}
	utils.AjaxSuccess(c, gin.H{
		"enabled": emailConfig.Enabled,
		"mode":    emailConfig.Mode,
		"sender":  emailConfig.Sender,
		"server":  server,
	})
}

// EmailTest 发送一封测试邮件。发不出去也是测试的结果，所以仍然返回 200，原因在 error 里。
func EmailTest(c *gin.Context) {
	req := struct {
		Email string `json:"email" validate:"required,email"`
	}{}
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}
	err = validator.New().Struct(req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	reason := ""
	err = message.SendTestEmail(req.Email)
	if err != nil {
		fmt.Printf("Unable to send test email: %s\n", err)
		reason = err.Error()
	}
	utils.AjaxSuccess(c, gin.H{
		"sent":  err == nil,
		"error": reason,
	})
}

// CacheDelete 清除 Redis 缓存
func CacheDelete(c *gin.Context) {
	err := dao.DeleteAllCache()

	if err != nil {
		utils.AjaxError(c, http.StatusInternalServerError, err)
		return
	}
	utils.AjaxSuccess(c, nil)
}

func UpdateAllThreadMeta(c *gin.Context) {
	err := model.UpdateAllThreadMeta()

	if err != nil {
		utils.AjaxError(c, http.StatusInternalServerError, err)
		return
	}
	utils.AjaxSuccess(c, nil)
}
