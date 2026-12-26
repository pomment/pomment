package main

import (
	"github.com/pomment/pomment/v2/dao"
	"github.com/pomment/pomment/v2/model"
	"github.com/urfave/cli/v2"
	"log"
	"os"
)

var commands []*cli.Command

func init() {
	commands = []*cli.Command{
		{
			Name:     "start",
			Usage:    "Run the Pomment RESTful API service",
			Category: "server",
			Action: func(c *cli.Context) error {
				err := StartStandaloneServer(c.String(""))
				return err
			},
		},
		{
			Name:      "import-json",
			Usage:     "Import v1 JSON data into an empty pomment.db in the current directory",
			ArgsUsage: "[directory containing index.json and threads/, defaults to the current one]",
			Category:  "data",
			Action: func(c *cli.Context) error {
				return ImportJSON(c.Args().First())
			},
		},
	}
}

func ImportJSON(dir string) error {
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
		Commands: commands,
	}

	if err := app.Run(os.Args); err != nil {
		log.Fatal(err)
	}
}
