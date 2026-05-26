# DailySnapshots每日快照表设计

<cite>
**本文档引用的文件**
- [schema.sql](file://backend/src/db/schema.sql)
- [processor.py](file://crawler/processor.py)
- [rank_engine.py](file://crawler/rank_engine.py)
- [trends.ts](file://backend/src/routes/trends.ts)
- [rankings.ts](file://backend/src/routes/rankings.ts)
- [pool.ts](file://backend/src/db/pool.ts)
- [main.py](file://crawler/main.py)
- [TrendPanel.tsx](file://frontend/components/TrendPanel.tsx)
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
10. [附录](#附录)

## 简介

DailySnapshots每日快照表是漫剧排行榜系统趋势分析的核心数据模型。该表设计用于存储每部作品的每日关键指标快照，支持实时趋势分析、飙升榜计算、7日增长分析等功能。通过精心设计的外键约束、索引策略和增量字段，系统能够高效地进行时间序列数据查询和分析。

## 项目结构

漫剧排行榜系统采用前后端分离架构，核心数据流如下：

```mermaid
graph TB
subgraph "数据采集层"
Crawler[爬虫系统]
Scraper[HongguoScraper]
end
subgraph "数据处理层"
Processor[数据处理器]
RankEngine[榜单重算引擎]
end
subgraph "数据存储层"
DB[(MySQL数据库)]
Works[works主表]
Snapshots[daily_snapshots快照表]
RankHistory[rank_history历史表]
end
subgraph "应用服务层"
Backend[后端API]
Trends[trends路由]
Rankings[rankings路由]
end
subgraph "前端展示层"
Frontend[前端应用]
TrendPanel[TrendPanel组件]
end
Crawler --> Scraper
Scraper --> Processor
Processor --> DB
DB --> RankEngine
RankEngine --> DB
DB --> Backend
Backend --> Trends
Backend --> Rankings
Trends --> Frontend
Rankings --> Frontend
Frontend --> TrendPanel
```

**图表来源**
- [schema.sql:58-74](file://backend/src/db/schema.sql#L58-L74)
- [processor.py:15-85](file://crawler/processor.py#L15-L85)
- [rank_engine.py:25-55](file://crawler/rank_engine.py#L25-L55)

**章节来源**
- [schema.sql:58-74](file://backend/src/db/schema.sql#L58-L74)
- [processor.py:15-85](file://crawler/processor.py#L15-L85)
- [rank_engine.py:25-55](file://crawler/rank_engine.py#L25-L55)

## 核心组件

### 数据模型设计

DailySnapshots表采用以下核心字段设计：

| 字段名 | 类型 | 约束 | 描述 |
|--------|------|------|------|
| id | BIGINT | PRIMARY KEY, AUTO_INCREMENT | 主键标识符 |
| work_id | INT | NOT NULL, FK | 作品外键，关联works表 |
| snapshot_date | DATE | NOT NULL | 快照日期，支持按日期查询 |
| rank_position | INT | NULL | 当日排名位置 |
| score | DECIMAL(10,2) | NOT NULL DEFAULT 0 | 综合评分 |
| play_count | BIGINT | NOT NULL DEFAULT 0 | 累计播放量 |
| like_count | BIGINT | NOT NULL DEFAULT 0 | 累计点赞量 |
| play_delta | BIGINT | NOT NULL DEFAULT 0 | 相对前一天的播放增量 |
| like_delta | BIGINT | NOT NULL DEFAULT 0 | 相对前一天的点赞增量 |

### 外键约束设计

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
WORKS ||--o{ DAILY_SNAPSHOTS : "has_many"
```

**图表来源**
- [schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)
- [schema.sql:60-74](file://backend/src/db/schema.sql#L60-L74)

**章节来源**
- [schema.sql:60-74](file://backend/src/db/schema.sql#L60-L74)

## 架构概览

系统采用分层架构，从数据采集到展示的完整流程如下：

```mermaid
sequenceDiagram
participant Scheduler as 调度器
participant Scraper as 爬虫
participant Processor as 数据处理器
participant DB as 数据库
participant RankEngine as 榜单引擎
participant API as API服务
participant Frontend as 前端应用
Scheduler->>Scraper : 触发爬取任务
Scraper->>Scraper : 抓取数据
Scraper->>Processor : 返回原始数据
Processor->>DB : 写入daily_snapshots
Processor->>DB : 计算play_delta和like_delta
DB->>RankEngine : 提供当日快照数据
RankEngine->>DB : 计算综合评分并写入rank_history
API->>DB : 查询趋势数据
DB->>API : 返回分析结果
API->>Frontend : 展示趋势面板
```

**图表来源**
- [main.py:18-43](file://crawler/main.py#L18-L43)
- [processor.py:15-85](file://crawler/processor.py#L15-L85)
- [rank_engine.py:25-55](file://crawler/rank_engine.py#L25-L55)
- [trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)

## 详细组件分析

### 数据采集与处理组件

#### 爬虫系统集成

爬虫系统负责从源平台抓取数据，然后通过数据处理器写入数据库：

```mermaid
flowchart TD
Start([开始爬取]) --> Scrape[抓取原始数据]
Scrape --> Process[数据处理]
Process --> UpsertWorks[upsert works表]
UpsertWorks --> GetPrevData[查询昨日数据]
GetPrevData --> CalcDelta[计算增量]
CalcDelta --> WriteSnapshots[写入daily_snapshots]
WriteSnapshots --> End([完成])
CalcDelta --> |首次数据| ZeroDelta[设置为0]
CalcDelta --> |有昨日数据| PositiveDelta[保持正值]
```

**图表来源**
- [processor.py:15-85](file://crawler/processor.py#L15-L85)

#### 增量字段计算逻辑

play_delta和like_delta的计算遵循以下规则：

1. **首次数据处理**：如果作品没有昨日数据，则增量设为0
2. **正常增量计算**：当前播放量减去昨日播放量
3. **负值处理**：确保增量不为负数，使用max函数取正值
4. **数据一致性**：使用ON DUPLICATE KEY UPDATE确保数据一致性

**章节来源**
- [processor.py:58-81](file://crawler/processor.py#L58-L81)

### API查询组件

#### 趋势分析API

后端API提供多种趋势分析查询：

```mermaid
sequenceDiagram
participant Client as 客户端
participant API as /api/trends
participant DB as 数据库
Client->>API : GET /api/trends
API->>DB : 查询飙升榜Top10
DB-->>API : 返回play_delta降序结果
API->>DB : 查询在榜最久Top10
DB-->>API : 返回consecutive_days降序结果
API->>DB : 查询7日总播放走势
DB-->>API : 返回按日期分组的play_delta汇总
API-->>Client : 返回完整的趋势分析数据
```

**图表来源**
- [trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)

#### 查询优化策略

API查询针对不同场景进行了优化：

1. **飙升榜查询**：使用MAX(snapshot_date)获取最新日期
2. **7日走势查询**：使用DATE_SUB函数过滤最近7天数据
3. **增长百分比计算**：使用ROUND函数进行精度控制

**章节来源**
- [trends.ts:14-39](file://backend/src/routes/trends.ts#L14-L39)

### 数据库索引设计

#### 索引策略分析

```mermaid
graph LR
subgraph "索引设计"
UK[uk_work_date<br/>唯一索引<br/>PRIMARY KEY]
IDX1[idx_date<br/>普通索引<br/>snapshot_date]
IDX2[idx_date_rank<br/>复合索引<br/>snapshot_date+rank_position]
end
subgraph "查询场景"
Q1[按日期查询<br/>趋势分析]
Q2[按排名查询<br/>飙升榜]
Q3[按日期范围查询<br/>7日走势]
end
UK --> Q1
UK --> Q2
IDX1 --> Q3
IDX2 --> Q1
IDX2 --> Q2
```

**图表来源**
- [schema.sql:70-72](file://backend/src/db/schema.sql#L70-L72)

**章节来源**
- [schema.sql:70-72](file://backend/src/db/schema.sql#L70-L72)

## 依赖关系分析

### 外键约束关系

```mermaid
classDiagram
class Works {
+int id
+string source_id
+string source_platform
+string title
+string category
+int episode_count
+string update_status
+date first_on_list
+date last_on_list
+int consecutive_days
+int total_days
+int current_rank
+decimal current_score
}
class DailySnapshots {
+bigint id
+int work_id
+date snapshot_date
+int rank_position
+decimal score
+bigint play_count
+bigint like_count
+bigint play_delta
+bigint like_delta
+constraint uk_work_date
+index idx_date
+index idx_date_rank
}
class RankHistory {
+bigint id
+date rank_date
+enum category
+int rank_position
+int work_id
+decimal score
+constraint uk_date_cat_rank
+index idx_date_cat
+index idx_work
}
Works --> DailySnapshots : "1对多"
Works --> RankHistory : "1对多"
DailySnapshots --> RankHistory : "间接关联"
```

**图表来源**
- [schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)
- [schema.sql:60-74](file://backend/src/db/schema.sql#L60-L74)
- [schema.sql:80-91](file://backend/src/db/schema.sql#L80-L91)

### 数据流依赖

系统中的数据流向展示了各组件间的依赖关系：

```mermaid
flowchart TD
subgraph "数据产生层"
CrawlerData[爬虫原始数据]
end
subgraph "数据处理层"
ProcessData[数据处理逻辑]
DeltaCalc[增量计算]
end
subgraph "数据存储层"
WorkTable[works表]
SnapshotTable[daily_snapshots表]
RankTable[rank_history表]
end
subgraph "数据分析层"
TrendAPI[trends API]
RankingAPI[rankings API]
FrontendUI[前端界面]
end
CrawlerData --> ProcessData
ProcessData --> DeltaCalc
DeltaCalc --> WorkTable
DeltaCalc --> SnapshotTable
WorkTable --> RankTable
SnapshotTable --> RankTable
RankTable --> TrendAPI
RankTable --> RankingAPI
TrendAPI --> FrontendUI
RankingAPI --> FrontendUI
```

**图表来源**
- [processor.py:15-85](file://crawler/processor.py#L15-L85)
- [rank_engine.py:25-55](file://crawler/rank_engine.py#L25-L55)
- [trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)

**章节来源**
- [processor.py:15-85](file://crawler/processor.py#L15-L85)
- [rank_engine.py:25-55](file://crawler/rank_engine.py#L25-L55)
- [trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)

## 性能考虑

### 查询性能优化

#### 索引使用策略

1. **uk_work_date唯一索引**：确保每部作品每天只有一条记录，支持快速查找
2. **idx_date索引**：优化按日期范围查询的性能
3. **idx_date_rank复合索引**：同时支持日期和排名的组合查询

#### 连接池配置

后端使用MySQL连接池优化数据库连接管理：

```mermaid
graph TB
subgraph "连接池配置"
Config[Pool配置]
Limit[connectionLimit: 5]
Wait[waitForConnections: true]
KeepAlive[enableKeepAlive: true]
Charset[charset: utf8mb4]
end
subgraph "性能特性"
Concurrency[并发处理能力]
Resource[资源管理]
Stability[稳定性保障]
end
Config --> Concurrency
Config --> Resource
Config --> Stability
```

**图表来源**
- [pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)

**章节来源**
- [pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)

### 数据生命周期管理

#### 历史数据处理

系统通过rank_history表实现历史数据的长期保存，而daily_snapshots表专注于近期趋势分析：

```mermaid
flowchart LR
subgraph "短期数据(daily_snapshots)"
Today[当日数据]
Yesterday[昨日数据]
Week7[7日前数据]
end
subgraph "长期数据(rank_history)"
AllTime[历史全量数据]
Category[分类历史数据]
end
Today --> Yesterday
Yesterday --> Week7
Week7 -.-> AllTime
Today --> Category
Yesterday --> Category
Week7 --> Category
```

#### 数据归档策略

建议采用以下数据归档策略：
1. **保留期限**：daily_snapshots保留30天，rank_history保留长期
2. **压缩存储**：定期对历史数据进行压缩
3. **分区管理**：按年份或月份对历史表进行分区
4. **监控告警**：建立存储空间监控和自动清理机制

## 故障排除指南

### 常见问题诊断

#### 数据不一致问题

当出现play_delta为负值的情况时，检查以下方面：

1. **数据源问题**：确认爬虫数据的准确性
2. **计算逻辑**：验证增量计算的正确性
3. **数据回滚**：检查是否有数据回滚操作

#### 查询性能问题

如果趋势查询响应缓慢，检查：

1. **索引使用**：确认查询是否使用了正确的索引
2. **连接池**：检查连接池配置是否合理
3. **数据库负载**：监控数据库的CPU和内存使用情况

**章节来源**
- [processor.py:65-80](file://crawler/processor.py#L65-L80)
- [trends.ts:14-39](file://backend/src/routes/trends.ts#L14-L39)

### 错误处理机制

系统采用多层次的错误处理机制：

```mermaid
flowchart TD
Error[错误发生] --> TryCatch[try-catch捕获]
TryCatch --> LogError[记录错误日志]
LogError --> SendToAPI[发送到API层]
SendToAPI --> ReturnError[返回错误响应]
Error --> RetryLogic[重试逻辑]
RetryLogic --> CheckStatus{检查状态}
CheckStatus --> |成功| Continue[继续执行]
CheckStatus --> |失败| FinalError[最终错误]
```

## 结论

DailySnapshots每日快照表通过精心设计的数据模型和索引策略，为漫剧排行榜系统的趋势分析提供了强大的数据支撑。该设计具有以下优势：

1. **数据完整性**：通过外键约束和唯一索引确保数据一致性
2. **查询效率**：合理的索引设计支持多种查询场景
3. **扩展性**：模块化的架构便于功能扩展
4. **维护性**：清晰的数据流和错误处理机制便于维护

未来可以考虑的改进方向包括：
- 实现更智能的数据归档策略
- 增加数据质量监控机制
- 优化大数据量下的查询性能
- 增强异常情况下的数据恢复能力

## 附录

### 数据类型选择说明

| 字段类型 | 选择理由 | 使用场景 |
|----------|----------|----------|
| BIGINT | 支持大数值播放量 | play_count, like_count, play_delta, like_delta |
| DECIMAL(10,2) | 精确小数计算 | score, 确保评分精度 |
| DATE | 简化日期处理 | snapshot_date, 支持日期范围查询 |
| ENUM | 限制枚举值范围 | category字段，确保数据一致性 |

### 查询最佳实践

1. **使用参数化查询**：防止SQL注入攻击
2. **合理使用LIMIT**：避免查询过大结果集
3. **索引优化**：根据查询模式调整索引策略
4. **事务管理**：确保数据操作的原子性