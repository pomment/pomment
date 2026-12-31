#!/bin/sh
# 以 /data 属主的身份运行，宿主机上的用户不用 sudo 就能编辑里面的文件。
# 属主是 root 时（例如目录是 Docker 自动创建的）换成一个没有特权的 ID。
set -eu

if [ "$(id -u)" != 0 ]; then
  exec pomment-go "$@"
fi

owner=$(stat -c %u:%g /data)
case $owner in
  0:*) owner=65532:65532 ;;
esac
# 单独以只读方式挂载的文件改不了属主，能读就不影响运行
chown -R "$owner" /data || true
exec su-exec "$owner" pomment-go "$@"
