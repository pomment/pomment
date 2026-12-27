package controller

import (
	"errors"
	"fmt"
	"github.com/gin-gonic/gin"
	"github.com/pomment/pomment/v2/model"
	"github.com/pomment/pomment/v2/utils"
	"net/http"
	"strconv"
)

// modelError 返回数据操作产生的错误
func modelError(c *gin.Context, err error) {
	code := http.StatusInternalServerError
	switch {
	case errors.Is(err, model.ErrNotFound):
		code = http.StatusNotFound
	case errors.Is(err, model.ErrThreadLocked):
		code = http.StatusForbidden
	case errors.Is(err, model.ErrSlugTaken):
		code = http.StatusConflict
	}
	utils.AjaxError(c, code, err)
}

// paramID 读取路径中的数字 ID。格式不正确时直接返回 400，ok 为 false。
func paramID(c *gin.Context, name string) (id int64, ok bool) {
	id, err := strconv.ParseInt(c.Param(name), 10, 64)
	if err != nil {
		utils.AjaxError(c, http.StatusBadRequest, err)
		return 0, false
	}
	return id, true
}

// queryInt 读取整数查询参数。没填时返回 fallback，格式不对时返回错误。
func queryInt(c *gin.Context, name string, fallback int64) (int64, error) {
	if c.Query(name) == "" {
		return fallback, nil
	}
	return strconv.ParseInt(c.Query(name), 10, 64)
}

// queryOptionalInt 读取可选的整数查询参数。没填时返回 nil。
func queryOptionalInt(c *gin.Context, name string) (*int64, error) {
	if c.Query(name) == "" {
		return nil, nil
	}
	value, err := strconv.ParseInt(c.Query(name), 10, 64)
	if err != nil {
		return nil, fmt.Errorf("%s: %w", name, err)
	}
	return &value, nil
}
