#!/bin/bash
###############################################################################
# 步骤 4: 配置 Python 爬虫
# - 创建虚拟环境
# - 安装 Python 依赖
# - 创建日志目录
###############################################################################

set -e

source $(dirname "$0")/deploy.sh 2>/dev/null || true

CRAWLER_DIR="/opt/manga-rank/crawler"

log_info "进入爬虫目录..."
cd $CRAWLER_DIR

log_info "创建 Python 虚拟环境..."
python3 -m venv venv

log_info "激活虚拟环境并安装依赖..."
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

log_info "创建爬虫日志目录..."
mkdir -p /var/log/manga-rank/crawler
touch /var/log/manga-rank/crawler/crawler.log
chown -R www-data:www-data /var/log/manga-rank/crawler

log_info "创建数据目录..."
mkdir -p /opt/manga-rank/data
chown -R www-data:www-data /opt/manga-rank/data

log_info "Python 爬虫配置完成!"
log_info "爬虫目录: $CRAWLER_DIR"
log_info "虚拟环境: $CRAWLER_DIR/venv"
