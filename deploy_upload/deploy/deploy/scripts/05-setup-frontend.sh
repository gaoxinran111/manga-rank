#!/bin/bash
###############################################################################
# 步骤 5: 配置 Next.js 前端
# - 安装依赖
# - 构建生产版本
# - 配置环境变量
###############################################################################

set -e

source $(dirname "$0")/deploy.sh 2>/dev/null || true

FRONTEND_DIR="/opt/manga-rank/frontend"

log_info "进入前端目录..."
cd $FRONTEND_DIR

log_info "安装 Node.js 依赖..."
npm ci

log_info "创建前端环境变量文件..."
cat > .env.production <<EOF
NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL:-http://localhost/api}
NEXT_PUBLIC_SITE_NAME=${NEXT_PUBLIC_SITE_NAME:-漫剧排行榜}
EOF

log_info "构建 Next.js 生产版本..."
npm run build

log_info "创建前端日志目录..."
mkdir -p /var/log/manga-rank/frontend
touch /var/log/manga-rank/frontend/frontend.log
chown -R www-data:www-data /var/log/manga-rank/frontend

log_info "Next.js 前端配置完成!"
log_info "前端目录: $FRONTEND_DIR"
log_info "构建输出: $FRONTEND_DIR/.next/"
