#!/bin/bash
###############################################################################
# 步骤 3: 配置 Node.js 后端
# - 安装依赖
# - 构建 TypeScript
# - 创建日志目录
###############################################################################

set -e

source $(dirname "$0")/deploy.sh 2>/dev/null || true

BACKEND_DIR="/opt/manga-rank/backend"

log_info "进入后端目录..."
cd $BACKEND_DIR

log_info "安装 Node.js 依赖..."
npm ci --production

log_info "安装开发依赖(用于构建)..."
npm install

log_info "构建 TypeScript 项目..."
npm run build

log_info "移除开发依赖..."
npm prune --production

log_info "创建日志目录..."
mkdir -p /var/log/manga-rank
touch /var/log/manga-rank/backend.log
chown -R www-data:www-data /var/log/manga-rank

log_info "Node.js 后端配置完成!"
log_info "后端目录: $BACKEND_DIR"
log_info "构建输出: $BACKEND_DIR/dist/"
