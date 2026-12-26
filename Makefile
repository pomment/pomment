# 定义 Go 编译器命令
GOCMD=go
GOBUILD=$(GOCMD) build
GOCLEAN=$(GOCMD) clean

# 定义目标名称和依赖文件
TARGET=pomment-go

.PHONY: all clean build dashboard

all: build

build: dashboard
	$(GOBUILD) -o $(TARGET) ./cli/main

# 管理面板，构建产物会嵌入到二进制文件中
dashboard:
	cd dashboard && pnpm install --frozen-lockfile && pnpm build

clean:
	$(GOCLEAN)
