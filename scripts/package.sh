#!/usr/bin/env bash
# 编译各平台的二进制文件，打包到 release/。需要先用 make dashboard 构建管理面板。
# 用法：scripts/package.sh <版本号>
set -euo pipefail
cd "$(dirname "$0")/.."

version=$1
if [ ! -f dashboard/dist/index.html ]; then
  echo "The dashboard is not built, run make dashboard first." >&2
  exit 1
fi

rm -rf release
mkdir release
for target in linux/amd64 linux/arm64 darwin/amd64 darwin/arm64 windows/amd64; do
  os=${target%/*}
  arch=${target#*/}
  name=pomment-go_${version}_${os}_${arch}
  binary=pomment-go
  if [ "$os" = windows ]; then
    binary=pomment-go.exe
  fi

  mkdir "release/$name"
  CGO_ENABLED=0 GOOS=$os GOARCH=$arch go build -trimpath -ldflags="-s -w" -o "release/$name/$binary" ./cli/main
  cp -R example README.md "release/$name/"
  if [ "$os" = windows ]; then
    (cd release && zip -qr "$name.zip" "$name")
  else
    tar -czf "release/$name.tar.gz" -C release "$name"
  fi
  rm -r "release/$name"
done

cd release
shasum -a 256 pomment-go_* > checksums.txt
cat checksums.txt
