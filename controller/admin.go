package controller

import (
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/pomment/pomment/v2/auth"
	"github.com/pomment/pomment/v2/config"
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/model"
	"github.com/pomment/pomment/v2/utils"
	"net/http"
)

// Auth 鉴权
func Auth(c *gin.Context) {
	req := struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}{}

	// 用户输入内容预检
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	// 密码检查
	err = auth.CheckPassword(req.Username, req.Password)
	if err != nil {
		utils.AjaxError(c, http.StatusForbidden, err)
		return
	}

	// 生成 JWT 令牌
	token, err := auth.GenerateToken(req.Username)
	if err != nil {
		utils.AjaxError(c, http.StatusInternalServerError, err)
		return
	}
	utils.AjaxSuccess(c, token)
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
