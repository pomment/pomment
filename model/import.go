package model

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/pomment/pomment/v2/common"
	"net/url"
	"os"
	"path/filepath"
	"strings"
)

type legacyIndexItem struct {
	ID  string `json:"id"`
	URL string `json:"url"`
}

// legacyPost 是 v1 的评论，只有 ID 和 Parent 的类型与现在不同
type legacyPost struct {
	common.Post
	ID     string `json:"id"`
	Parent string `json:"parent"`
}

type ImportResult struct {
	Threads int
	Posts   int
	// OrphanPosts 是父评论不存在、因此改为顶层评论的数量
	OrphanPosts int
	// Unindexed 是有元数据文件但不在 index.json 中、因此没有导入的评论串
	Unindexed []string
}

// ImportJSON 把 v1 的 JSON 数据导入空数据库，出错时不写入任何内容
func ImportJSON(dir string) (result ImportResult, err error) {
	var index []legacyIndexItem
	err = readLegacyJSON(filepath.Join(dir, "index.json"), &index)
	if err != nil {
		return ImportResult{}, err
	}

	slugs, err := legacySlugs(index)
	if err != nil {
		return ImportResult{}, err
	}

	result.Unindexed, err = unindexedThreads(dir, index)
	if err != nil {
		return ImportResult{}, err
	}

	err = inTx(func(tx *sql.Tx) (err error) {
		var occupied bool
		err = tx.QueryRow("SELECT EXISTS (SELECT 1 FROM threads)").Scan(&occupied)
		if err != nil {
			return err
		}
		if occupied {
			return errors.New("the database already contains threads, importing requires an empty one")
		}

		for i, e := range index {
			err = importLegacyThread(tx, dir, e, slugs[i], &result)
			if err != nil {
				return fmt.Errorf("thread %s: %w", e.ID, err)
			}
		}

		_, err = tx.Exec(refreshThreadSQL)
		return err
	})
	if err != nil {
		return ImportResult{}, err
	}
	return result, nil
}

func importLegacyThread(tx *sql.Tx, dir string, item legacyIndexItem, slug string, result *ImportResult) (err error) {
	var meta struct {
		Title  string `json:"title"`
		Locked bool   `json:"locked"`
	}
	err = readLegacyJSON(filepath.Join(dir, "threads", item.ID+".meta.json"), &meta)
	if err != nil {
		return err
	}

	var posts []legacyPost
	err = readLegacyJSON(filepath.Join(dir, "threads", item.ID+".json"), &posts)
	if err != nil {
		return err
	}

	threadID, err := insertThread(tx, common.Thread{Slug: slug, URL: item.URL, Title: meta.Title, Locked: meta.Locked})
	if err != nil {
		return err
	}

	// 先分配好 ID，父评论排在子评论之后时也能对应上
	ids := make(map[string]int64, len(posts))
	for i, e := range posts {
		ids[e.ID] = int64(result.Posts + i + 1)
	}

	for _, e := range posts {
		post := e.Post
		post.ID = ids[e.ID]
		if e.Parent != "" {
			parent, ok := ids[e.Parent]
			if !ok {
				result.OrphanPosts++
			}
			post.Parent = parent
		}
		// 早期版本没有 origContent
		if post.OrigContent == "" {
			post.OrigContent = post.Content
		}
		_, err = insertPost(tx, threadID, post)
		if err != nil {
			return fmt.Errorf("post %s: %w", e.ID, err)
		}
	}

	result.Threads++
	result.Posts += len(posts)
	return nil
}

// legacySlugs 取每个评论串 URL 路径的最后一段作为 slug
func legacySlugs(index []legacyIndexItem) (slugs []string, err error) {
	var errs []error
	slugs = make([]string, len(index))
	owners := make(map[string]string, len(index))
	for i, e := range index {
		slug, err := legacySlug(e.URL)
		if err != nil {
			errs = append(errs, err)
			continue
		}
		if owner, ok := owners[slug]; ok {
			errs = append(errs, fmt.Errorf("%q and %q share the same slug %q", owner, e.URL, slug))
			continue
		}
		owners[slug] = e.URL
		slugs[i] = slug
	}
	return slugs, errors.Join(errs...)
}

func legacySlug(pageURL string) (slug string, err error) {
	u, err := url.Parse(pageURL)
	if err != nil {
		return "", err
	}
	p := strings.TrimRight(u.EscapedPath(), "/")
	slug, err = url.PathUnescape(p[strings.LastIndex(p, "/")+1:])
	if err != nil {
		return "", err
	}
	if slug == "" {
		return "", fmt.Errorf("unable to derive a slug from %q", pageURL)
	}
	return slug, nil
}

func unindexedThreads(dir string, index []legacyIndexItem) (ids []string, err error) {
	entries, err := os.ReadDir(filepath.Join(dir, "threads"))
	if err != nil {
		return nil, err
	}
	indexed := make(map[string]bool, len(index))
	for _, e := range index {
		indexed[e.ID] = true
	}
	for _, e := range entries {
		id, isMeta := strings.CutSuffix(e.Name(), ".meta.json")
		if isMeta && !indexed[id] {
			ids = append(ids, id)
		}
	}
	return ids, nil
}

func readLegacyJSON(p string, target any) (err error) {
	data, err := os.ReadFile(p)
	if err != nil {
		return err
	}
	err = json.Unmarshal(data, target)
	if err != nil {
		return fmt.Errorf("%s: %w", p, err)
	}
	return nil
}
