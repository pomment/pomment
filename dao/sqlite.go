package dao

import (
	"database/sql"
	_ "embed"
	"fmt"
	"path/filepath"

	_ "modernc.org/sqlite"
)

// maxSchemaVersion 是可以打开的最高 user_version。schema.sql 建出的是版本 1；
// 版本 2 由 pomment-next 升级而来，threads 和 posts 两张表与版本 1 相同。
const maxSchemaVersion = 2

//go:embed schema.sql
var schemaSQL string

// DB 在 OpenDatabase 成功后可用
var DB *sql.DB

// OpenDatabase 打开 BasePath 下的 pomment.db，不存在时创建
func OpenDatabase() (err error) {
	absPath := filepath.Join(BasePath, "pomment.db")

	// 事务一律 BEGIN IMMEDIATE：先读后写的事务如果中途才升级为写锁，会直接失败而不是等待
	db, err := sql.Open("sqlite", absPath+"?_busy_timeout=5000&_foreign_keys=1&_journal_mode=WAL&_txlock=immediate")
	if err != nil {
		return err
	}

	err = initSchema(db)
	if err != nil {
		db.Close()
		return fmt.Errorf("unable to open %s: %w", absPath, err)
	}

	DB = db
	return nil
}

func CloseDatabase() (err error) {
	return DB.Close()
}

func initSchema(db *sql.DB) (err error) {
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var version int
	err = tx.QueryRow("PRAGMA user_version").Scan(&version)
	if err != nil {
		return err
	}
	if version > maxSchemaVersion {
		return fmt.Errorf("unsupported schema version %d", version)
	}
	if version == 0 {
		_, err = tx.Exec(schemaSQL)
		if err != nil {
			return err
		}
	}
	return tx.Commit()
}
