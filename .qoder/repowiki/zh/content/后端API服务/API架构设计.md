# API架构设计

<cite>
**本文引用的文件**
- [backend/src/index.ts](file://backend/src/index.ts)
- [backend/package.json](file://backend/package.json)
- [backend/src/db/pool.ts](file://backend/src/db/pool.ts)
- [backend/src/db/schema.sql](file://backend/src/db/schema.sql)
- [backend/src/routes/rankings.ts](file://backend/src/routes/rankings.ts)
- [backend/src/routes/works.ts](file://backend/src/routes/works.ts)
- [backend/src/routes/tags.ts](file://backend/src/routes/tags.ts)
- [backend/src/routes/trends.ts](file://backend/src/routes/trends.ts)
- [deploy/serverless.yml](file://deploy/serverless.yml)
- [docker-compose.yml](file://docker-compose.yml)
- [backend/tsconfig.json](file://backend/tsconfig.json)
- [scripts/setup.ps1](file://scripts/setup.ps1)
</cite>

## 目录
1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 引言
本文件为“漫剧排行榜”项目的API架构设计文档，聚焦后端Express应用的整体架构、中间件与错误处理、Serverless部署（腾讯云SCF与API网关）、路由组织与模块化设计、健康检查端点、本地与生产环境配置差异，以及安全与性能优化策略。文档旨在帮助开发者快速理解系统设计与实现，并为后续扩展与维护提供参考。

## 项目结构
后端采用TypeScript + Express，通过serverless-http适配腾讯云SCF运行时，配合API网关接收请求。数据库通过mysql2连接池访问TDSQL-C（兼容MySQL 8.0）。部署配置位于deploy目录，使用Serverless Framework多组件定义爬虫与API两个SCF实例。

```mermaid
graph TB
subgraph "后端服务"
A["Express 应用<br/>backend/src/index.ts"]
B["路由模块<br/>rankings/works/tags/trends"]
C["数据库连接池<br/>backend/src/db/pool.ts"]
D["数据库Schema<br/>backend/src/db/schema.sql"]
end
subgraph "部署层"
E["Serverless 配置<br/>deploy/serverless.yml"]
F["SCF API 实例<br/>API网关 ANY /api/{proxy+}"]
G["SCF 爬虫实例<br/>定时触发"]
end
subgraph "本地开发"
H["Docker Compose<br/>docker-compose.yml"]
I["MySQL 服务"]
end
A --> B
A --> C
C --> D
E --> F
E --> G
H --> I
```

图表来源
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/db/pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)
- [deploy/serverless.yml:1-56](file://deploy/serverless.yml#L1-L56)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)

章节来源
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [deploy/serverless.yml:1-56](file://deploy/serverless.yml#L1-L56)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)

## 核心组件
- 应用入口与中间件
  - 使用CORS中间件允许跨域请求。
  - 使用JSON解析中间件处理请求体。
  - 定义统一错误处理中间件，捕获所有未处理异常并返回标准错误响应。
  - 提供健康检查端点，返回运行状态与时间戳。
  - 支持本地直接启动HTTP服务与SCF运行时两种模式。
- 路由模块
  - /api/rankings：分页查询榜单，支持分类与日期参数。
  - /api/works/:id：查询作品详情、标签与近30日趋势。
  - /api/tags：按使用频次返回热门标签。
  - /api/trends：聚合飙升榜、在榜最久与7日播放走势。
- 数据库连接池
  - 通过环境变量配置连接参数，启用连接保活，限制并发连接数，适配SCF复用场景。
- 部署配置
  - API SCF：Nodejs18.15，超时10秒，内存256MB，API网关ANY路由到/api/{proxy+}。
  - 爬虫SCF：Python3.9，定时每天02:00触发，内存256MB，超时300秒。
- 本地开发
  - Docker Compose启动MySQL 8.0，初始化数据库与表结构。
  - TypeScript编译输出至dist目录，本地开发脚本使用ts-node-dev热更新。

章节来源
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/routes/rankings.ts:1-56](file://backend/src/routes/rankings.ts#L1-L56)
- [backend/src/routes/works.ts:1-38](file://backend/src/routes/works.ts#L1-L38)
- [backend/src/routes/tags.ts:1-27](file://backend/src/routes/tags.ts#L1-L27)
- [backend/src/routes/trends.ts:1-48](file://backend/src/routes/trends.ts#L1-L48)
- [backend/src/db/pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)
- [deploy/serverless.yml:1-56](file://deploy/serverless.yml#L1-L56)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)
- [backend/tsconfig.json:1-17](file://backend/tsconfig.json#L1-L17)

## 架构总览
系统采用三层架构：接入层（API网关+SCF）、业务层（Express应用）、数据层（MySQL）。Express应用通过serverless-http适配SCF运行时，同时支持本地开发直接启动HTTP服务。数据库通过连接池管理，配合索引与查询优化满足榜单与趋势分析需求。

```mermaid
graph TB
Client["客户端/前端"] --> GW["API网关"]
GW --> SCF_API["SCF API 实例<br/>Nodejs18.15"]
SCF_API --> Express["Express 应用<br/>serverless-http 适配"]
Express --> R1["/api/rankings"]
Express --> R2["/api/works/:id"]
Express --> R3["/api/tags"]
Express --> R4["/api/trends"]
Express --> Pool["MySQL 连接池"]
Pool --> DB["MySQL 8.0"]
subgraph "本地开发"
DC["Docker Compose"]
DC --> DB
end
```

图表来源
- [deploy/serverless.yml:30-56](file://deploy/serverless.yml#L30-L56)
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/db/pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)

## 详细组件分析

### Express 应用与中间件
- CORS与JSON解析：全局启用CORS与JSON解析，确保跨域与请求体处理。
- 路由挂载：将各模块路由按前缀挂载，保持API路径清晰。
- 统一错误处理：捕获所有未处理异常，记录错误日志并返回标准化错误响应。
- 健康检查：提供GET /api/health端点，返回运行状态与时间戳。
- 本地与SCF双模式：本地直接启动HTTP服务；导出handler用于SCF运行时。

```mermaid
flowchart TD
Start(["请求进入"]) --> CORS["CORS 中间件"]
CORS --> JSON["JSON 解析中间件"]
JSON --> Routes{"匹配路由?"}
Routes --> |是| RouteHandler["路由处理器"]
Routes --> |否| NextErr["404 未找到"]
RouteHandler --> TryBlock{"执行成功?"}
TryBlock --> |是| SendOK["发送成功响应"]
TryBlock --> |否| CatchErr["进入统一错误处理"]
CatchErr --> LogErr["记录错误日志"]
LogErr --> SendErr["返回500错误响应"]
SendOK --> End(["结束"])
SendErr --> End
NextErr --> End
```

图表来源
- [backend/src/index.ts:11-26](file://backend/src/index.ts#L11-L26)

章节来源
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)

### 路由组织与模块化设计
- 分层模块化：按功能拆分为rankings、works、tags、trends四个路由模块，职责单一，便于维护与扩展。
- 参数校验与默认值：在路由层对查询参数进行类型转换、范围限制与默认值处理，降低下游SQL复杂度。
- 错误传播：路由内异常通过next(err)交由统一错误处理中间件，保证错误处理一致性。

```mermaid
graph LR
App["Express 应用"] --> R1["/api/rankings<br/>rankings.ts"]
App --> R2["/api/works/:id<br/>works.ts"]
App --> R3["/api/tags<br/>tags.ts"]
App --> R4["/api/trends<br/>trends.ts"]
R1 --> DB["数据库连接池"]
R2 --> DB
R3 --> DB
R4 --> DB
```

图表来源
- [backend/src/index.ts:6-20](file://backend/src/index.ts#L6-L20)
- [backend/src/routes/rankings.ts:1-56](file://backend/src/routes/rankings.ts#L1-L56)
- [backend/src/routes/works.ts:1-38](file://backend/src/routes/works.ts#L1-L38)
- [backend/src/routes/tags.ts:1-27](file://backend/src/routes/tags.ts#L1-L27)
- [backend/src/routes/trends.ts:1-48](file://backend/src/routes/trends.ts#L1-L48)

章节来源
- [backend/src/index.ts:6-20](file://backend/src/index.ts#L6-L20)
- [backend/src/routes/rankings.ts:1-56](file://backend/src/routes/rankings.ts#L1-L56)
- [backend/src/routes/works.ts:1-38](file://backend/src/routes/works.ts#L1-L38)
- [backend/src/routes/tags.ts:1-27](file://backend/src/routes/tags.ts#L1-L27)
- [backend/src/routes/trends.ts:1-48](file://backend/src/routes/trends.ts#L1-L48)

### 数据库连接池与Schema
- 连接池配置：通过环境变量读取主机、端口、用户、密码、数据库名等参数；启用连接保活，限制最大连接数，避免SCF复用导致的连接泄漏。
- Schema设计：包含作品表、标签表、作品-标签关联表、每日快照表、榜单历史表与爬取日志表，覆盖榜单、趋势与标签统计需求；为高频查询建立索引以提升性能。

```mermaid
erDiagram
WORKS {
int id PK
varchar source_id
varchar source_platform
varchar title
text cover_url
enum category
int episode_count
varchar update_status
date first_on_list
date last_on_list
int consecutive_days
int total_days
int current_rank
decimal current_score
timestamp created_at
timestamp updated_at
}
TAGS {
int id PK
varchar name UK
}
WORK_TAGS {
int work_id PK
int tag_id PK
}
DAILY_SNAPSHOTS {
bigint id PK
int work_id FK
date snapshot_date
int rank_position
decimal score
bigint play_count
bigint like_count
bigint play_delta
bigint like_delta
}
RANK_HISTORY {
bigint id PK
date rank_date
enum category
int rank_position
int work_id FK
decimal score
}
WORKS ||--o{ WORK_TAGS : "拥有"
TAGS ||--o{ WORK_TAGS : "被使用"
WORKS ||--o{ DAILY_SNAPSHOTS : "产生"
WORKS ||--o{ RANK_HISTORY : "出现在"
```

图表来源
- [backend/src/db/schema.sql:14-106](file://backend/src/db/schema.sql#L14-L106)
- [backend/src/db/pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)

章节来源
- [backend/src/db/pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

### Serverless 部署架构（腾讯云SCF + API网关）
- API SCF：Nodejs18.15运行时，内存256MB，超时10秒；API网关ANY方法映射到/api/{proxy+}，实现路径透传。
- 爬虫SCF：Python3.9运行时，内存256MB，超时300秒；定时表达式每天02:00触发，采集数据并写入数据库。
- 环境变量：数据库连接参数与爬虫基础地址通过环境变量注入，保证配置与密钥的安全隔离。

```mermaid
sequenceDiagram
participant U as "客户端"
participant GW as "API网关"
participant SCFAPI as "SCF API 实例"
participant EXP as "Express 应用"
participant DB as "MySQL"
U->>GW : "HTTP 请求 /api/..."
GW->>SCFAPI : "转发请求"
SCFAPI->>EXP : "serverless-http 适配"
EXP->>EXP : "中间件链：CORS/JSON/路由"
EXP->>DB : "查询/写入"
DB-->>EXP : "结果集"
EXP-->>U : "JSON 响应"
```

图表来源
- [deploy/serverless.yml:30-56](file://deploy/serverless.yml#L30-L56)
- [backend/src/index.ts:34-36](file://backend/src/index.ts#L34-L36)

章节来源
- [deploy/serverless.yml:1-56](file://deploy/serverless.yml#L1-L56)
- [backend/src/index.ts:34-36](file://backend/src/index.ts#L34-L36)

### 健康检查端点设计与实现
- 设计目标：提供轻量级可用性探测，便于监控与弹性伸缩。
- 实现方式：GET /api/health返回包含运行状态与时间戳的对象，便于前端或监控系统判断服务健康状况。
- 部署建议：在API网关侧配置路由映射，结合云监控与告警策略。

章节来源
- [backend/src/index.ts:15-15](file://backend/src/index.ts#L15-L15)

### 本地开发与生产环境配置差异
- 本地开发
  - 使用Docker Compose启动MySQL 8.0，自动初始化数据库与表结构。
  - 通过TypeScript编译输出dist目录，本地开发脚本使用ts-node-dev热更新。
  - 通过.env文件注入数据库连接参数，便于本地调试。
- 生产环境
  - 通过Serverless Framework部署至腾讯云SCF，API网关负责流量接入。
  - 环境变量在serverless.yml中集中配置，避免硬编码。
  - 数据库连接参数通过环境变量注入，与本地一致，便于切换。

章节来源
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)
- [backend/tsconfig.json:1-17](file://backend/tsconfig.json#L1-L17)
- [scripts/setup.ps1:18-24](file://scripts/setup.ps1#L18-L24)
- [deploy/serverless.yml:21-28](file://deploy/serverless.yml#L21-L28)
- [deploy/serverless.yml:49-56](file://deploy/serverless.yml#L49-L56)

## 依赖关系分析
- 应用依赖
  - express：Web框架与路由。
  - cors：跨域支持。
  - serverless-http：适配SCF运行时。
  - mysql2：异步MySQL驱动与连接池。
  - dotenv：加载环境变量。
- 开发依赖
  - @types/*：类型声明。
  - ts-node-dev：本地开发热更新。
  - typescript：编译工具链。
- 部署依赖
  - Serverless Framework：定义多组件SCF与API网关。

```mermaid
graph TB
P["package.json 依赖"] --> E["express"]
P --> C["cors"]
P --> S["serverless-http"]
P --> M["mysql2"]
P --> D["dotenv"]
Dev["@types/* + ts-node-dev + typescript"] --> Build["编译与开发"]
Deploy["Serverless Framework"] --> SCF["SCF API/爬虫"]
SCF --> GW["API网关"]
```

图表来源
- [backend/package.json:11-24](file://backend/package.json#L11-L24)

章节来源
- [backend/package.json:1-26](file://backend/package.json#L1-L26)

## 性能考量
- 连接池优化
  - 限制最大连接数，避免高并发下的资源耗尽。
  - 启用连接保活，减少SCF冷启动与复用场景下的连接失效问题。
- 查询优化
  - 为高频查询字段建立索引（如works的category、rank、score，daily_snapshots的date与组合索引）。
  - 控制分页参数上限，避免大偏移量导致的慢查询。
- 缓存策略（建议）
  - 对热点榜单与标签列表增加缓存层，降低数据库压力。
- 超时与重试
  - API SCF超时10秒，爬虫超时300秒，结合数据库连接超时与查询超时，避免长时间占用资源。
- 并发与限流（建议）
  - 在API网关侧配置QPS限制与熔断策略，保护后端数据库。

## 故障排查指南
- 健康检查
  - 访问GET /api/health确认服务可用性与时间戳。
- 统一错误处理
  - 所有未捕获异常会进入统一错误处理中间件，返回500与错误信息；查看日志定位具体异常。
- 数据库连接
  - 检查环境变量是否正确注入；确认连接池配置与数据库可达性。
- 路由参数
  - 确认查询参数类型与范围，避免无效输入导致的SQL异常。
- 部署问题
  - 检查SCF运行时版本、内存与超时配置；确认API网关路由映射与事件源配置。

章节来源
- [backend/src/index.ts:15-26](file://backend/src/index.ts#L15-L26)
- [backend/src/db/pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)
- [backend/src/routes/rankings.ts:12-19](file://backend/src/routes/rankings.ts#L12-L19)
- [backend/src/routes/works.ts:11-12](file://backend/src/routes/works.ts#L11-L12)
- [deploy/serverless.yml:30-56](file://deploy/serverless.yml#L30-L56)

## 结论
本项目采用Express + serverless-http的轻量架构，结合模块化路由与连接池设计，满足榜单查询、作品详情、标签统计与趋势聚合等核心需求。通过Serverless部署实现弹性扩缩与低运维成本，配合Docker Compose与环境变量实现本地与生产的平滑切换。建议在现有基础上引入缓存与API网关限流策略，进一步提升性能与稳定性。

## 附录
- 一键安装脚本：提供环境检查、依赖安装与启动指引，便于团队协作与新成员快速上手。
- TypeScript配置：严格类型检查与CommonJS输出，确保构建质量与运行时兼容性。

章节来源
- [scripts/setup.ps1:1-50](file://scripts/setup.ps1#L1-L50)
- [backend/tsconfig.json:1-17](file://backend/tsconfig.json#L1-L17)