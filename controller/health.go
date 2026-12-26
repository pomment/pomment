package controller

import (
	"github.com/gin-gonic/gin"
	"github.com/pomment/pomment/v2/utils"
)

func Health(c *gin.Context) {
	utils.AjaxSuccess(c, nil)
}
