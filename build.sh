#!/usr/bin/env bash
# ORBIS 全栈构建：前端 dist + 后端 jar，各自独立、也可只构建一端。
#
#   ./build.sh          构建前端 + 后端
#   ./build.sh web      只构建前端
#   ./build.sh server   只构建后端
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:-all}"

build_web() {
  echo "===== [1/2] 前端（Vite）====="
  cd "$ROOT/orbis-web"
  if [ ! -d node_modules ]; then
    echo "首次构建，安装依赖…"
    npm install --no-audit --no-fund
  fi
  npm run build
  echo "前端产物：$ROOT/orbis-web/dist"
}

build_server() {
  echo "===== [2/2] 后端（Maven）====="
  cd "$ROOT/orbis-server"
  mvn -q -DskipTests clean package
  echo "后端产物：$ROOT/orbis-server/target"
}

case "$TARGET" in
  web)    build_web ;;
  server) build_server ;;
  all)    build_web; build_server ;;
  *)      echo "用法：$0 [all|web|server]"; exit 1 ;;
esac

echo "===== 构建完成 ====="
