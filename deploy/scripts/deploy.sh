#!/bin/bash
###############################################################################
# 漫剧排行榜 - Ubuntu 22.04 服务器部署脚本
# 用途: 在全新的 Ubuntu 22.04 服务器上部署完整应用
# 使用: sudo bash deploy.sh
###############################################################################

set -e  # 遇到错误立即退出

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查 root 权限
if [ "$EUID" -ne 0 ]; then 
    log_error "请使用 sudo 运行此脚本"
    exit 1
fi

# 创建部署目录
DEPLOY_DIR="/opt/manga-rank"
log_info "创建部署目录: $DEPLOY_DIR"
mkdir -p $DEPLOY_DIR

# 复制项目文件（排除大文件）
log_info "复制项目文件到部署目录（排除 node_modules、缓存等）..."

# 定义排除模式
EXCLUDE_PATTERNS=(
    "node_modules"
    ".cover-cache"
    "__pycache__"
    "*.log"
    ".next"
    "out"
    ".vscode"
    ".idea"
    ".git"
    ".DS_Store"
    "Thumbs.db"
)

# 构建 rsync 排除参数
RSYNC_EXCLUDES=""
for pattern in "${EXCLUDE_PATTERNS[@]}"; do
    RSYNC_EXCLUDES="$RSYNC_EXCLUDES --exclude=$pattern"
done

# 使用 rsync 复制文件（智能排除）
rsync -av --progress \
    $RSYNC_EXCLUDES \
    $(dirname "$0")/../ \
    $DEPLOY_DIR/

# 如果 rsync 不可用，回退到 cp（但需要手动清理）
if [ $? -ne 0 ]; then
    log_warn "rsync 不可用，使用 cp 命令（将包含不必要文件）"
    cp -r $(dirname "$0")/../* $DEPLOY_DIR/
    
    # 手动清理大目录
    log_info "清理不必要的大文件..."
    rm -rf $DEPLOY_DIR/backend/node_modules
    rm -rf $DEPLOY_DIR/backend/.cover-cache
    rm -rf $DEPLOY_DIR/frontend/node_modules
    rm -rf $DEPLOY_DIR/frontend/.next
    rm -rf $DEPLOY_DIR/crawler/__pycache__
    find $DEPLOY_DIR -name "*.log" -delete
fi

cd $DEPLOY_DIR

# 加载配置
if [ -f "deploy/.env.production" ]; then
    log_info "加载环境变量配置..."
    source deploy/.env.production
else
    log_error "未找到 deploy/.env.production 配置文件"
    log_error "请先复制 deploy/.env.example 并修改配置"
    exit 1
fi

# 步骤 1: 安装系统依赖
log_info "===== 步骤 1/7: 安装系统依赖 ====="
bash $DEPLOY_DIR/deploy/scripts/01-install-dependencies.sh

# 步骤 2: 配置 MySQL 数据库
log_info "===== 步骤 2/7: 配置 MySQL 数据库 ====="
bash $DEPLOY_DIR/deploy/scripts/02-setup-mysql.sh

# 步骤 3: 配置 Node.js 后端
log_info "===== 步骤 3/7: 配置 Node.js 后端 ====="
bash $DEPLOY_DIR/deploy/scripts/03-setup-backend.sh

# 步骤 4: 配置 Python 爬虫
log_info "===== 步骤 4/7: 配置 Python 爬虫 ====="
bash $DEPLOY_DIR/deploy/scripts/04-setup-crawler.sh

# 步骤 5: 配置 Next.js 前端
log_info "===== 步骤 5/7: 配置 Next.js 前端 ====="
bash $DEPLOY_DIR/deploy/scripts/05-setup-frontend.sh

# 步骤 6: 配置 Nginx 反向代理
log_info "===== 步骤 6/7: 配置 Nginx 反向代理 ====="
bash $DEPLOY_DIR/deploy/scripts/06-setup-nginx.sh

# 步骤 7: 启动所有服务
log_info "===== 步骤 7/7: 启动所有服务 ====="
bash $DEPLOY_DIR/deploy/scripts/07-start-services.sh

log_info "========================================="
log_info "部署完成!"
log_info "========================================="
log_info "服务状态检查: systemctl status manga-rank-backend"
log_info "日志查看: journalctl -u manga-rank-backend -f"
log_info "Nginx 配置: nginx -t"
log_info "========================================="
