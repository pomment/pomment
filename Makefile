# 定义 Go 编译器命令
GOCMD=go
GOBUILD=$(GOCMD) build
GOCLEAN=$(GOCMD) clean

# 定义目标名称和依赖文件
TARGET=pomment-go

# 项目级 Agent Skills 由 skills-lock.json 锁定版本
SKILLS_CMD=npx --yes skills
SKILLS_AGENTS=--agent claude-code --agent codex

.PHONY: all clean build dashboard init skills

all: build

build: dashboard
	$(GOBUILD) -o $(TARGET) ./cli/main

# 管理面板，构建产物会嵌入到二进制文件中
dashboard:
	cd dashboard && pnpm install --frozen-lockfile && pnpm build

# 从 lockfile 恢复项目级 Agent Skills，不升级版本
skills:
	$(SKILLS_CMD) install --frozen-lockfile $(SKILLS_AGENTS)

# 初始化开发环境
init: skills

clean:
	$(GOCLEAN)
