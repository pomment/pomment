package config

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/pelletier/go-toml/v2"
	"github.com/pomment/pomment/v2/common"
)

// 示例配置里程序不认识的字段会被悄悄忽略，照着填的人看不出没有生效
func TestExampleConfigHasNoUnknownFields(t *testing.T) {
	generated := t.TempDir()
	if err := InitExampleConfig(generated); err != nil {
		t.Fatal(err)
	}

	for _, dir := range []string{"../example", generated} {
		file, err := os.Open(filepath.Join(dir, "config.toml"))
		if err != nil {
			t.Fatal(err)
		}
		defer file.Close()

		var content common.PommentConfig
		err = toml.NewDecoder(file).DisallowUnknownFields().Decode(&content)
		if strict, ok := err.(*toml.StrictMissingError); ok {
			t.Errorf("%s:\n%s", file.Name(), strict.String())
		} else if err != nil {
			t.Errorf("%s: %v", file.Name(), err)
		}
	}
}
