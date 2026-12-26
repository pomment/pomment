package pomment

import (
	"github.com/pomment/pomment/v2/config"
	"github.com/pomment/pomment/v2/dao"
	"path"
)

// InitConfig Initialize Pomment from config file and open its database
func InitConfig(basePath string) (err error) {
	dao.InitDataBasePath(path.Join(basePath))
	err = config.InitConfig(basePath)
	if err != nil {
		return err
	}
	return dao.OpenDatabase()
}

func InitExampleConfig(basePath string) (err error) {
	return config.InitExampleConfig(basePath)
}

// ConnectToRedisServer Connect to a Redis server for pomment service
func ConnectToRedisServer(enabled bool, addr string, password string, db int) {
	dao.ConnectToRedisServer(enabled, addr, password, db)
}
