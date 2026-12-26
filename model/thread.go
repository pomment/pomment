package model

import (
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/pomment/pomment/v2/common"
	"github.com/pomment/pomment/v2/dao"
	"modernc.org/sqlite"
	sqlite3 "modernc.org/sqlite/lib"
)

const threadColumns = "id, slug, url, title, first_post_at, latest_post_at, amount, locked"

// refreshThreadSQL 重新统计评论串。首末评论时间包含隐藏评论，评论计数不包含。
const refreshThreadSQL = `
UPDATE threads SET
  amount = (SELECT COUNT(*) FROM posts WHERE thread_id = threads.id AND hidden = 0),
  first_post_at = COALESCE((SELECT MIN(created_at) FROM posts WHERE thread_id = threads.id), 0),
  latest_post_at = COALESCE((SELECT MAX(created_at) FROM posts WHERE thread_id = threads.id), 0)`

func scanThread(row scanner) (item common.Thread, err error) {
	err = row.Scan(&item.ID, &item.Slug, &item.URL, &item.Title, &item.FirstPostAt, &item.LatestPostAt, &item.Amount, &item.Locked)
	if errors.Is(err, sql.ErrNoRows) {
		err = ErrNotFound
	}
	return item, err
}

// GetThreadList 获取全部评论串元数据，最近有评论的在前
func GetThreadList() (list []common.Thread, err error) {
	return queryAll(scanThread, "SELECT "+threadColumns+" FROM threads ORDER BY latest_post_at DESC, id")
}

// GetThreadMeta 获取评论串元数据
func GetThreadMeta(id int64) (item common.Thread, err error) {
	return scanThread(dao.DB.QueryRow("SELECT "+threadColumns+" FROM threads WHERE id = ?", id))
}

// GetThreadMetaBySlug 获取评论串元数据（通过 slug）
func GetThreadMetaBySlug(slug string) (item common.Thread, err error) {
	return threadBySlug(dao.DB, slug)
}

func threadBySlug(q querier, slug string) (item common.Thread, err error) {
	return scanThread(q.QueryRow("SELECT "+threadColumns+" FROM threads WHERE slug = ?", slug))
}

// GetThreadMetaBySlugs 获取多个评论串的元数据，结果只包含存在的评论串
func GetThreadMetaBySlugs(slugs []string) (list []common.Thread, err error) {
	slugsJSON, err := json.Marshal(slugs)
	if err != nil {
		return nil, err
	}
	return queryAll(scanThread, "SELECT "+threadColumns+" FROM threads WHERE slug IN (SELECT value FROM json_each(?))", string(slugsJSON))
}

type EditThreadMetaArgs struct {
	ID     int64  `json:"id" validate:"required"`
	Slug   string `json:"slug" validate:"required"`
	URL    string `json:"url"`
	Title  string `json:"title" validate:"required"`
	Locked bool   `json:"locked"`
}

// EditThreadMeta 编辑评论串元数据。评论计数和首末评论时间由评论数据得出，不接受编辑。
func EditThreadMeta(req EditThreadMetaArgs) (item common.Thread, err error) {
	var previous common.Thread
	err = inTx(func(tx *sql.Tx) (err error) {
		previous, err = scanThread(tx.QueryRow("SELECT "+threadColumns+" FROM threads WHERE id = ?", req.ID))
		if err != nil {
			return err
		}
		item, err = scanThread(tx.QueryRow(
			"UPDATE threads SET slug = ?, url = ?, title = ?, locked = ? WHERE id = ? RETURNING "+threadColumns,
			req.Slug, req.URL, req.Title, req.Locked, req.ID))
		return err
	})

	var sqliteErr *sqlite.Error
	if errors.As(err, &sqliteErr) && sqliteErr.Code() == sqlite3.SQLITE_CONSTRAINT_UNIQUE {
		err = ErrSlugTaken
	}
	if err != nil {
		return common.Thread{}, err
	}

	// 删除缓存。slug 可能改变，旧 slug 的缓存也要删除。
	err = dao.DeleteCacheForThreads(previous, item)
	if err != nil {
		return common.Thread{}, err
	}

	return item, nil
}

func insertThread(q querier, item common.Thread) (id int64, err error) {
	res, err := q.Exec("INSERT INTO threads (slug, url, title, locked) VALUES (?, ?, ?, ?)", item.Slug, item.URL, item.Title, item.Locked)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

// threadForSubmit 获取评论串（如果不存在则增加一条）
func threadForSubmit(tx *sql.Tx, slug string, url string, title string) (item common.Thread, err error) {
	item, err = threadBySlug(tx, slug)
	if !errors.Is(err, ErrNotFound) {
		return item, err
	}

	item = common.Thread{Slug: slug, URL: url, Title: title}
	item.ID, err = insertThread(tx, item)
	return item, err
}

func refreshThreadMeta(q querier, id int64) (item common.Thread, err error) {
	return scanThread(q.QueryRow(refreshThreadSQL+" WHERE id = ? RETURNING "+threadColumns, id))
}

// UpdateAllThreadMeta 重新统计所有评论串，并删除它们的缓存
func UpdateAllThreadMeta() (err error) {
	threads, err := queryAll(scanThread, refreshThreadSQL+" RETURNING "+threadColumns)
	if err != nil {
		return err
	}
	return dao.DeleteCacheForThreads(threads...)
}
