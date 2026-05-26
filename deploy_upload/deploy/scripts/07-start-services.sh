#!/bin/bash
###############################################################################
# 步骤 7: 启动所有服务
# - 使用 PM2 管理 Node.js 进程
# - 配置 systemd 管理爬虫定时任务
# - 设置开机自启
###############################################################################

set -e

source $(dirname "$0")/deploy.sh 2>/dev/null || true

DEPLOY_DIR="/opt/manga-rank"
ENV_FILE="$DEPLOY_DIR/deploy/.env.production"

log_info "配置后端环境变量..."
if [ -f "$ENV_FILE" ]; then
    source $ENV_FILE
    cp $ENV_FILE $DEPLOY_DIR/backend/.env
    cp $ENV_FILE $DEPLOY_DIR/crawler/.env
    cp $ENV_FILE $DEPLOY_DIR/frontend/.env.local
    log_info "环境变量已复制到各模块"
else
    log_error "环境变量文件不存在: $ENV_FILE"
    exit 1
fi

# 启动后端服务
log_info "启动后端服务 (PM2)..."
cd $DEPLOY_DIR/backend
pm2 start npm --name "manga-rank-backend" -- start
pm2 save
pm2 startup systemd -u www-data --hp /var/www

# 启动前端服务
log_info "启动前端服务 (PM2)..."
cd $DEPLOY_DIR/frontend
pm2 start npm --name "manga-rank-frontend" -- start
pm2 save

# 安装爬虫 systemd 服务
log_info "安装爬虫定时任务服务..."
if [ -f "$DEPLOY_DIR/deploy/systemd/manga-rank-crawler.timer" ]; then
    cp $DEPLOY_DIR/deploy/systemd/manga-rank-crawler.service /etc/systemd/system/
    cp $DEPLOY_DIR/deploy/systemd/manga-rank-crawler.timer /etc/systemd/system/
    
    systemctl daemon-reload
    systemctl enable manga-rank-crawler.timer
    systemctl start manga-rank-crawler.timer
    
    log_info "爬虫定时任务已启用"
else
    log_warn "未找到爬虫 systemd 配置文件,跳过..."
fi

# 显示服务状态
log_info "检查所有服务状态..."
pm2 list

log_info "查看服务日志:"
log_info "  后端: pm2 logs manga-rank-backend"
log_info "  前端: pm2 logs manga-rank-frontend"
log_info "  爬虫: journalctl -u manga-rank-crawler -f"

log_info "所有服务启动完成!"
