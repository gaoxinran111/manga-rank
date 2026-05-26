# 漫剧排行榜 - Ubuntu 22.04 部署脚本

## 快速开始

### 1. 准备工作

```bash
# 在本地电脑上修改配置
cp deploy/.env.example deploy/.env.production
# 编辑 deploy/.env.production,填入你的实际配置
```

### 2. 上传到服务器

```bash
# 方式1: 使用 git
ssh your_server
git clone <your_repo_url>
cd manga-rank

# 方式2: 使用 scp
scp -r deploy/.env.production your_server:/tmp/
scp -r . your_server:/opt/manga-rank/
```

### 3. 执行部署

```bash
ssh your_server
cd /opt/manga-rank
sudo bash deploy/scripts/deploy.sh
```

## 目录结构

```
deploy/
├── .env.example              # 环境变量模板
├── .env.production           # 生产环境配置(需自行创建)
├── scripts/                  # 部署脚本
│   ├── deploy.sh            # 主部署脚本
│   ├── 01-install-dependencies.sh    # 安装系统依赖
│   ├── 02-setup-mysql.sh             # 配置数据库
│   ├── 03-setup-backend.sh           # 配置后端
│   ├── 04-setup-crawler.sh           # 配置爬虫
│   ├── 05-setup-frontend.sh          # 配置前端
│   ├── 06-setup-nginx.sh             # 配置Nginx
│   └── 07-start-services.sh          # 启动服务
└── systemd/                  # systemd 服务配置
    ├── manga-rank-crawler.service
    └── manga-rank-crawler.timer
```

## 运维命令

### 查看服务状态

```bash
# 查看 Node.js 服务
pm2 status
pm2 logs manga-rank-backend
pm2 logs manga-rank-frontend

# 查看爬虫服务
sudo systemctl status manga-rank-crawler.timer
sudo journalctl -u manga-rank-crawler -f

# 查看 Nginx
sudo systemctl status nginx
sudo nginx -t
```

### 重启服务

```bash
# 重启后端
pm2 restart manga-rank-backend

# 重启前端
pm2 restart manga-rank-frontend

# 重启爬虫定时器
sudo systemctl restart manga-rank-crawler.timer

# 重启 Nginx
sudo systemctl reload nginx
```

### 更新代码

```bash
cd /opt/manga-rank
git pull
sudo bash deploy/scripts/update.sh
```

### 查看日志

```bash
# 后端日志
tail -f /var/log/manga-rank/backend.log
pm2 logs manga-rank-backend

# 前端日志
tail -f /var/log/manga-rank/frontend.log
pm2 logs manga-rank-frontend

# 爬虫日志
tail -f /var/log/manga-rank/crawler/crawler.log
sudo journalctl -u manga-rank-crawler -f

# Nginx 日志
tail -f /var/log/nginx/manga-rank-access.log
tail -f /var/log/nginx/manga-rank-error.log
```

### 数据库备份

```bash
# 备份数据库
mysqldump -u manga_rank_user -p manga_rank > backup_$(date +%Y%m%d_%H%M%S).sql

# 恢复数据库
mysql -u manga_rank_user -p manga_rank < backup_20240101_120000.sql
```

## 常见问题

### 1. 端口被占用

```bash
# 查看端口占用
sudo lsof -i :3000
sudo lsof -i :3001
sudo lsof -i :3306
sudo lsof -i :80

# 修改端口(编辑对应的配置文件)
```

### 2. 数据库连接失败

```bash
# 测试数据库连接
mysql -u manga_rank_user -p manga_rank

# 查看 MySQL 状态
sudo systemctl status mysql
```

### 3. Nginx 502 错误

```bash
# 检查后端服务是否运行
pm2 status

# 检查 Nginx 配置
sudo nginx -t

# 查看错误日志
tail -f /var/log/nginx/manga-rank-error.log
```

### 4. PM2 服务未开机自启

```bash
# 重新配置开机自启
pm2 startup
pm2 save
```

## 安全建议

1. **定期更新系统**: `sudo apt-get update && sudo apt-get upgrade`
2. **配置防火墙**: 
   ```bash
   sudo ufw allow 22    # SSH
   sudo ufw allow 80    # HTTP
   sudo ufw allow 443   # HTTPS
   sudo ufw enable
   ```
3. **配置 SSL**: 使用 Let's Encrypt 免费证书
   ```bash
   sudo apt-get install certbot python3-certbot-nginx
   sudo certbot --nginx -d your-domain.com
   ```
4. **定期备份数据库**
5. **修改默认密码**

## 性能优化

1. **增加 PM2 实例**(如果服务器配置较高):
   ```bash
   pm2 start npm --name "manga-rank-backend" -i max -- start
   ```

2. **配置 Nginx 缓存**

3. **使用 Redis 缓存热点数据**

4. **数据库优化**:
   - 添加合适的索引
   - 定期分析慢查询日志
