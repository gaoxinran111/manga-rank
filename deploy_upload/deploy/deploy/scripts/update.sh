#!/bin/bash
###############################################################################
# 更新脚本 - 用于代码更新后重新部署
# 使用: sudo bash update.sh
###############################################################################

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

DEPLOY_DIR="/opt/manga-rank"
cd $DEPLOY_DIR

log_info "========================================="
log_info "开始更新部署..."
log_info "========================================="

# 停止服务
log_info "停止服务..."
pm2 stop manga-rank-backend || true
pm2 stop manga-rank-frontend || true
sudo systemctl stop manga-rank-crawler.timer || true

# 备份环境变量
log_info "备份环境变量..."
cp backend/.env /tmp/backend.env.bak 2>/dev/null || true
cp crawler/.env /tmp/crawler.env.bak 2>/dev/null || true
cp frontend/.env.local /tmp/frontend.env.bak 2>/dev/null || true

# 重新安装依赖和构建
log_info "更新后端..."
cd $DEPLOY_DIR/backend
npm ci --production
npm install
npm run build
npm prune --production

log_info "更新前端..."
cd $DEPLOY_DIR/frontend
npm ci
npm run build

log_info "更新爬虫依赖..."
cd $DEPLOY_DIR/crawler
source venv/bin/activate
pip install -r requirements.txt

# 恢复环境变量
log_info "恢复环境变量..."
if [ -f /tmp/backend.env.bak ]; then
    cp /tmp/backend.env.bak backend/.env
    cp /tmp/backend.env.bak crawler/.env
fi
if [ -f /tmp/frontend.env.bak ]; then
    cp /tmp/frontend.env.bak frontend/.env.local
fi

# 重启服务
log_info "重启服务..."
pm2 restart manga-rank-backend
pm2 restart manga-rank-frontend
sudo systemctl start manga-rank-crawler.timer

# 查看状态
log_info "服务状态:"
pm2 list

log_info "========================================="
log_info "更新完成!"
log_info "========================================="
log_info "查看日志: pm2 logs"
log_info "查看状态: pm2 status"
