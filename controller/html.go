package controller

import (
	"fmt"
	"github.com/gin-gonic/gin"
	"github.com/pomment/pomment/v2/config"
	"github.com/pomment/pomment/v2/model"
	"strconv"
)

func RobotsTxt(c *gin.Context) {
	c.String(200, "User-Agent: *\nDisallow: /\n")
}

// unsubscribeParams 读取退订页面路径中的评论 ID 和评论串 ID
func unsubscribeParams(c *gin.Context) (postID int64, threadID int64, err error) {
	postID, err = strconv.ParseInt(c.Param("postId"), 10, 64)
	if err != nil {
		return 0, 0, err
	}
	threadID, err = strconv.ParseInt(c.Param("threadId"), 10, 64)
	return postID, threadID, err
}

func Unsubscribe(c *gin.Context) {
	templates := config.Content.WebTemplate
	c.Header("Content-Type", "text/html; charset=utf-8")
	postID, threadID, err := unsubscribeParams(c)
	if err != nil {
		c.String(404, templates.UnsubscribeError.Render())
		return
	}
	post, thread, err := model.ConfirmUnsubscribe(postID, threadID, c.Param("editKey"))
	if err != nil {
		fmt.Printf("Unable to prepare unsubscribe: %s\n", err)
		c.String(404, templates.UnsubscribeError.Render())
		return
	}
	templateData := map[string]interface{}{
		"Post":   post,
		"Thread": thread,
	}
	c.String(200, templates.UnsubscribeConfirm.Render(templateData))
}

func UnsubscribeConfirm(c *gin.Context) {
	templates := config.Content.WebTemplate
	confirmed := c.PostForm("userConfirmed") == "true"
	c.Header("Content-Type", "text/html; charset=utf-8")
	postID, threadID, err := unsubscribeParams(c)
	if err != nil {
		c.String(404, templates.UnsubscribeError.Render())
		return
	}
	post, thread, err := model.PerformUnsubscribe(postID, threadID, c.Param("editKey"), confirmed)
	if err != nil {
		fmt.Printf("Unable to unsubscribe: %s\n", err)
		c.String(500, templates.UnsubscribeError.Render())
		return
	}

	templateData := map[string]interface{}{
		"Post":   post,
		"Thread": thread,
	}
	c.String(200, templates.UnsubscribeSuccess.Render(templateData))
}
