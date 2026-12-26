package controller

import (
	"errors"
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
