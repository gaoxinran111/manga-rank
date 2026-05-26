# 漫剧排行榜 - 部署第一步操作清单

## ✅ 第一步：准备配置文件和服务器

### 已完成 ✓
- [x] 创建 deploy/.env.production 配置文件
- [x] 生成部署脚本

---

### 📝 你需要做的事情：

#### 1. 修改配置文件（重要！）

打开文件：`deploy/.env.production`

**必须修改的项目：**

```bash
# 1. 数据库密码（改成你自己的强密码）
DB_ROOT_PASSWORD=你的Root密码_至少12位
DB_PASS=你的数据库密码_至少12位

# 2. 如果有抖音/红果API密钥，填入
DOUYIN_API_KEY=你的抖音API密钥
HONGGUO_API_KEY=你的红果API密钥

# 3. 如果有腾讯云COS，填入（可选）
COS_BUCKET=你的COS桶名称
COS_SECRET_ID=你的COS密钥ID
COS_SECRET_KEY=你的COS密钥
```

**可以先不改的项目：**
- DOMAIN - 部署后再改
- NEXT_PUBLIC_API_URL - 部署后再改

---

#### 2. 购买腾讯云服务器

**推荐配置：**
- **机型**: 标准型 S5 或 S6
- **CPU**: 2核
- **内存**: 4GB 或 8GB（推荐8GB）
- **系统盘**: 50GB SSD
- **数据盘**: 100GB SSD（可选）
- **带宽**: 5Mbps
- **操作系统**: **Ubuntu 22.04 LTS** ⭐
- **地域**: 离你用户最近的（如广州、上海）

**购买链接：**
https://cloud.tencent.com/act/cps/redirect

**安全组配置（购买时或购买后）：**
- ✅ 允许 22 端口（SSH）
- ✅ 允许 80 端口（HTTP）
- ✅ 允许 443 端口（HTTPS）

---

#### 3. 服务器初始化

购买完成后，你会得到：
- **公网IP**: 如 `124.222.123.45`
- **用户名**: root
- **密码**: 你设置的密码

**在本地电脑上测试连接：**

```powershell
# Windows PowerShell
ssh root@你的服务器IP
# 输入密码
```

**如果连接成功，执行服务器初始化：**

```bash
# 1. 更新系统
apt update && apt upgrade -y

# 2. 安装 Git
apt install -y git

# 3. 检查系统版本
cat /etc/os-release
# 应该显示 Ubuntu 22.04
```

---

#### 4. 上传项目到服务器

**方式一：使用 Git（推荐）**

```bash
# 在服务器上执行
cd /opt
git clone <你的Git仓库地址> manga-rank
cd manga-rank

# 上传配置文件
# 在本地电脑执行（PowerShell）
scp deploy/.env.production root@你的服务器IP:/opt/manga-rank/deploy/
```

**方式二：直接上传整个项目**

```powershell
# 在本地电脑执行（Windows PowerShell）
# 先压缩项目
cd e:\漫剧排行榜
Compress-Archive -Path * -DestinationPath manga-rank.zip -Force

# 上传到服务器
scp manga-rank.zip root@你的服务器IP:/tmp/

# 然后在服务器上解压
ssh root@你的服务器IP
mkdir -p /opt/manga-rank
cd /opt/manga-rank
unzip /tmp/manga-rank.zip
```

---

#### 5. 验证文件是否上传成功

```bash
# 在服务器上执行
cd /opt/manga-rank

# 检查目录结构
ls -la
ls -la deploy/
ls -la deploy/scripts/

# 检查配置文件
cat deploy/.env.production

# 确保脚本有执行权限
chmod +x deploy/scripts/*.sh
```

---

### 🎯 第一步完成检查清单

- [ ] 已修改 `deploy/.env.production` 中的密码
- [ ] 已购买腾讯云服务器（Ubuntu 22.04）
- [ ] 已配置安全组（开放 22、80、443 端口）
- [ ] 可以通过 SSH 连接到服务器
- [ ] 项目文件已上传到 `/opt/manga-rank`
- [ ] 配置文件已上传到 `/opt/manga-rank/deploy/.env.production`
- [ ] 部署脚本有执行权限

---

### ❓ 遇到问题？

**问题1: SSH 连接被拒绝**
```bash
# 检查服务器是否开机
# 检查安全组是否开放22端口
# Windows 可以试试: ssh -v root@IP （查看详细信息）
```

**问题2: 找不到某个文件**
```bash
# 检查当前目录
pwd

# 查看文件列表
ls -la

# 查找文件
find /opt/manga-rank -name ".env.production"
```

**问题3: 权限不足**
```bash
# 确保使用 root 用户
whoami

# 给脚本添加执行权限
chmod +x deploy/scripts/*.sh
```

---

### 📞 完成后告诉我

完成以上所有步骤后，告诉我：
**"第一步完成"** 或 **"可以开始第二步了"**

我会帮你执行第二步：运行一键部署脚本！🚀
