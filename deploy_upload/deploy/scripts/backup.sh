#!/bin/bash
###############################################################################
# 备份脚本 - 备份数据库和重要文件
# 使用: sudo bash backup.sh
###############################################################################

set -e

# 颜色输出
GREEN='\033[0;32m'
NC='\033[0m'

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

BACKUP_DIR="/opt/manga-rank/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DEPLOY_DIR="/opt/manga-rank"

# 创建备份目录
mkdir -p $BACKUP_DIR

log_info "开始备份..."

# 加载配置
if [ -f "$DEPLOY_DIR/deploy/.env.production" ]; then
    source $DEPLOY_DIR/deploy/.env.production
else
    echo "未找到配置文件"
    exit 1
fi

# 备份数据库
log_info "备份数据库: ${DB_NAME}..."
mysqldump -u ${DB_USER} -p${DB_PASS} \
    --single-transaction \
    --routines \
    --triggers \
    ${DB_NAME} | gzip > $BACKUP_DIR/db_${TIMESTAMP}.sql.gz

# 备份环境变量
log_info "备份环境变量..."
cp $DEPLOY_DIR/backend/.env $BACKUP_DIR/backend_env_${TIMESTAMP}.bak 2>/dev/null || true
cp $DEPLOY_DIR/crawler/.env $BACKUP_DIR/crawler_env_${TIMESTAMP}.bak 2>/dev/null || true

# 备份 COS 封面图(如果有配置)
if [ -n "$COS_BUCKET" ] && [ "$COS_BUCKET" != "your_cos_bucket_name" ]; then
    log_info "COS 图片无需备份(云端存储)"
fi

# 清理旧备份(保留最近30天)
log_info "清理30天前的旧备份..."
find $BACKUP_DIR -name "*.gz" -mtime +30 -delete
find $BACKUP_DIR -name "*.bak" -mtime +30 -delete

# 显示备份信息
BACKUP_SIZE=$(du -sh $BACKUP_DIR | cut -f1)
log_info "备份完成!"
log_info "备份目录: $BACKUP_DIR"
log_info "备份大小: $BACKUP_SIZE"
log_info "备份文件:"
ls -lh $BACKUP_DIR/*${TIMESTAMP}* 2>/dev/null || true

log_info "恢复数据库命令:"
log_info "  gunzip < $BACKUP_DIR/db_${TIMESTAMP}.sql.gz | mysql -u ${DB_USER} -p ${DB_NAME}"
