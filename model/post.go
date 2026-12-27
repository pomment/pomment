package model

import (
	"database/sql"
	"errors"
	"fmt"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/config"
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/message"
	"github.com/pomment/pomment/v2/utils"
	"github.com/pomment/pomment/v2/utils/recaptcha"
	"strings"
	"time"
)

const postColumns = "id, name, email, email_hashed, website, parent, content, hidden, by_admin, receive_email, edit_key, created_at, updated_at, orig_content, avatar, rating"

func scanPost(row scanner) (item common.Post, err error) {
	err = row.Scan(&item.ID, &item.Name, &item.Email, &item.EmailHashed, &item.Website, &item.Parent, &item.Content,
		&item.Hidden, &item.ByAdmin, &item.ReceiveEmail, &item.EditKey, &item.CreatedAt, &item.UpdatedAt,
		&item.OrigContent, &item.Avatar, &item.Rating)
	if errors.Is(err, sql.ErrNoRows) {
		err = ErrNotFound
	}
	return item, err
}

func scanPostSimple(row scanner) (item common.PostSimple, err error) {
	err = row.Scan(&item.ID, &item.Name, &item.EmailHashed, &item.Website, &item.Parent, &item.Content,
		&item.Hidden, &item.ByAdmin, &item.CreatedAt, &item.UpdatedAt, &item.Avatar)
	return item, err
}

// GetPosts 获取评论串的全部评论（包含隐藏评论）
func GetPosts(threadID int64) (list []common.Post, err error) {
	return queryAll(scanPost, "SELECT "+postColumns+" FROM posts WHERE thread_id = ? ORDER BY created_at, id", threadID)
}

// GetPostsSimple 获取评论串的公开评论（不含隐藏评论和私密字段）
func GetPostsSimple(threadID int64) (list []common.PostSimple, err error) {
	return queryAll(scanPostSimple, `
SELECT id, name, email_hashed, website, parent, content, hidden, by_admin, created_at, updated_at, avatar
FROM posts WHERE thread_id = ? AND hidden = 0 ORDER BY created_at, id`, threadID)
}

// GetPost 获取单个评论
func GetPost(threadID int64, postID int64) (post common.Post, err error) {
	return scanPost(dao.DB.QueryRow("SELECT "+postColumns+" FROM posts WHERE thread_id = ? AND id = ?", threadID, postID))
}

// PostListItem 是跨讨论的评论。ParentName 是被回复评论的名字，不是回复时是 nil。
// 被回复的评论已经不在时也是 nil。
type PostListItem struct {
	common.Post
	ThreadID    int64   `json:"threadId"`
	ThreadTitle string  `json:"threadTitle"`
	ParentName  *string `json:"parentName"`
}

// ListPostsArgs 全部评论列表的查询条件。From 含、To 不含，都是毫秒时间戳。
type ListPostsArgs struct {
	Limit  int64
	Offset int64
	Order  string
	From   *int64
	To     *int64
}

// PostList 是全部评论列表里的一页。Total 不受分页影响。
type PostList struct {
	Total int64          `json:"total"`
	Posts []PostListItem `json:"posts"`
}

func scanPostListItem(row scanner) (item PostListItem, err error) {
	var parentName sql.NullString
	err = row.Scan(&item.ID, &item.Name, &item.Email, &item.EmailHashed, &item.Website, &item.Parent, &item.Content,
		&item.Hidden, &item.ByAdmin, &item.ReceiveEmail, &item.EditKey, &item.CreatedAt, &item.UpdatedAt,
		&item.OrigContent, &item.Avatar, &item.Rating, &item.ThreadID, &item.ThreadTitle, &parentName)
	if err != nil {
		return item, err
	}
	if parentName.Valid {
		item.ParentName = &parentName.String
	}
	return item, nil
}

// ListPosts 按时间列出所有讨论的评论，包含隐藏评论。
func ListPosts(args ListPostsArgs) (list PostList, err error) {
	conditions := []string{}
	queryArgs := []any{}
	if args.From != nil {
		conditions = append(conditions, "created_at >= ?")
		queryArgs = append(queryArgs, *args.From)
	}
	if args.To != nil {
		conditions = append(conditions, "created_at < ?")
		queryArgs = append(queryArgs, *args.To)
	}
	where := ""
	if len(conditions) > 0 {
		where = " WHERE " + strings.Join(conditions, " AND ")
	}

	if err = dao.DB.QueryRow("SELECT COUNT(*) FROM posts"+where, queryArgs...).Scan(&list.Total); err != nil {
		return PostList{}, err
	}

	// 同一秒的评论很多，用 id 同方向兜底，翻页才不重不漏
	direction := "DESC"
	if args.Order == "asc" {
		direction = "ASC"
	}
	list.Posts, err = queryAll(scanPostListItem, `
SELECT `+postColumns+`,
  thread_id,
  (SELECT title FROM threads WHERE threads.id = posts.thread_id),
  (SELECT name FROM posts AS parent WHERE parent.id = posts.parent AND parent.thread_id = posts.thread_id)
FROM posts`+where+`
ORDER BY created_at `+direction+`, id `+direction+`
LIMIT ? OFFSET ?`, append(queryArgs, args.Limit, args.Offset)...)
	return list, err
}

