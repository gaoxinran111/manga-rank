# 后端API服务

<cite>
**本文档引用的文件**
- [backend/src/index.ts](file://backend/src/index.ts)
- [backend/package.json](file://backend/package.json)
- [backend/src/db/pool.ts](file://backend/src/db/pool.ts)
- [backend/src/db/schema.sql](file://backend/src/db/schema.sql)
- [backend/src/routes/rankings.ts](file://backend/src/routes/rankings.ts)
- [backend/src/routes/works.ts](file://backend/src/routes/works.ts)
- [backend/src/routes/tags.ts](file://backend/src/routes/tags.ts)
- [backend/src/routes/trends.ts](file://backend/src/routes/trends.ts)
- [docker-compose.yml](file://docker-compose.yml)
- [deploy/serverless.yml](file://deploy/serverless.yml)
- [frontend/lib/api.ts](file://frontend/lib/api.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本项目为“漫剧排行榜”提供后端API服务，基于Express框架构建，采用TypeScript开发，支持本地开发与腾讯云SCF无服务器部署。系统通过MySQL数据库存储作品、标签、榜单历史与每日快照等数据，并提供以下核心API能力：
- 榜单查询：按分类与日期查询榜单，支持分页与过滤
- 作品详情：获取作品基础信息、标签与近30日趋势数据
- 趋势分析：飙升榜、在榜最久与7日总播放走势
- 标签管理：按使用频次返回热门标签

系统具备统一CORS跨域支持、JSON请求体解析、健康检查端点以及全局错误处理机制。数据库连接池配置针对SCF实例复用场景进行优化，确保稳定运行。

## 项目结构
后端采用模块化路由组织，核心入口负责中间件注册与路由挂载，数据库连接池集中管理，各业务模块独立实现具体API逻辑。

```mermaid
graph TB
A["Express 应用<br/>backend/src/index.ts"] --> B["CORS 中间件"]
A --> C["JSON 解析中间件"]
A --> D["健康检查 /api/health"]
A --> E["路由：/api/rankings"]
A --> F["路由：/api/works/:id"]
A --> G["路由：/api/tags"]
A --> H["路由：/api/trends"]
E --> I["数据库连接池<br/>backend/src/db/pool.ts"]
F --> I
G --> I
H --> I
I --> J["MySQL 连接池"]
J --> K["Schema 定义<br/>backend/src/db/schema.sql"]
```

图表来源
- [backend/src/index.ts:11-26](file://backend/src/index.ts#L11-L26)
- [backend/src/db/pool.ts:21-24](file://backend/src/db/pool.ts#L21-L24)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

章节来源
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/package.json:1-26](file://backend/package.json#L1-L26)

## 核心组件
- Express应用与中间件
  - CORS跨域：允许任意来源访问，便于前后端分离开发
  - JSON解析：自动解析application/json请求体
  - 健康检查：GET /api/health 返回服务可用性与时间戳
  - 全局错误处理：捕获未处理异常，统一返回500与错误消息
- 路由模块
  - 榜单查询：/api/rankings
  - 作品详情：/api/works/:id
  - 标签管理：/api/tags
  - 趋势分析：/api/trends
- 数据库层
  - 连接池：host/port/user/password/database/charset等通过环境变量配置
  - 连接池参数：最大连接数、队列限制、keep-alive以适配SCF复用场景
  - Schema：定义works、tags、work_tags、daily_snapshots、rank_history、crawl_logs等表

章节来源
- [backend/src/index.ts:11-26](file://backend/src/index.ts#L11-L26)
- [backend/src/db/pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)
- [backend/src/db/schema.sql:16-106](file://backend/src/db/schema.sql#L16-L106)

## 架构总览
系统采用三层架构：接入层（Express）、业务层（路由模块）、数据层（MySQL）。部署形态支持本地开发与Serverless（SCF + API网关），通过serverless-http适配无服务器运行时。

```mermaid
graph TB
subgraph "接入层"
EX["Express 应用<br/>index.ts"]
CORS["CORS 中间件"]
JSON["JSON 解析中间件"]
HEALTH["健康检查 /api/health"]
ERR["全局错误处理"]
end
subgraph "业务层"
R1["路由：/api/rankings"]
R2["路由：/api/works/:id"]
R3["路由：/api/tags"]
R4["路由：/api/trends"]
end
subgraph "数据层"
POOL["连接池 pool.ts"]
DB["MySQL 数据库"]
SCHEMA["Schema 定义"]
end
EX --> CORS --> JSON --> HEALTH --> R1
EX --> R2 --> POOL --> DB
EX --> R3 --> POOL
EX --> R4 --> POOL
POOL --> SCHEMA
ERR -.-> EX
```

图表来源
- [backend/src/index.ts:11-36](file://backend/src/index.ts#L11-L36)
- [backend/src/db/pool.ts:21-24](file://backend/src/db/pool.ts#L21-L24)
- [backend/src/db/schema.sql:16-106](file://backend/src/db/schema.sql#L16-L106)

## 详细组件分析

### Express应用与中间件
- CORS设置：默认允许任意来源，便于开发与跨域访问
- JSON解析：自动解析application/json请求体
- 健康检查：GET /api/health 返回{ ok: true, ts: 时间戳 }
- 全局错误处理：捕获所有未处理异常，输出统一错误响应与500状态码
- 本地开发与Serverless适配：本地直接监听端口；导出handler供serverless-http运行

章节来源
- [backend/src/index.ts:11-36](file://backend/src/index.ts#L11-L36)

### 数据库连接池
- 配置项：host、port、user、password、database、charset、waitForConnections、connectionLimit、queueLimit、enableKeepAlive、keepAliveInitialDelay
- 作用：集中管理数据库连接，减少重复创建开销，适配SCF实例复用场景
- 环境变量：通过process.env读取，支持不同环境配置

章节来源
- [backend/src/db/pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)
- [backend/src/db/pool.ts:21-24](file://backend/src/db/pool.ts#L21-L24)

### 数据模型与索引
- 作品表（works）：主键自增id，唯一索引(source_platform, source_id)，多字段索引用于分类、排名、分数排序
- 标签表（tags）：唯一索引(name)
- 作品-标签关联（work_tags）：复合主键(work_id, tag_id)，外键约束
- 每日快照（daily_snapshots）：唯一索引(work_id, snapshot_date)，索引(snapshot_date, rank_position)
- 榜单历史（rank_history）：唯一索引(rank_date, category, rank_position)，索引(idx_date_cat, idx_work)
- 爬取日志（crawl_logs）：索引(run_date)

章节来源
- [backend/src/db/schema.sql:16-106](file://backend/src/db/schema.sql#L16-L106)

### 榜单查询API（/api/rankings）
- 功能：按分类与日期查询榜单，支持分页与过滤
- 请求参数
  - category：可选，枚举值(all, real, 2d, 3d)，默认all
  - limit：可选，整数，最大200，默认50
  - offset：可选，非负整数，默认0
  - date：可选，YYYY-MM-DD格式，指定查询某日榜单
- 响应字段
  - date：目标查询日期
  - category：查询分类
  - items：榜单条目数组，包含排名、分数、作品基础信息
- 错误处理
  - 无效category：返回400与错误信息
  - 无数据：返回{ date: null, items: [] }
- 性能要点
  - 使用MAX(rank_date)确定最新日期，避免全表扫描
  - 通过LIMIT/OFFSET实现分页，限制最大limit为200

章节来源
- [backend/src/routes/rankings.ts:6-53](file://backend/src/routes/rankings.ts#L6-L53)

### 作品详情API（/api/works/:id）
- 功能：获取作品详情、标签列表与近30日趋势数据
- 路径参数
  - id：整数型作品ID
- 响应字段
  - work：作品对象
  - tags：标签数组
  - trend：近30日趋势数组（按日期倒序）
- 错误处理
  - 非法ID：返回400
  - 未找到：返回404
- 性能要点
  - 单条查询，使用JOIN获取标签与趋势，避免N+1查询

章节来源
- [backend/src/routes/works.ts:6-35](file://backend/src/routes/works.ts#L6-L35)

### 标签管理API（/api/tags）
- 功能：按使用频次返回热门标签
- 请求参数
  - limit：可选，整数，最大200，默认50
- 响应字段
  - items：标签数组，包含id、name与使用计数
- 错误处理
  - 异常：交由全局错误处理器处理
- 性能要点
  - 使用LEFT JOIN与GROUP BY统计使用频次，按计数降序排序

章节来源
- [backend/src/routes/tags.ts:6-24](file://backend/src/routes/tags.ts#L6-L24)

### 趋势分析API（/api/trends）
- 功能：聚合三类趋势数据
  - 飙升榜Top 10：按play_delta降序
  - 在榜最久Top 10：按consecutive_days降序
  - 7日总播放走势：按日期聚合play_delta
- 响应字段
  - trending：飙升榜
  - longest：在榜最久
  - series：7日总播放走势
- 错误处理
  - 异常：交由全局错误处理器处理

章节来源
- [backend/src/routes/trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)

### API调用示例与错误处理策略
- 健康检查
  - 方法：GET
  - URL：/api/health
  - 成功响应：{ ok: true, ts: 时间戳 }
- 榜单查询
  - 方法：GET
  - URL：/api/rankings?category=all&limit=50&offset=0&date=YYYY-MM-DD
  - 成功响应：{ date, category, items[] }
  - 错误：400（无效category）、500（内部错误）
- 作品详情
  - 方法：GET
  - URL：/api/works/:id
  - 成功响应：{ work, tags[], trend[] }
  - 错误：400（非法ID）、404（未找到）、500（内部错误）
- 标签管理
  - 方法：GET
  - URL：/api/tags?limit=50
  - 成功响应：{ items[] }
  - 错误：500（内部错误）
- 趋势分析
  - 方法：GET
  - URL：/api/trends
  - 成功响应：{ trending[], longest[], series[] }
  - 错误：500（内部错误）

章节来源
- [backend/src/index.ts:15](file://backend/src/index.ts#L15)
- [backend/src/routes/rankings.ts:10-49](file://backend/src/routes/rankings.ts#L10-L49)
- [backend/src/routes/works.ts:9-31](file://backend/src/routes/works.ts#L9-L31)
- [backend/src/routes/tags.ts:7-20](file://backend/src/routes/tags.ts#L7-L20)
- [backend/src/routes/trends.ts:10-41](file://backend/src/routes/trends.ts#L10-L41)

### 安全机制、认证与权限控制
- 当前实现
  - 未集成鉴权中间件或认证流程
  - CORS默认允许任意来源
- 建议
  - 引入鉴权中间件（如JWT、API Key）
  - 针对写操作增加权限校验
  - 对敏感端点启用CORS白名单

章节来源
- [backend/src/index.ts:12](file://backend/src/index.ts#L12)

### API版本管理与向后兼容
- 版本策略
  - 当前路径未包含版本号（/api/*）
  - 建议引入版本前缀（/api/v1/*）
- 向后兼容
  - 新增字段采用可选方式
  - 保持现有字段语义不变
  - 提供迁移脚本与灰度发布

章节来源
- [backend/src/index.ts:17-20](file://backend/src/index.ts#L17-L20)

## 依赖关系分析
后端依赖Express、CORS、dotenv、mysql2、serverless-http等包；数据库连接池依赖dotenv加载环境变量；路由模块依赖连接池执行SQL查询。

```mermaid
graph LR
PKG["package.json 依赖"] --> EXP["express"]
PKG --> CORS["cors"]
PKG --> DOT["dotenv"]
PKG --> M2["mysql2"]
PKG --> SH["serverless-http"]
IDX["index.ts"] --> EXP
IDX --> CORS
IDX --> SH
IDX --> R1["rankings.ts"]
IDX --> R2["works.ts"]
IDX --> R3["tags.ts"]
IDX --> R4["trends.ts"]
R1 --> POOL["pool.ts"]
R2 --> POOL
R3 --> POOL
R4 --> POOL
POOL --> M2
POOL --> DOT
```

图表来源
- [backend/package.json:11-17](file://backend/package.json#L11-L17)
- [backend/src/index.ts:1-9](file://backend/src/index.ts#L1-L9)
- [backend/src/db/pool.ts:1](file://backend/src/db/pool.ts#L1)

章节来源
- [backend/package.json:11-24](file://backend/package.json#L11-L24)
- [backend/src/index.ts:1-9](file://backend/src/index.ts#L1-L9)

## 性能考虑
- 数据库连接池
  - 连接上限与队列限制：避免过载
  - keep-alive：适配SCF实例复用，减少连接重建
- 查询优化
  - 索引：works(category, current_rank, current_score)，daily_snapshots(uk_work_date, idx_date_rank)，rank_history(uk_date_cat_rank, idx_date_cat)
  - 分页：限制最大limit，避免大偏移
- 缓存建议
  - 热门榜单与标签结果可缓存
  - 前端可缓存近期趋势数据
- 限流策略
  - 建议引入速率限制中间件（如express-rate-limit）
  - 针对高频端点（/api/rankings）设置更严格阈值

章节来源
- [backend/src/db/pool.ts:12-17](file://backend/src/db/pool.ts#L12-L17)
- [backend/src/db/schema.sql:34-37](file://backend/src/db/schema.sql#L34-L37)
- [backend/src/db/schema.sql:70-74](file://backend/src/db/schema.sql#L70-L74)
- [backend/src/db/schema.sql:87-91](file://backend/src/db/schema.sql#L87-L91)

## 故障排除指南
- 健康检查失败
  - 确认服务已启动且端口监听正常
  - 检查环境变量与数据库连接配置
- 数据库连接异常
  - 核对DB_HOST/DB_PORT/DB_USER/DB_PASS/DB_NAME
  - 检查容器内初始化脚本是否成功执行
- 路由404
  - 确认请求路径与方法匹配
  - 检查路由挂载顺序与前缀
- 查询性能差
  - 检查索引是否存在
  - 减少limit与offset，避免深分页
- 全局错误
  - 查看服务日志中的错误堆栈
  - 确保next(e)正确传递异常

章节来源
- [backend/src/index.ts:22-26](file://backend/src/index.ts#L22-L26)
- [docker-compose.yml:8-19](file://docker-compose.yml#L8-L19)

## 结论
本后端API服务以Express为核心，模块化路由清晰划分功能边界，数据库Schema设计合理并配有必要索引。当前版本未包含鉴权与限流机制，建议在生产环境中补充安全与性能相关配置，同时引入版本管理策略以保障演进过程中的兼容性。

## 附录

### 部署与运行
- 本地开发
  - 使用脚本启动：npm run dev
  - 默认端口：3001（可通过环境变量覆盖）
- Docker本地数据库
  - 使用docker-compose一键启动MySQL容器
  - 初始化脚本自动执行schema.sql
- Serverless部署
  - 通过serverless.yml配置SCF与API网关
  - API网关ANY方法映射到/dist/index.handler

章节来源
- [backend/package.json:6-10](file://backend/package.json#L6-L10)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)
- [deploy/serverless.yml:30-56](file://deploy/serverless.yml#L30-L56)

### 前端API客户端参考
- 前端通过NEXT_PUBLIC_API_BASE拼接后端地址
- 当前为mock数据，后续替换为fetch调用
- 建议在前端统一封装API客户端，包含重试、超时与错误处理

章节来源
- [frontend/lib/api.ts:13-29](file://frontend/lib/api.ts#L13-L29)