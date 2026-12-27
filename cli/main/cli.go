package main

import (
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/model"
	"github.com/urfave/cli/v2"
	"log"
	"os"
)

// pathFlag 指定 config.toml、pomment.db 和 template/ 所在的目录。
// 全局和每个子命令各有一份，两种写法都能用。
func pathFlag() *cli.StringFlag {
	return &cli.StringFlag{
		Name:  "path",
		Usage: "Directory holding config.toml, pomment.db and template/",
		Value: ".",
	}
}

// resolvePath 返回数据路径。子命令的同名 flag 会遮蔽全局的，所以按 lineage
// 取第一个真正被设置过的值，没设置过就是当前目录。
func resolvePath(c *cli.Context) string {
	for _, ctx := range c.Lineage() {
		if ctx.IsSet("path") {
			return ctx.String("path")
		}
	}
	return "."
}

var commands []*cli.Command

func init() {
	commands = []*cli.Command{
		{
			Name:     "start",
			Usage:    "Run the Pomment RESTful API service",
			Category: "server",
			Flags:    []cli.Flag{pathFlag()},
			Action: func(c *cli.Context) error {
				return StartStandaloneServer(resolvePath(c))
			},
		},
		{
			Name:      "import-json",
			Usage:     "Import v1 JSON data into an empty pomment.db in the data path",
			ArgsUsage: "[directory containing index.json and threads/, defaults to the current one]",
			Category:  "data",
			Flags:     []cli.Flag{pathFlag()},
			Action: func(c *cli.Context) error {
				return ImportJSON(resolvePath(c), c.Args().First())
			},
		},
	}
}

func ImportJSON(basePath, dir string) error {
	dao.InitDataBasePath(basePath)

	err := dao.OpenDatabase()
	if err != nil {
		return err
	}
	defer dao.CloseDatabase()

	result, err := model.ImportJSON(dir)
	if err != nil {
		return err
	}

	log.Printf("Imported %d threads and %d posts.", result.Threads, result.Posts)
	if result.OrphanPosts > 0 {
		log.Printf("%d posts replied to a missing post and are now top-level.", result.OrphanPosts)
	}
	for _, id := range result.Unindexed {
		log.Printf("Skipped thread %s: not listed in index.json.", id)
	}
	return nil
}

func main() {
	app := &cli.App{
		Name:     "Pomment",
		Usage:    "Pomment backend service",
		Flags:    []cli.Flag{pathFlag()},
		Commands: commands,
	}

	if err := app.Run(os.Args); err != nil {
		log.Fatal(err)
	}
}
