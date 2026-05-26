#!/bin/bash
###############################################################################
# 步骤 1: 安装系统依赖
# - Node.js 18.x LTS
# - Python 3.10+
# - MySQL 8.0
# - Nginx
# - 其他工具
###############################################################################

set -e

source $(dirname "$0")/deploy.sh 2>/dev/null || true

log_info "更新系统包..."
apt-get update -y

# 安装基础工具
log_info "安装基础工具..."
apt-get install -y \
    curl \
    wget \
    git \
    build-essential \
    software-properties-common \
    unzip

# 安装 Node.js 18.x LTS
log_info "安装 Node.js 18.x LTS..."
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs
log_info "Node.js 版本: $(node -v)"
log_info "npm 版本: $(npm -v)"

# 安装 PM2 (Node.js 进程管理器)
log_info "安装 PM2..."
npm install -g pm2

# 安装 Python 3 和 pip
log_info "安装 Python 3..."
apt-get install -y python3 python3-pip python3-venv
log_info "Python 版本: $(python3 --version)"

# 安装 MySQL 8.0
log_info "安装 MySQL 8.0..."
debconf-set-selections <<EOF
mysql-server mysql-server/root_password password ${DB_ROOT_PASSWORD:-root123}
mysql-server mysql-server/root_password_again password ${DB_ROOT_PASSWORD:-root123}
EOF
apt-get install -y mysql-server-8.0
log_info "MySQL 版本: $(mysql --version)"

# 启动 MySQL 服务
systemctl enable mysql
systemctl start mysql

# 安装 Nginx
log_info "安装 Nginx..."
apt-get install -y nginx
systemctl enable nginx
log_info "Nginx 版本: $(nginx -v 2>&1)"

# 清理
log_info "清理不需要的包..."
apt-get autoremove -y
apt-get clean

log_info "系统依赖安装完成!"
