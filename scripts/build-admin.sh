#!/usr/bin/env bash
# build-admin.sh — 在仓库根目录构建前台 + 新 Vue 后台，并用新后台替换 dist/admin/
#
# 用法（在 home2026 仓库根目录执行）：
#   bash scripts/build-admin.sh                 # 完整构建：前台 build → admin build → 替换 dist/admin/
#   SKIP_ADMIN=1 bash scripts/build-admin.sh    # 跳过开关：只构建前台，不装配新后台（dist 中不含 /admin/）
#   bash scripts/build-admin.sh --skip-frontend # 只构建 admin 并替换 dist/admin/（dist 须已存在）
#
# 说明：
# - 旧单文件后台已清理（根 admin/index.html、public/admin/index.html 均已删除）；
#   dist/admin/ 只由本脚本第 3 步用 admin/ 的构建产物装配，前台构建不再产出旧后台。
# - Cloudflare Pages（feat/vue-admin 分支预览）构建命令填：bash scripts/build-admin.sh ，输出目录填：dist
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

SKIP_FRONTEND=0
for arg in "$@"; do
  case "$arg" in
    --skip-frontend) SKIP_FRONTEND=1 ;;
    *) echo "未知参数: $arg" >&2; exit 2 ;;
  esac
done

if [ "$SKIP_FRONTEND" -eq 0 ]; then
  echo "==> [1/3] 构建前台（React，命令与现状一致）"
  if [ -f package-lock.json ]; then
    npm ci
  else
    npm install
  fi
  npm run build:frontend
else
  echo "==> [1/3] 跳过前台构建（--skip-frontend，要求 dist/ 已存在）"
  [ -d dist ] || { echo "dist/ 不存在，请先做一次完整构建" >&2; exit 1; }
fi

if [ "${SKIP_ADMIN:-0}" = "1" ]; then
  echo "==> SKIP_ADMIN=1：跳过新后台装配（dist 中不含 /admin/），结束"
  exit 0
fi

echo "==> [2/3] 构建新 Vue 后台（admin/）"
cd "$ROOT/admin"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi
npm run build

echo "==> [3/3] 清空 dist/admin/ 并拷入新后台产物"
rm -rf "$ROOT/dist/admin"
mkdir -p "$ROOT/dist/admin"
cp -r "$ROOT/admin/dist/." "$ROOT/dist/admin/"

echo "==> 完成：dist/ 可直接部署（dist/admin/ 为新 Vue 后台，其余为原前台产物）"
