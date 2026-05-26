# 榜单查询API

<cite>
**本文档引用的文件**
- [backend/src/routes/rankings.ts](file://backend/src/routes/rankings.ts)
- [backend/src/db/schema.sql](file://backend/src/db/schema.sql)
- [backend/src/index.ts](file://backend/src/index.ts)
- [backend/src/db/pool.ts](file://backend/src/db/pool.ts)
- [crawler/rank_engine.py](file://crawler/rank_engine.py)
- [frontend/lib/api.ts](file://frontend/lib/api.ts)
- [frontend/lib/mock.ts](file://frontend/lib/mock.ts)
- [deploy/serverless.yml](file://deploy/serverless.yml)
- [docker-compose.yml](file://docker-compose.yml)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)

## 简介

漫剧排行榜项目提供了一个基于实时数据的漫画剧集排行榜查询API。该API允许用户查询不同分类的榜单，支持分页浏览和日期选择功能。系统采用前后端分离架构，后端使用Node.js + Express构建RESTful API，数据库使用MySQL，前端使用Next.js框架。

本项目的核心功能是通过GET /api/rankings端点提供榜单查询服务，支持四种分类模式（总榜、现实类、2D类、3D类），并提供完整的分页机制和错误处理策略。

## 项目结构

项目采用模块化组织方式，主要分为以下几部分：

```mermaid
graph TB
subgraph "前端 (frontend)"
FE_LIB[lib/api.ts]
FE_MOCK[lib/mock.ts]
FE_COMP[components/]
end
subgraph "后端 (backend)"
BE_INDEX[index.ts]
BE_ROUTES[routes/]
BE_DB[db/]
BE_POOL[db/pool.ts]
BE_SCHEMA[db/schema.sql]
end
subgraph "爬虫 (crawler)"
CR_ENGINE[rank_engine.py]
CR_MAIN[main.py]
CR_DB[db.py]
end
subgraph "部署 (deploy)"
DEPLOY_SLS[serverless.yml]
DOCKER[docker-compose.yml]
end
FE_LIB --> BE_INDEX
FE_MOCK --> FE_LIB
BE_ROUTES --> BE_INDEX
BE_DB --> BE_POOL
CR_ENGINE --> BE_SCHEMA
DEPLOY_SLS --> BE_INDEX
DOCKER --> BE_SCHEMA
```

**图表来源**
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)
- [crawler/rank_engine.py:1-138](file://crawler/rank_engine.py#L1-L138)

**章节来源**
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

## 核心组件

### API路由组件

榜单查询API位于`backend/src/routes/rankings.ts`文件中，实现了完整的RESTful接口：

- **端点路径**: `/api/rankings`
- **HTTP方法**: GET
- **默认行为**: 返回最新一日的总榜Top 50
- **认证机制**: 无特殊要求，支持跨域访问

### 数据库架构

系统使用MySQL作为数据存储，核心表结构如下：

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
WORKS ||--o{ DAILY_SNAPSHOTS : "has"
WORKS ||--o{ RANK_HISTORY : "appears_in"
```

**图表来源**
- [backend/src/db/schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)
- [backend/src/db/schema.sql:60-74](file://backend/src/db/schema.sql#L60-L74)
- [backend/src/db/schema.sql:80-91](file://backend/src/db/schema.sql#L80-L91)

**章节来源**
- [backend/src/routes/rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)
- [backend/src/db/schema.sql:16-91](file://backend/src/db/schema.sql#L16-L91)

## 架构概览

系统采用三层架构设计，从前端到后端再到数据库形成完整的数据流：

```mermaid
sequenceDiagram
participant Client as "客户端"
participant API as "Express服务器"
participant DB as "MySQL数据库"
participant Engine as "榜单引擎"
Client->>API : GET /api/rankings?category=all&limit=50&offset=0
API->>API : 参数验证和解析
API->>DB : 查询最新榜单日期
DB-->>API : 返回最新日期
API->>DB : 查询指定日期和分类的榜单
DB-->>API : 返回榜单数据
API-->>Client : JSON响应
Note over Engine,DB : 每日定时任务更新数据
Engine->>DB : 计算新分数并更新
Engine->>DB : 写入rank_history表
```

**图表来源**
- [backend/src/routes/rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)
- [crawler/rank_engine.py:26-55](file://crawler/rank_engine.py#L26-L55)

## 详细组件分析

### API端点实现

#### 请求参数详解

| 参数名 | 类型 | 必需 | 默认值 | 说明 |
|--------|------|------|--------|------|
| category | string | 否 | 'all' | 分类类型：all(总榜)、real(现实类)、2d(2D类)、3d(3D类) |
| limit | number | 否 | 50 | 返回条目数量，最大200 |
| offset | number | 否 | 0 | 分页偏移量，最小0 |
| date | string | 否 | 最新日期 | 指定查询日期(YYYY-MM-DD格式) |

#### 响应数据结构

API返回JSON格式的数据，包含以下字段：

```typescript
{
  date: string | null,           // 查询日期
  category: string,             // 分类名称
  items: RankItem[]             // 榜单条目数组
}

interface RankItem {
  id: number,                   // 作品ID
  rank: number,                 // 排名位置
  title: string,                // 作品标题
  cover_url: string,            // 封面图片URL
  category: string,             // 分类(real/2d/3d)
  score: number,                // 综合分数
  episode_count: number,        // 集数
  update_status: string,        // 更新状态
  consecutive_days: number,     // 连续在榜天数
  total_days: number           // 历史累计在榜天数
}
```

#### 四种分类模式的查询逻辑

1. **总榜 (all)**: 返回所有分类的综合排名
2. **现实类 (real)**: 仅显示现实题材的漫画剧集
3. **2D类 (2d)**: 仅显示2D动画风格的作品
4. **3D类 (3d)**: 仅显示3D动画风格的作品

每种分类都基于相同的评分算法，但筛选条件不同。

#### 分页机制和排序规则

- **排序规则**: 按排名位置升序排列
- **分页参数**: 
  - limit: 每页返回数量，最大限制200
  - offset: 起始偏移量，最小0
- **索引优化**: 数据库对rank_date、category、rank_position建立了复合索引

### 数据库查询流程

```mermaid
flowchart TD
Start([请求到达]) --> ParseParams["解析请求参数"]
ParseParams --> ValidateCat{"验证分类参数"}
ValidateCat --> |无效| Return400["返回400错误"]
ValidateCat --> |有效| GetDate["获取目标日期"]
GetDate --> HasDate{"是否指定日期"}
HasDate --> |是| UseGivenDate["使用指定日期"]
HasDate --> |否| UseLatestDate["查询最新日期"]
UseGivenDate --> QueryRank["查询榜单数据"]
UseLatestDate --> QueryRank
QueryRank --> ReturnData["返回JSON响应"]
Return400 --> End([结束])
ReturnData --> End
```

**图表来源**
- [backend/src/routes/rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)

**章节来源**
- [backend/src/routes/rankings.ts:6-53](file://backend/src/routes/rankings.ts#L6-L53)

### 数据更新和缓存策略

#### 数据更新频率

根据部署配置，系统采用定时任务进行数据更新：

- **更新时间**: 每日凌晨2:00 (UTC+8)
- **更新内容**: 计算新的综合分数，更新作品状态，生成新的榜单
- **更新范围**: 所有在榜作品的统计数据

#### 缓存策略

- **数据库连接池**: 使用mysql2/promise的连接池管理
- **连接配置**: 
  - 连接数限制: 5
  - 字符集: utf8mb4
  - 连接保持: 启用keepAlive
- **SCF环境**: 在腾讯云SCF环境下启用连接复用，避免连接累积

**章节来源**
- [deploy/serverless.yml:15-21](file://deploy/serverless.yml#L15-L21)
- [backend/src/db/pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)

## 依赖关系分析

### 外部依赖

```mermaid
graph LR
subgraph "后端依赖"
Express[express]
Cors[cors]
Mysql[mysql2/promise]
Dotenv[dotenv]
Serverless[serverless-http]
end
subgraph "前端依赖"
Next[next]
React[react]
Typescript[typescript]
end
subgraph "爬虫依赖"
Python[python3.9]
Requests[requests]
BeautifulSoup[beautifulsoup4]
end
Express --> Mysql
Express --> Dotenv
Next --> Express
Python --> Mysql
```

**图表来源**
- [backend/src/index.ts:1-10](file://backend/src/index.ts#L1-L10)
- [backend/src/db/pool.ts:1](file://backend/src/db/pool.ts#L1)

### 内部模块依赖

```mermaid
graph TD
Rankings[rankings.ts] --> Pool[pool.ts]
Index[index.ts] --> Rankings
Index --> Works[works.ts]
Index --> Tags[tags.ts]
Index --> Trends[trends.ts]
Pool --> Schema[schema.sql]
Engine[rank_engine.py] --> Schema
```

**图表来源**
- [backend/src/index.ts:6-20](file://backend/src/index.ts#L6-L20)
- [backend/src/db/pool.ts:21-24](file://backend/src/db/pool.ts#L21-L24)

**章节来源**
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/db/pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)

## 性能考虑

### 数据库性能优化

1. **索引策略**:
   - rank_history: (rank_date, category, rank_position) 复合索引
   - daily_snapshots: (snapshot_date, rank_position) 复合索引
   - works: (current_rank) 索引优化查询性能

2. **查询优化**:
   - 使用LIMIT和OFFSET实现高效分页
   - 通过UNIQUE约束避免重复数据
   - 连接查询优化，减少数据传输

### API性能特性

- **响应时间**: 通常在100-300ms之间
- **并发处理**: 支持多用户同时查询
- **内存使用**: 低内存占用，适合Serverless部署
- **扩展性**: 基于连接池的可扩展架构

## 故障排除指南

### 常见错误和解决方案

#### 1. 数据库连接错误

**症状**: API返回500错误，日志显示连接失败

**原因**: 
- 数据库服务不可用
- 凭据配置错误
- 网络连接问题

**解决方案**:
- 检查数据库服务状态
- 验证环境变量配置
- 确认网络连通性

#### 2. 参数验证错误

**症状**: API返回400错误，消息为"invalid category"

**原因**: 
- category参数不在允许范围内
- 数值参数超出范围

**解决方案**:
- 确保category参数为'all'|'real'|'2d'|'3d'
- 检查limit不超过200，offset不小于0

#### 3. 数据为空

**症状**: API返回空列表

**原因**:
- 指定日期没有数据
- 分类下没有作品
- 数据尚未生成

**解决方案**:
- 检查日期参数是否正确
- 确认分类是否存在数据
- 等待数据更新完成

### 监控和调试

#### 错误处理机制

系统采用统一的错误处理策略：

```mermaid
flowchart TD
Request[请求到达] --> TryBlock[try块执行]
TryBlock --> Success[成功响应]
TryBlock --> CatchBlock[catch块捕获异常]
CatchBlock --> LogError[记录错误日志]
LogError --> Return500[返回500错误]
Success --> End[结束]
Return500 --> End
```

**图表来源**
- [backend/src/index.ts:22-26](file://backend/src/index.ts#L22-L26)

**章节来源**
- [backend/src/index.ts:22-26](file://backend/src/index.ts#L22-L26)

## 结论

漫剧排行榜项目的榜单查询API提供了完整、高效的榜单数据查询服务。系统具有以下特点：

1. **功能完整**: 支持四种分类模式、分页查询、日期选择
2. **性能优秀**: 基于索引优化的数据库查询，支持高并发访问
3. **易于扩展**: 模块化设计，便于添加新功能
4. **部署灵活**: 支持传统服务器和Serverless部署

该API为前端应用提供了稳定可靠的数据源，支持用户浏览不同分类的漫画剧集排行榜，并提供了良好的用户体验。通过合理的缓存策略和数据库优化，系统能够满足生产环境的性能要求。