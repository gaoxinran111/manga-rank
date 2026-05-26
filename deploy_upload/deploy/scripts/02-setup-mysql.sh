#!/bin/bash
###############################################################################
# 步骤 2: 配置 MySQL 数据库
# - 设置 root 密码
# - 创建应用数据库
# - 创建应用用户
# - 导入数据库结构
###############################################################################

set -e

source $(dirname "$0")/deploy.sh 2>/dev/null || true

DB_ROOT_PASSWORD="${DB_ROOT_PASSWORD:-root123}"
DB_APP_USER="${DB_USER:-manga_rank_user}"
DB_APP_PASSWORD="${DB_PASS:-manga_rank_pass_2024}"
DB_NAME="${DB_NAME:-manga_rank}"

log_info "配置 MySQL root 密码..."
mysql -u root <<EOF
ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '${DB_ROOT_PASSWORD}';
FLUSH PRIVILEGES;
EOF

log_info "创建数据库: ${DB_NAME}..."
mysql -u root -p${DB_ROOT_PASSWORD} <<EOF
CREATE DATABASE IF NOT EXISTS ${DB_NAME} 
    CHARACTER SET utf8mb4 
    COLLATE utf8mb4_unicode_ci;
EOF

log_info "创建应用用户: ${DB_APP_USER}..."
mysql -u root -p${DB_ROOT_PASSWORD} <<EOF
CREATE USER IF NOT EXISTS '${DB_APP_USER}'@'localhost' IDENTIFIED BY '${DB_APP_PASSWORD}';
GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_APP_USER}'@'localhost';
FLUSH PRIVILEGES;
EOF

log_info "导入数据库结构..."
if [ -f "backend/src/db/schema.sql" ]; then
    mysql -u root -p${DB_ROOT_PASSWORD} ${DB_NAME} < backend/src/db/schema.sql
    log_info "数据库结构导入成功!"
else
    log_error "未找到数据库结构文件: backend/src/db/schema.sql"
    exit 1
fi

log_info "验证数据库连接..."
mysql -u ${DB_APP_USER} -p${DB_APP_PASSWORD} ${DB_NAME} -e "SELECT 'Connection successful!' AS status;"

log_info "MySQL 数据库配置完成!"
log_info "数据库名称: ${DB_NAME}"
log_info "应用用户: ${DB_APP_USER}"
