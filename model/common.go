package model

import (
	"database/sql"
	"errors"
	"github.com/pomment/pomment/v2/dao"
)

var (
	ErrNotFound     = errors.New("not found")
	ErrThreadLocked = errors.New("thread is locked")
	ErrSlugTaken    = errors.New("slug is already used by another thread")
)

// querier 由 *sql.DB 和 *sql.Tx 实现
type querier interface {
	Exec(query string, args ...any) (sql.Result, error)
	QueryRow(query string, args ...any) *sql.Row
}

// scanner 由 *sql.Row 和 *sql.Rows 实现
type scanner interface {
	Scan(dest ...any) error
}

func inTx(fn func(tx *sql.Tx) error) (err error) {
	tx, err := dao.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	err = fn(tx)
	if err != nil {
		return err
	}
	return tx.Commit()
}

// queryAll 读取所有行，没有结果时返回空切片（序列化为 [] 而不是 null）
func queryAll[T any](scan func(row scanner) (T, error), query string, args ...any) (list []T, err error) {
	rows, err := dao.DB.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list = make([]T, 0)
	for rows.Next() {
		item, err := scan(rows)
		if err != nil {
			return nil, err
		}
		list = append(list, item)
	}
	return list, rows.Err()
}
