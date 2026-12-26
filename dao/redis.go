package dao

import (
	"context"
	"errors"
	"github.com/pomment/pomment/v2/common"
	"github.com/redis/go-redis/v9"
	"strconv"
	"time"
)

var RedisClient *redis.Client
var ExpireTime = 86400
var isEnabled = false

var ctx = context.Background()

func ConnectToRedisServer(enabled bool, addr string, password string, db int) {
	isEnabled = enabled
	if !isEnabled {
		return
	}
	RedisClient = redis.NewClient(&redis.Options{
		Addr:     addr,
		Password: password,
		DB:       db,
	})
}

func SetCache(key string, value string) (e error) {
	if !isEnabled {
		return nil
	}
	err := RedisClient.Set(ctx, key, value, time.Duration(ExpireTime)*time.Second).Err()
	if err != nil {
		return err
	}
	return nil
}

func GetCache(key string) (v string, e error) {
	if !isEnabled {
		return "", nil
	}
	val, err := RedisClient.Get(ctx, key).Result()
	if errors.Is(err, redis.Nil) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return val, nil
}

func DeleteAllCache() (e error) {
	if !isEnabled {
		return nil
	}
	_, err := RedisClient.FlushAll(ctx).Result()
	if errors.Is(err, redis.Nil) {
		return nil
	}
	if err != nil {
		return err
	}
	return nil
}

// DeleteCacheForThreads 删除评论串的评论列表缓存
func DeleteCacheForThreads(threads ...common.Thread) (err error) {
	if !isEnabled || len(threads) == 0 {
		return nil
	}
	keys := make([]string, 0, len(threads)*2)
	for _, e := range threads {
		keys = append(keys, common.CachePostIDKeyPrefix+strconv.FormatInt(e.ID, 10), common.CachePostSlugKeyPrefix+e.Slug)
	}
	return RedisClient.Del(ctx, keys...).Err()
}
