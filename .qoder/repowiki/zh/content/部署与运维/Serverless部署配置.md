# Serverless部署配置

<cite>
**本文档引用的文件**
- [serverless.yml](file://deploy/serverless.yml)
- [cos-deploy.yml](file://deploy/cos-deploy.yml)
- [package.json](file://backend/package.json)
- [main.py](file://crawler/main.py)
- [index.ts](file://backend/src/index.ts)
- [pool.ts](file://backend/src/db/pool.ts)
- [rankings.ts](file://backend/src/routes/rankings.ts)
- [db.py](file://crawler/db.py)
- [requirements.txt](file://crawler/requirements.txt)
- [tsconfig.json](file://backend/tsconfig.json)
- [setup.ps1](file://scripts/setup.ps1)
- [next.config.js](file://frontend/next.config.js)
- [package.json](file://frontend/package.json)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构概览](#项目结构概览)
3. [核心组件配置](#核心组件配置)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [环境变量配置最佳实践](#环境变量配置最佳实践)
7. [部署流程详解](#部署流程详解)
8. [构建钩子配置](#构建钩子配置)
9. [性能优化建议](#性能优化建议)
10. [故障排除指南](#故障排除指南)
11. [总结](#总结)

## 简介

本项目是一个基于腾讯云Serverless架构的漫剧排行榜应用，采用多函数架构设计，包含爬虫SCF函数和API SCF函数，通过API网关进行统一访问。系统支持定时任务（每日2点执行）和实时API请求两种运行模式，实现了数据采集、存储和展示的完整闭环。

## 项目结构概览

该项目采用前后端分离的多模块架构，主要包含以下核心组件：

```mermaid
graph TB
subgraph "部署配置层"
A[deploy/serverless.yml]
B[deploy/cos-deploy.yml]
end
subgraph "后端服务层"
C[backend/src/index.ts]
D[backend/src/db/]
E[backend/src/routes/]
end
subgraph "爬虫服务层"
F[crawler/main.py]
G[crawler/db.py]
H[crawler/scrapers/]
end
subgraph "前端展示层"
I[frontend/next.config.js]
J[frontend/package.json]
end
subgraph "基础设施"
K[(MySQL数据库)]
L[Tencent Cloud SCF)]
M[Tencent Cloud API Gateway]
end
A --> L
B --> I
C --> L
F --> L
L --> M
C --> K
F --> K
```

**图表来源**
- [serverless.yml:1-56](file://deploy/serverless.yml#L1-L56)
- [cos-deploy.yml:1-20](file://deploy/cos-deploy.yml#L1-L20)

**章节来源**
- [serverless.yml:1-56](file://deploy/serverless.yml#L1-L56)
- [cos-deploy.yml:1-20](file://deploy/cos-deploy.yml#L1-L20)

## 核心组件配置

### Multi-SCF组件架构

系统采用腾讯云multi-scf组件，实现多个SCF函数的统一管理和部署。该组件提供了以下核心功能：

- **函数分组管理**：将爬虫函数和API函数分别配置在不同分组中
- **统一区域配置**：所有函数部署在ap-guangzhou区域
- **环境变量共享**：通过${env:*}占位符实现环境变量注入
- **事件驱动配置**：支持定时触发器和API网关事件

### 爬虫SCF函数配置

爬虫函数专门负责数据采集和处理，具有以下特点：

- **运行时环境**：Python3.9，适合爬虫脚本运行
- **内存配置**：256MB，满足爬虫任务需求
- **超时设置**：300秒，确保爬取任务完成
- **定时触发**：每日02:00执行，使用cron表达式"0 0 2 * * * *"

### API SCF函数配置

API函数提供RESTful接口服务，支持多种HTTP方法：

- **运行时环境**：Nodejs18.15，支持现代JavaScript特性
- **内存配置**：256MB，满足API响应需求
- **超时设置**：10秒，保证快速响应
- **路由配置**：/api/{proxy+} ANY方法，支持所有HTTP方法

**章节来源**
- [serverless.yml:8-29](file://deploy/serverless.yml#L8-L29)
- [serverless.yml:30-56](file://deploy/serverless.yml#L30-L56)

## 架构概览

系统采用Serverless微服务架构，实现了高可用性和弹性扩展：

```mermaid
sequenceDiagram
participant Timer as "定时触发器"
participant Crawler as "爬虫SCF函数"
participant DB as "MySQL数据库"
participant API as "API SCF函数"
participant Client as "客户端"
participant Gateway as "API网关"
Timer->>Crawler : "0 0 2 * * * *" 触发
Crawler->>DB : "INSERT/UPDATE 排行榜数据"
DB-->>Crawler : "数据操作确认"
Crawler-->>Timer : "执行结果"
Client->>Gateway : "HTTP请求 /api/{proxy+}"
Gateway->>API : "转发请求"
API->>DB : "查询排行榜数据"
DB-->>API : "返回查询结果"
API-->>Gateway : "JSON响应"
Gateway-->>Client : "HTTP响应"
```

**图表来源**
- [serverless.yml:15-20](file://deploy/serverless.yml#L15-L20)
- [serverless.yml:43-48](file://deploy/serverless.yml#L43-L48)

## 详细组件分析

### 爬虫SCF函数实现

爬虫函数采用模块化设计，包含完整的数据采集、处理和存储流程：

```mermaid
flowchart TD
Start([定时触发]) --> Init["初始化爬虫实例"]
Init --> Scrape["抓取排行榜数据"]
Scrape --> Upsert["更新作品信息"]
Upsert --> Recalc["重新计算排名"]
Recalc --> Log["记录执行日志"]
Log --> End([执行完成])
Error["异常处理"] --> Log
Log --> End
```

**图表来源**
- [main.py:18-44](file://crawler/main.py#L18-L44)
- [main.py:62-64](file://crawler/main.py#L62-L64)

#### 核心功能模块

1. **数据采集模块**：从指定平台抓取动漫作品排行榜
2. **数据处理模块**：清洗和标准化采集的数据
3. **数据库操作模块**：使用事务确保数据一致性
4. **日志记录模块**：跟踪执行状态和性能指标

**章节来源**
- [main.py:1-69](file://crawler/main.py#L1-L69)

### API SCF函数实现

API函数基于Express框架，提供RESTful接口服务：

```mermaid
classDiagram
class ExpressApp {
+cors middleware
+json middleware
+routes : Rankings, Works, Tags, Trends
+error handling
+health check
}
class RankingsRouter {
+GET /api/rankings
+参数验证
+数据库查询
+结果格式化
}
class DatabasePool {
+host : DB_HOST
+port : DB_PORT
+user : DB_USER
+password : DB_PASS
+database : DB_NAME
+connectionLimit : 5
+keepAlive
}
ExpressApp --> RankingsRouter : "使用"
RankingsRouter --> DatabasePool : "连接"
```

**图表来源**
- [index.ts:11-36](file://backend/src/index.ts#L11-L36)
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)
- [pool.ts:4-24](file://backend/src/db/pool.ts#L4-L24)

#### 路由配置分析

系统提供四个主要API路由：

1. **/api/rankings**：获取排行榜数据，支持分类、分页和日期筛选
2. **/api/works**：获取作品详情信息
3. **/api/tags**：获取标签分类信息
4. **/api/trends**：获取趋势分析数据

**章节来源**
- [index.ts:15-26](file://backend/src/index.ts#L15-L26)
- [rankings.ts:6-53](file://backend/src/routes/rankings.ts#L6-L53)

### 数据库连接池配置

数据库连接池采用连接复用策略，优化Serverless环境下的性能：

```mermaid
flowchart LR
Config["连接池配置"] --> Host[DB_HOST]
Config --> Port[DB_PORT]
Config --> User[DB_USER]
Config --> Pass[DB_PASS]
Config --> DBName[DB_NAME]
Host --> Pool["连接池实例"]
Port --> Pool
User --> Pool
Pass --> Pool
DBName --> Pool
Pool --> KeepAlive["保持连接"]
KeepAlive --> Limit["限制连接数"]
```

**图表来源**
- [pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)

**章节来源**
- [pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)

## 环境变量配置最佳实践

### 数据库连接参数

系统通过环境变量管理数据库连接信息，确保安全性：

| 环境变量 | 描述 | 默认值 | 生产环境建议 |
|---------|------|--------|-------------|
| DB_HOST | 数据库主机地址 | 127.0.0.1 | 使用私有网络地址 |
| DB_PORT | 数据库端口号 | 3306 | 使用非标准端口 |
| DB_USER | 数据库用户名 | root | 使用专用用户 |
| DB_PASS | 数据库密码 | 空字符串 | 使用强密码 |
| DB_NAME | 数据库名称 | manga_rank | 使用独立数据库 |

### 第三方服务配置

爬虫功能依赖外部平台数据源：

| 环境变量 | 描述 | 默认值 | 生产环境建议 |
|---------|------|--------|-------------|
| HONGGUO_BASE_URL | 红果平台基础URL | 未设置 | 使用HTTPS协议 |

### 安全密钥管理

建议使用腾讯云密钥管理服务（KMS）或环境变量加密：

1. **生产环境**：使用密钥管理服务存储敏感信息
2. **开发环境**：使用本地.env文件，但不要提交到版本控制
3. **CI/CD**：使用平台提供的安全变量功能

**章节来源**
- [serverless.yml:21-28](file://deploy/serverless.yml#L21-L28)
- [serverless.yml:49-55](file://deploy/serverless.yml#L49-L55)

## 部署流程详解

### 本地开发环境搭建

```mermaid
flowchart TD
Setup[环境检查] --> CopyEnv[复制.env.example -> .env]
CopyEnv --> InstallBackend[安装后端依赖]
InstallBackend --> InstallFrontend[安装前端依赖]
InstallFrontend --> InstallCrawler[安装爬虫依赖]
InstallCrawler --> DockerUp[启动Docker Compose]
DockerUp --> SeedMock[生成模拟数据]
SeedMock --> DevStart[启动开发服务器]
DevStart --> BackendDev[后端开发服务器]
DevStart --> FrontendDev[前端开发服务器]
```

**图表来源**
- [setup.ps1:8-50](file://scripts/setup.ps1#L8-L50)

### 云端部署步骤

#### 步骤1：准备部署环境

1. 确保已安装Serverless Framework
2. 配置腾讯云CLI认证
3. 设置环境变量

#### 步骤2：部署爬虫函数

```bash
cd deploy
serverless deploy --target crawler
```

#### 步骤3：部署API函数

```bash
cd deploy
serverless deploy --target api
```

#### 步骤4：部署静态网站

```bash
cd deploy
serverless deploy --target website
```

### 本地调试与云端部署区别

| 特性 | 本地调试 | 云端部署 |
|------|----------|----------|
| 运行时 | Node.js/Python本地环境 | Tencent Cloud SCF |
| 调试方式 | 断点调试、日志输出 | SCF日志查看 |
| 网络访问 | localhost | API网关域名 |
| 文件系统 | 本地磁盘 | 只读文件系统 |
| 超时限制 | 开发时可延长 | 300秒（爬虫）/10秒（API） |

**章节来源**
- [setup.ps1:26-50](file://scripts/setup.ps1#L26-L50)

## 构建钩子配置

### npm install钩子

构建钩子用于在部署前自动安装依赖和编译代码：

```mermaid
flowchart LR
HookStart["构建钩子开始"] --> Install["npm install"]
Install --> Build["npm run build"]
Build --> Dist["生成dist目录"]
Dist --> Package["打包package.json"]
Package --> Upload["上传到SCF"]
HookStart --> FrontendBuild["前端构建钩子"]
FrontendBuild --> FrontendDist["生成静态文件"]
FrontendDist --> WebsiteUpload["上传到COS"]
```

**图表来源**
- [serverless.yml:34](file://deploy/serverless.yml#L34)
- [cos-deploy.yml:8](file://deploy/cos-deploy.yml#L8)

### 构建流程详解

#### 后端构建流程

1. **依赖安装**：自动安装TypeScript和Express相关依赖
2. **类型检查**：编译TypeScript到JavaScript
3. **资源打包**：包含必要的运行时文件
4. **优化处理**：移除开发依赖以减小包大小

#### 前端构建流程

1. **静态导出**：使用Next.js的静态导出功能
2. **资源优化**：压缩图片和CSS文件
3. **CDN集成**：自动配置CDN加速
4. **HTTPS强制**：启用HTTPS重定向

**章节来源**
- [serverless.yml:32-38](file://deploy/serverless.yml#L32-L38)
- [cos-deploy.yml:5-9](file://deploy/cos-deploy.yml#L5-L9)

## 性能优化建议

### 连接池优化

针对Serverless环境的特殊性，连接池配置需要考虑以下因素：

1. **连接复用**：启用keepAlive减少连接建立开销
2. **并发控制**：限制最大连接数防止资源耗尽
3. **超时设置**：合理设置超时时间避免长时间占用

### 内存和超时调优

| 组件 | 建议内存 | 建议超时 | 优化策略 |
|------|----------|----------|----------|
| 爬虫函数 | 256MB | 300秒 | 分批处理大量数据 |
| API函数 | 256MB | 10秒 | 缓存热点数据 |
| 数据库 | 512MB | 30秒 | 优化查询语句 |

### 缓存策略

建议实现多层缓存机制：

1. **API缓存**：使用Redis缓存热门查询结果
2. **静态资源缓存**：利用CDN缓存前端静态文件
3. **数据库查询缓存**：缓存频繁访问的排行榜数据

## 故障排除指南

### 常见部署问题及解决方案

#### 1. 环境变量未生效

**问题症状**：
- 数据库连接失败
- 爬虫无法访问目标平台

**解决步骤**：
1. 检查环境变量是否正确设置
2. 验证变量名拼写
3. 确认变量值格式正确

#### 2. 超时错误

**问题症状**：
- 爬虫函数执行超时
- API响应缓慢

**解决步骤**：
1. 检查超时配置是否合理
2. 优化数据库查询性能
3. 实现分页和限流机制

#### 3. 权限不足

**问题症状**：
- 无法访问数据库
- 无法写入日志

**解决步骤**：
1. 检查SCF函数权限配置
2. 验证数据库用户权限
3. 确认网络访问控制

#### 4. 包大小超限

**问题症状**：
- 部署包过大
- 上传失败

**解决步骤**：
1. 移除不必要的依赖
2. 使用构建钩子优化打包
3. 启用代码分割

### 日志分析技巧

#### 爬虫函数日志

```mermaid
flowchart TD
LogStart["日志开始"] --> Status["执行状态"]
Status --> Items["处理条目数量"]
Status --> Duration["执行时长(ms)"]
Status --> Message["错误信息"]
Message --> LogEnd["日志结束"]
Status --> Success["成功"]
Status --> Failed["失败"]
Success --> LogEnd
Failed --> LogEnd
```

#### API函数日志

1. **请求日志**：记录请求路径、方法和参数
2. **响应日志**：记录响应状态码和数据量
3. **错误日志**：捕获并记录异常信息

**章节来源**
- [main.py:46-59](file://crawler/main.py#L46-L59)

## 总结

本项目展示了如何在腾讯云Serverless平台上构建完整的Web应用，包括：

1. **多函数架构设计**：通过multi-scf组件实现爬虫和API函数的统一管理
2. **定时任务配置**：使用cron表达式实现精确的时间调度
3. **API网关集成**：支持灵活的路由配置和HTTP方法
4. **环境变量管理**：遵循安全最佳实践保护敏感信息
5. **自动化部署**：通过构建钩子实现一键部署

该架构具有良好的可扩展性和维护性，为类似的数据采集和展示类应用提供了完整的解决方案。通过合理的性能优化和故障排除策略，可以确保系统的稳定运行和良好用户体验。