// insertPost 写入评论。post.ID 为 0 时由数据库分配。
func insertPost(q querier, threadID int64, post common.Post) (id int64, err error) {
	res, err := q.Exec("INSERT INTO posts (thread_id, "+postColumns+") VALUES (?, NULLIF(?, 0), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
		threadID, post.ID, post.Name, post.Email, post.EmailHashed, post.Website, post.Parent, post.Content,
		post.Hidden, post.ByAdmin, post.ReceiveEmail, post.EditKey, post.CreatedAt, post.UpdatedAt,
		post.OrigContent, post.Avatar, post.Rating)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

// approvePost 公开等待 reCAPTCHA 结果的评论，并记录评分
func approvePost(threadID int64, postID int64, rating float64) (err error) {
	return inTx(func(tx *sql.Tx) (err error) {
		_, err = tx.Exec("UPDATE posts SET hidden = 0, rating = ? WHERE id = ?", rating, postID)
		if err != nil {
			return err
		}
		_, err = refreshThreadMeta(tx, threadID)
		return err
	})
}

func AppendPostBackgroundJob(post common.Post, thread common.Thread, challengeResponse string) (err error) {
	// 检查 reCAPTCHA
	if config.Content.ReCAPTCHA.Enabled {
		score, err := config.Content.ReCAPTCHA.Object.VerifyWithOptions(challengeResponse, recaptcha.VerifyOption{
			Threshold: float32(config.Content.ReCAPTCHA.MinimumScore),
		})
		if err != nil {
			fmt.Println(err)
		}

		err = approvePost(thread.ID, post.ID, float64(score))
		if err != nil {
			fmt.Println(err)
		}
	}

	// 删除缓存
	err = dao.DeleteCacheForThreads(thread)
	if err != nil {
		fmt.Printf("Unable to delete cache: %s\n", err)
	}

	// 手机推送
	tokenList, err := LoadFCMTokenList()
	if err != nil {
		return err
	}
	err = message.PushToClient(post, tokenList)
	if err != nil {
		fmt.Printf("Unable to push: %s\n", err)
	}

	// 发送邮件
	err = SendNotifyEmail(post, thread)
	return err
}

// SendNotifyEmail 通知父评论的作者有新回复。是否发送取决于父评论的 ReceiveEmail，退订时关闭的也是它。
// 管理员回复管理员评论时不通知。
func SendNotifyEmail(post common.Post, thread common.Thread) (err error) {
	if post.Parent == 0 {
		return nil
	}
	parentPost, err := GetPost(thread.ID, post.Parent)
	if err != nil {
		return fmt.Errorf("unable to find parent post %d: %w", post.Parent, err)
	}
	if !parentPost.ReceiveEmail || (post.ByAdmin && parentPost.ByAdmin) {
		return nil
	}
	return message.SendEmail(parentPost.Email, post, parentPost, thread)
}

type AppendPostUserArgs struct {
	Slug              string `json:"slug" validate:"required"`
	URL               string `json:"url" validate:"required"`
	Title             string `json:"title" validate:"required"`
	Parent            int64  `json:"parent"`
	Name              string `json:"name" validate:"required"`
	Email             string `json:"email" validate:"required,email"`
	Website           string `json:"website"`
	Content           string `json:"content" validate:"required"`
	ReceiveEmail      bool   `json:"receiveEmail"`
	ChallengeResponse string `json:"challengeResponse"`
}

func AppendPostUser(req AppendPostUserArgs) (post common.Post, err error) {
	// 过滤非法 URL
	isHttp := strings.HasPrefix(req.Website, "http://")
	isHttps := strings.HasPrefix(req.Website, "https://")
	if !(isHttp || isHttps) {
		req.Website = ""
	}

	// 构建评论
	now := time.Now()
	sec := now.Unix() * 1000
	post = common.Post{
		Name:         req.Name,
		Email:        req.Email,
		EmailHashed:  utils.GetMailHash(req.Email),
		Website:      req.Website,
		Content:      req.Content,
		OrigContent:  req.Content,
		Parent:       req.Parent,
		EditKey:      utils.GetEditKey(),
		Hidden:       config.Content.ReCAPTCHA.Enabled,
		ReceiveEmail: req.ReceiveEmail,
		CreatedAt:    sec,
		UpdatedAt:    sec,
	}

	// 保存评论数据，更新元数据
	var thread common.Thread
	err = inTx(func(tx *sql.Tx) (err error) {
		thread, err = threadForSubmit(tx, req.Slug, req.URL, req.Title)
		if err != nil {
			return err
		}
		if thread.Locked {
			return ErrThreadLocked
		}
		post.ID, err = insertPost(tx, thread.ID, post)
		if err != nil {
			return err
		}
		thread, err = refreshThreadMeta(tx, thread.ID)
		return err
	})
	if err != nil {
		return common.Post{}, err
	}

	// 删除缓存
	err = dao.DeleteCacheForThreads(thread)
	if err != nil {
		return common.Post{}, err
	}

	go func() {
		err := AppendPostBackgroundJob(post, thread, req.ChallengeResponse)
		if err != nil {
			fmt.Printf("Error when executing background tasks: %s\n", err)
		}
	}()

	return post, nil
}

type AppendPostAdminArgs struct {
	Name    string `json:"name" validate:"required"`
	Email   string `json:"email" validate:"required"`
	Parent  int64  `json:"parent"`
	Content string `json:"content" validate:"required"`
}

func AppendPostAdmin(threadID int64, req AppendPostAdminArgs) (post common.Post, err error) {
	// 构建评论
	now := time.Now()
	sec := now.Unix() * 1000
	post = common.Post{
		Name:         req.Name,
		Email:        req.Email,
		EmailHashed:  utils.GetMailHash(req.Email),
		Website:      "",
		Content:      req.Content,
		OrigContent:  req.Content,
		Parent:       req.Parent,
		EditKey:      "",
		Hidden:       false,
		ByAdmin:      true,
		ReceiveEmail: false,
		CreatedAt:    sec,
		UpdatedAt:    sec,
	}

	// 保存评论数据，更新元数据
	var thread common.Thread
	err = inTx(func(tx *sql.Tx) (err error) {
		_, err = scanThread(tx.QueryRow("SELECT "+threadColumns+" FROM threads WHERE id = ?", threadID))
		if err != nil {
			return err
		}
		post.ID, err = insertPost(tx, threadID, post)
		if err != nil {
			return err
		}
		thread, err = refreshThreadMeta(tx, threadID)
		return err
	})
	if err != nil {
		return common.Post{}, err
	}

	// 删除缓存
	err = dao.DeleteCacheForThreads(thread)
	if err != nil {
		return common.Post{}, err
	}

	// 手机推送是发给管理员的，这里只发送邮件
	go func() {
		err := SendNotifyEmail(post, thread)
		if err != nil {
			fmt.Printf("Unable to send reply email: %s\n", err)
		}
	}()

	return post, nil
}

// EditPostArgs 评论中可以编辑的字段。没有提交的字段为 nil，保持原值。
type EditPostArgs struct {
	ID           int64   `json:"id" validate:"required"`
	Name         *string `json:"name"`
	Email        *string `json:"email"`
	Website      *string `json:"website"`
	Content      *string `json:"content"`
	Hidden       *bool   `json:"hidden"`
	ByAdmin      *bool   `json:"byAdmin"`
	ReceiveEmail *bool   `json:"receiveEmail"`
}

// EditPost 编辑评论
func EditPost(threadID int64, req EditPostArgs) (updated common.Post, err error) {
	var emailHashed *string
	if req.Email != nil {
		hash := utils.GetMailHash(*req.Email)
		emailHashed = &hash
	}

	var thread common.Thread
	err = inTx(func(tx *sql.Tx) (err error) {
		updated, err = scanPost(tx.QueryRow(`
UPDATE posts SET
  name = COALESCE(?, name),
  email = COALESCE(?, email),
  email_hashed = CASE WHEN ? = email THEN email_hashed ELSE COALESCE(?, email_hashed) END,
  website = COALESCE(?, website),
  content = COALESCE(?, content),
  hidden = COALESCE(?, hidden),
  by_admin = COALESCE(?, by_admin),
  receive_email = COALESCE(?, receive_email),
  updated_at = ?
WHERE thread_id = ? AND id = ? RETURNING `+postColumns,
			req.Name, req.Email, req.Email, emailHashed, req.Website, req.Content, req.Hidden, req.ByAdmin,
			req.ReceiveEmail, time.Now().Unix()*1000, threadID, req.ID))
		if err != nil {
			return err
		}

		// 隐藏状态可能改变
		thread, err = refreshThreadMeta(tx, threadID)
		return err
	})
	if err != nil {
		return common.Post{}, err
	}

	// 删除缓存
	err = dao.DeleteCacheForThreads(thread)
	if err != nil {
		return common.Post{}, err
	}

	return updated, nil
}

func ConfirmUnsubscribe(postID int64, threadID int64, editKey string) (post common.Post, thread common.Thread, err error) {
	post, err = GetPost(threadID, postID)
	if err != nil {
		return common.Post{}, common.Thread{}, err
	}

	thread, err = GetThreadMeta(threadID)
	if err != nil {
		return common.Post{}, common.Thread{}, err
	}

	if post.EditKey != editKey {
		return common.Post{}, common.Thread{}, errors.New("editKey is not correct")
	}
	return post, thread, nil
}

func PerformUnsubscribe(postID int64, threadID int64, editKey string, userConfirmed bool) (post common.Post, thread common.Thread, err error) {
	if !userConfirmed {
		return common.Post{}, common.Thread{}, errors.New("user is not confirmed")
	}

	post, thread, err = ConfirmUnsubscribe(postID, threadID, editKey)
	if err != nil {
		return common.Post{}, common.Thread{}, err
	}

	_, err = dao.DB.Exec("UPDATE posts SET receive_email = 0 WHERE id = ?", postID)
	if err != nil {
		return common.Post{}, common.Thread{}, err
	}
	post.ReceiveEmail = false
	return post, thread, nil
}
