package controller

import (
	"errors"
	"fmt"
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/model"
	"github.com/pomment/pomment/v2/utils"
	"net/http"
	"strconv"
)

// respondThreadMeta 返回评论串元数据，评论串不存在时返回 empty
func respondThreadMeta(c *gin.Context, res common.Thread, err error, empty common.Thread) {
	if errors.Is(err, model.ErrNotFound) {
		utils.AjaxSuccess(c, empty)
		return
	}
	if err != nil {
		modelError(c, err)
		return
	}
	utils.AjaxSuccess(c, res)
}

// ThreadMeta 获取评论串元数据
func ThreadMeta(c *gin.Context) {
	id, ok := paramID(c, "id")
	if !ok {
		return
	}
	res, err := model.GetThreadMeta(id)
	respondThreadMeta(c, res, err, common.Thread{ID: id})
}

type ThreadBySlugRequest struct {
	Slug string `json:"slug"`
}

// ThreadMetaBySlug 获取评论串元数据（通过 slug）
func ThreadMetaBySlug(c *gin.Context) {
	req := ThreadBySlugRequest{}
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	res, err := model.GetThreadMetaBySlug(req.Slug)
	respondThreadMeta(c, res, err, common.Thread{Slug: req.Slug})
}

// ThreadMetaBySlugs 获取评论串元数据（通过多个 slug）
func ThreadMetaBySlugs(c *gin.Context) {
	var req []string
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}

	list, err := model.GetThreadMetaBySlugs(req)
	if err != nil {
		modelError(c, err)
		return
	}

	var resMap = make(map[string]common.Thread, len(req))
	for _, e := range req {
		resMap[e] = common.Thread{Slug: e}
	}
	for _, e := range list {
		resMap[e.Slug] = e
	}

	utils.AjaxSuccess(c, resMap)
}

// respondPosts 返回评论串元数据和公开评论，优先使用缓存。评论串不存在时，元数据返回 empty。
func respondPosts(c *gin.Context, cacheKey string, empty common.Thread, getMeta func() (common.Thread, error)) {
	cache, err := dao.GetCache(cacheKey)
	if err != nil {
		utils.AjaxError(c, 500, err)
		return
	}
	if cache != "" {
		utils.AjaxJSONString(c, cache)
		return
	}

	resMeta, err := getMeta()
	if errors.Is(err, model.ErrNotFound) {
		utils.AjaxSuccess(c, gin.H{
			"meta": empty,
			"post": make([]common.PostSimple, 0),
		})
		return
	}
	if err != nil {
		modelError(c, err)
		return
	}
	resPost, err := model.GetPostsSimple(resMeta.ID)
	if err != nil {
		modelError(c, err)
		return
	}

	res, err := utils.AjaxSuccessWithReturns(c, gin.H{
		"meta": resMeta,
		"post": resPost,
	})
	if err != nil {
		fmt.Printf("Error occured while processing cache content generation: %s\n", err)
		return
	}
	err = dao.SetCache(cacheKey, string(res))
	if err != nil {
		fmt.Printf("Error occured while processing cache saving: %s\n", err)
		return
	}
}

// PostsByID 获取评论列表
func PostsByID(c *gin.Context) {
	id, ok := paramID(c, "id")
	if !ok {
		return
	}
	respondPosts(c, common.CachePostIDKeyPrefix+strconv.FormatInt(id, 10), common.Thread{ID: id}, func() (common.Thread, error) {
		return model.GetThreadMeta(id)
	})
}

// PostsBySlug 获取评论列表（通过 slug）
func PostsBySlug(c *gin.Context) {
	req := ThreadBySlugRequest{}
	err := c.BindJSON(&req)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return
	}
	respondPosts(c, common.CachePostSlugKeyPrefix+req.Slug, common.Thread{Slug: req.Slug}, func() (common.Thread, error) {
		return model.GetThreadMetaBySlug(req.Slug)
	})
}

// PostsAdd 新增评论
func PostsAdd(c *gin.Context) {
	// 数据解析
	req := model.AppendPostUserArgs{}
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
	res, err := model.AppendPostUser(req)
	if err != nil {
		modelError(c, err)
		return
	}

	utils.AjaxSuccess(c, res)
}
