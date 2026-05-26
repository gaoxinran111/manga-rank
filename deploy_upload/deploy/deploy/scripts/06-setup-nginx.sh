#!/bin/bash
###############################################################################
# 步骤 6: 配置 Nginx 反向代理
# - 配置反向代理规则
# - 配置静态资源缓存
# - 配置 SSL(可选)
###############################################################################

set -e

source $(dirname "$0")/deploy.sh 2>/dev/null || true

NGINX_CONF_DIR="/etc/nginx/sites-available"
NGINX_CONF_LINK="/etc/nginx/sites-enabled"
DOMAIN="${DOMAIN:-localhost}"

log_info "生成 Nginx 配置文件..."

cat > $NGINX_CONF_DIR/manga-rank <<EOF
# 上游服务器配置
upstream backend_server {
    server 127.0.0.1:3001;
    keepalive 64;
}

upstream frontend_server {
    server 127.0.0.1:3000;
    keepalive 64;
}

# HTTP 服务器配置
server {
    listen 80;
    server_name ${DOMAIN};

    # 日志配置
    access_log /var/log/nginx/manga-rank-access.log;
    error_log /var/log/nginx/manga-rank-error.log;

    # 客户端最大上传大小
    client_max_body_size 10M;

    # Gzip 压缩
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+text;

    # 静态资源缓存
    location ~* \.(jpg|jpeg|png|gif|ico|svg|webp)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location ~* \.(css|js)$ {
        expires 7d;
        add_header Cache-Control "public";
    }

    # 前端应用 (Next.js)
    location / {
        proxy_pass http://frontend_server;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }

    # 后端 API
    location /api/ {
        proxy_pass http://backend_server;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        
        # API 不缓存
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Pragma "no-cache";
        add_header Expires 0;
    }

    # 健康检查
    location /health {
        access_log off;
        return 200 "OK\n";
        add_header Content-Type text/plain;
    }
}
EOF

log_info "启用站点配置..."
ln -sf $NGINX_CONF_DIR/manga-rank $NGINX_CONF_LINK/manga-rank

log_info "删除默认站点..."
rm -f $NGINX_CONF_LINK/default

log_info "测试 Nginx 配置..."
nginx -t

log_info "重新加载 Nginx..."
systemctl reload nginx

log_info "Nginx 反向代理配置完成!"
log_info "域名: ${DOMAIN}"
log_info "前端代理: http://127.0.0.1:3000"
log_info "后端代理: http://127.0.0.1:3001"
