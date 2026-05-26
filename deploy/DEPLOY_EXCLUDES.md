# 部署文件排除配置说明

## 📋 概述

为了避免将不必要的大文件（如 `node_modules`、`.cover-cache`、`.next` 等）上传到服务器，项目已经配置了多层排除机制。

## 🗂️ 已排除的大文件

| 文件/目录 | 大小估算 | 排除原因 |
|----------|---------|---------|
| `node_modules/` | 100-300 MB | 依赖包，应在服务器端重新安装 |
| `.cover-cache/` | 500 MB - 1 GB+ | 封面图片缓存，运行时生成 |
| `.next/` | 100-200 MB | Next.js 构建缓存 |
| `out/` | 50-100 MB | Next.js 导出目录 |
| `dist/` | 10-50 MB | TypeScript 编译输出 |
| `__pycache__/` | 5-20 MB | Python 字节码缓存 |
| `*.log` | 10-100 MB | 日志文件 |
| `.vscode/`, `.idea/` | 1-10 MB | IDE 配置 |

**预计节省空间：1-2 GB**

## 🔧 排除配置位置

### 1. Git 版本控制
**文件：** `.gitignore`
```gitignore
# 已添加
.cover-cache/
node_modules/
.next/
*.log
__pycache__/
```

### 2. 服务器部署脚本
**文件：** `deploy/scripts/deploy.sh`
- 使用 `rsync` 智能复制，自动排除大文件
- 如果 rsync 不可用，会回退到 `cp` 并手动清理

### 3. Windows 上传脚本
**文件：** `prepare-upload.ps1`
- 智能复制，只包含必要文件
- 自动计算节省的空间

### 4. 云部署配置
**文件：** 
- `deploy/serverless.yml` - 腾讯云 SCF 部署
- `deploy/cos-deploy.yml` - 腾讯云 COS 部署

## 📦 使用方法

### 方式一：使用智能上传脚本（推荐）

```powershell
# 在项目根目录执行
.\prepare-upload.ps1

# 上传到服务器
scp -r deploy_upload/* root@110.42.251.248:/opt/manga-rank/
```

### 方式二：使用 rsync（Linux/Mac）

```bash
rsync -av --progress \
  --exclude='node_modules' \
  --exclude='.cover-cache' \
  --exclude='.next' \
  --exclude='*.log' \
  --exclude='__pycache__' \
  ./ root@110.42.251.248:/opt/manga-rank/
```

### 方式三：手动复制（Windows PowerShell）

参考 `deploy/UPLOAD_COMMANDS.md` 中的详细说明。

## ⚠️ 注意事项

1. **首次部署**：服务器端需要重新安装依赖
   ```bash
   # 后端
   cd /opt/manga-rank/backend
   npm install
   
   # 前端
   cd /opt/manga-rank/frontend
   npm install && npm run build
   
   # 爬虫
   cd /opt/manga-rank/crawler
   pip install -r requirements.txt
   ```

2. **缓存文件**：`.cover-cache` 会在运行时自动生成，不需要上传

3. **环境变量**：确保 `.env` 文件已正确配置

4. **权限设置**：
   ```bash
   chmod +x /opt/manga-rank/deploy/scripts/*.sh
   ```

## 🔍 验证

上传后检查服务器上的文件大小：

```bash
ssh root@110.42.251.248
cd /opt/manga-rank

# 检查是否存在不应该上传的目录
ls -la backend/ | grep -E "node_modules|cover-cache"
ls -la frontend/ | grep -E "node_modules|.next"

# 查看总大小
du -sh .
du -sh backend/
du -sh frontend/
du -sh crawler/
```

## 📝 修改排除规则

如需修改排除的文件类型，编辑以下文件：

1. `.gitignore` - Git 版本控制
2. `deploy/scripts/deploy.sh` - 服务器部署脚本
3. `prepare-upload.ps1` - Windows 上传脚本
4. `deploy/serverless.yml` - 云函数部署
5. `deploy/cos-deploy.yml` - 对象存储部署

## 🚀 性能优化建议

1. **使用 .cover-cache 持久化存储**：考虑将封面缓存移至 OSS/COS
2. **日志轮转**：配置 logrotate 防止日志文件过大
3. **定期清理**：设置 cron 任务定期清理临时文件
