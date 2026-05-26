# ============================================
# 漫剧排行榜 - 上传项目到服务器
# 服务器IP: 110.42.251.248
# ============================================

# 在 Windows PowerShell 中执行以下命令

# ============================================
# 方式一: 使用 SCP 上传整个项目（推荐）
# ============================================

# 1. 先压缩项目（排除 node_modules 和其他大文件夹）
cd e:\漫剧排行榜

# 创建临时上传目录
mkdir deploy_upload -ErrorAction SilentlyContinue

# 复制需要的文件
Copy-Item -Path "backend" -Destination "deploy_upload\backend" -Recurse -Force
Copy-Item -Path "frontend" -Destination "deploy_upload\frontend" -Recurse -Force
Copy-Item -Path "crawler" -Destination "deploy_upload\crawler" -Recurse -Force
Copy-Item -Path "data" -Destination "deploy_upload\data" -Recurse -Force
Copy-Item -Path "deploy" -Destination "deploy_upload\deploy" -Recurse -Force
Copy-Item -Path ".env" -Destination "deploy_upload\.env" -Force
Copy-Item -Path ".env.example" -Destination "deploy_upload\.env.example" -Force

# 2. 上传到服务器
scp -r deploy_upload/* root@110.42.251.248:/opt/manga-rank/

# ============================================
# 方式二: 使用 Git（如果你有 Git 仓库）
# ============================================

# 在服务器上执行:
# ssh root@110.42.251.248
# cd /opt
# git clone <你的仓库地址> manga-rank
# exit

# 然后只上传配置文件:
# scp deploy\.env.production root@110.42.251.248:/opt/manga-rank/deploy/

# ============================================
# 上传完成后的操作
# ============================================

# 1. SSH 连接到服务器
ssh root@110.42.251.248

# 2. 验证文件是否上传成功
cd /opt/manga-rank
ls -la
ls -la deploy/
ls -la deploy/scripts/

# 3. 检查配置文件
cat deploy/.env.production

# 4. 给脚本添加执行权限
chmod +x deploy/scripts/*.sh

# 5. 开始部署（确认文件都正确后执行）
# sudo bash deploy/scripts/deploy.sh

# ============================================
# 快速上传命令（一行搞定）
# ============================================
# 如果你想一次性上传所有文件:
# scp -r e:\漫剧排行榜\* root@110.42.251.248:/opt/manga-rank/

# ============================================
# 注意事项
# ============================================
# 1. 首次连接会询问是否信任主机,输入 yes
# 2. 输入服务器密码
# 3. 如果上传失败,检查:
#    - 服务器是否开机
#    - 安全组是否开放22端口
#    - 网络连接是否正常
