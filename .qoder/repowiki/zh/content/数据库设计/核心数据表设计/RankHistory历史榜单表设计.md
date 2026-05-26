# RankHistory历史榜单表设计

<cite>
**本文档引用的文件**
- [schema.sql](file://backend/src/db/schema.sql)
- [rankings.ts](file://backend/src/routes/rankings.ts)
- [rank_engine.py](file://crawler/rank_engine.py)
- [pool.ts](file://backend/src/db/pool.ts)
- [index.ts](file://backend/src/index.ts)
- [trends.ts](file://backend/src/routes/trends.ts)
- [main.py](file://crawler/main.py)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介

RankHistory历史榜单表是漫剧排行榜系统的核心数据存储组件，负责持久化每日全量榜单数据。该表采用"总榜+分类榜"的双维度存储策略，通过rank_date、category、rank_position的复合索引实现高效的查询性能优化。

本设计文档深入解释了全量榜单存储机制的设计理念，详细阐述了如何同时支持总榜(all)和分类榜(real、2d、3d)的数据持久化策略。文档还分析了组合索引设计对查询性能的优化作用，解释了work_id外键约束和score字段的存储策略，以及uk_date_cat_rank唯一约束如何保证榜单数据的准确性。

## 项目结构

漫剧排行榜系统采用前后端分离架构，数据库Schema定义位于后端代码中：

```mermaid
graph TB
subgraph "前端应用"
FE[Next.js 前端]
Components[React 组件]
end
subgraph "后端服务"
API[Express API]
Routes[路由层]
DB[(MySQL 数据库)]
end
subgraph "爬虫引擎"
Crawler[Python 爬虫]
Engine[RankEngine]
Pipeline[数据管道]
end
FE --> API
API --> DB
Crawler --> Engine
Engine --> DB
Engine --> Pipeline
```

**图表来源**
- [index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

**章节来源**
- [index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

## 核心组件

### RankHistory表结构设计

RankHistory表采用以下核心字段设计：

| 字段名 | 类型 | 约束 | 描述 |
|--------|------|------|------|
| id | BIGINT | PRIMARY KEY, AUTO_INCREMENT | 主键标识 |
| rank_date | DATE | NOT NULL | 榜单日期 |
| category | ENUM | NOT NULL | 榜单类型：all/real/2d/3d |
| rank_position | INT | NOT NULL | 排名位置 |
| work_id | INT | NOT NULL, FOREIGN KEY | 作品ID，关联works表 |
| score | DECIMAL(10,2) | NOT NULL DEFAULT 0 | 作品得分 |

### 索引策略设计

表包含以下关键索引：

1. **uk_date_cat_rank**: 唯一约束 `(rank_date, category, rank_position)`
2. **idx_date_cat**: 复合索引 `(rank_date, category)`
3. **idx_work**: 索引 `(work_id)`

**章节来源**
- [schema.sql:80-91](file://backend/src/db/schema.sql#L80-L91)

## 架构概览

系统采用三层架构设计，从数据采集到展示的完整流程如下：

```mermaid
sequenceDiagram
participant Scheduler as "定时调度器"
participant Scraper as "爬虫模块"
participant Engine as "RankEngine"
participant DB as "数据库"
participant API as "API服务"
participant Client as "客户端"
Scheduler->>Scraper : 触发数据采集
Scraper->>Scraper : 抓取平台数据
Scraper->>DB : upsert作品数据
Scraper->>Engine : 触发榜单重算
Engine->>DB : 计算综合得分
Engine->>DB : 写入rank_history(总榜+分类榜)
Engine->>DB : 更新works表状态
Client->>API : 请求榜单数据
API->>DB : 查询rank_history
DB-->>API : 返回榜单结果
API-->>Client : 响应JSON数据
```

**图表来源**
- [main.py:18-44](file://crawler/main.py#L18-L44)
- [rank_engine.py:25-56](file://crawler/rank_engine.py#L25-L56)
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)

## 详细组件分析

### 数据存储机制设计

#### 全量榜单存储策略

RankHistory表采用"每日全量快照"模式，每天生成完整的榜单数据：

```mermaid
erDiagram
RANK_HISTORY {
DATE rank_date
ENUM category
INT rank_position
INT work_id
DECIMAL score
}
WORKS {
INT id PK
VARCHAR title
ENUM category
INT current_rank
DECIMAL current_score
}
RANK_HISTORY }o--|| WORKS : "外键关联"
```

**图表来源**
- [schema.sql:80-91](file://backend/src/db/schema.sql#L80-L91)
- [schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)

#### 总榜与分类榜并存机制

系统同时维护两种榜单类型：

1. **总榜(all)**: 跨分类的综合排名
2. **分类榜**: 按作品类型细分的排名

写入策略：
- 每日计算完成后，同时写入总榜和三个分类榜
- 使用相同的rank_date和rank_position，但不同的category值
- 通过唯一约束确保每个位置只有一条记录

**章节来源**
- [rank_engine.py:87-138](file://crawler/rank_engine.py#L87-L138)
- [schema.sql:77-91](file://backend/src/db/schema.sql#L77-L91)

### 查询性能优化设计

#### 组合索引设计原理

```mermaid
graph LR
subgraph "查询场景"
A[按日期查询]
B[按分类查询]
C[按日期+分类查询]
D[按排名范围查询]
end
subgraph "索引策略"
E[idx_date_cat: (rank_date, category)]
F[uk_date_cat_rank: (rank_date, category, rank_position)]
G[idx_work: (work_id)]
end
A --> E
B --> E
C --> F
D --> F
```

**图表来源**
- [schema.sql:88-89](file://backend/src/db/schema.sql#L88-L89)

#### 索引优化效果分析

1. **uk_date_cat_rank复合索引**
   - 支持精确匹配查询：`rank_date = ? AND category = ? AND rank_position = ?`
   - 避免重复数据，确保每个排名位置的唯一性
   - 自动按rank_position排序，减少额外排序开销

2. **idx_date_cat复合索引**
   - 支持范围查询：`rank_date BETWEEN ? AND ? AND category = ?`
   - 优化API查询性能，特别是按日期筛选的场景

3. **idx_work索引**
   - 支持JOIN操作的高效执行
   - 优化与works表的关联查询

**章节来源**
- [schema.sql:87-90](file://backend/src/db/schema.sql#L87-L90)

### 数据完整性保障

#### 外键约束设计

```mermaid
classDiagram
class RankHistory {
+BIGINT id
+DATE rank_date
+ENUM category
+INT rank_position
+INT work_id
+DECIMAL score
+fk_rh_work work_id->works.id
}
class Works {
+INT id
+VARCHAR title
+ENUM category
+INT current_rank
+DECIMAL current_score
}
RankHistory --> Works : "CASCADE DELETE"
```

**图表来源**
- [schema.sql:80-91](file://backend/src/db/schema.sql#L80-L91)
- [schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)

#### 唯一约束策略

uk_date_cat_rank唯一约束确保：
- 每个日期、分类下的每个排名位置只能有一条记录
- 防止重复插入和数据冲突
- 维护榜单数据的准确性和一致性

**章节来源**
- [schema.sql:87-90](file://backend/src/db/schema.sql#L87-L90)

### API查询接口设计

#### 排行榜查询流程

```mermaid
sequenceDiagram
participant Client as "客户端"
participant API as "Rankings API"
participant DB as "数据库"
participant Engine as "RankEngine"
Client->>API : GET /api/rankings?category&limit&offset&date
API->>API : 参数验证和过滤
API->>DB : 查询最新日期或指定日期
DB-->>API : 返回目标日期
API->>DB : 查询rank_history数据
DB-->>API : 返回榜单记录
API->>DB : JOIN works表获取详情
DB-->>API : 返回完整数据
API-->>Client : JSON响应
```

**图表来源**
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)

#### 查询参数优化

API接口支持以下查询参数：
- `category`: 榜单类型筛选（all/real/2d/3d）
- `limit`: 结果数量限制，默认50，最大200
- `offset`: 分页偏移量，默认0
- `date`: 指定日期查询，为空则查询最新日期

**章节来源**
- [rankings.ts:6-53](file://backend/src/routes/rankings.ts#L6-L53)

## 依赖分析

### 数据流依赖关系

```mermaid
graph TB
subgraph "数据采集层"
Hongguo[Hongguo平台]
Scraper[爬虫模块]
end
subgraph "数据处理层"
Processor[数据处理器]
Engine[RankEngine]
end
subgraph "数据存储层"
Works[works表]
DailySnapshots[daily_snapshots表]
RankHistory[rank_history表]
end
Hongguo --> Scraper
Scraper --> Processor
Processor --> Engine
Engine --> Works
Engine --> DailySnapshots
Engine --> RankHistory
Engine --> RankHistory
Engine --> RankHistory
Engine --> RankHistory
```

**图表来源**
- [rank_engine.py:25-56](file://crawler/rank_engine.py#L25-L56)
- [schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)
- [schema.sql:60-74](file://backend/src/db/schema.sql#L60-L74)
- [schema.sql:80-91](file://backend/src/db/schema.sql#L80-L91)

### 外部依赖关系

系统主要依赖以下外部组件：
- **MySQL 8.0**: 数据存储引擎
- **Express.js**: Web框架
- **mysql2**: MySQL驱动程序
- **腾讯云SCF**: 无服务器部署平台

**章节来源**
- [pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)

## 性能考虑

### 查询优化最佳实践

#### 跨日期对比查询

```sql
-- 获取指定作品在多日期的排名变化
SELECT rh.rank_date, rh.rank_position, rh.score, w.title
FROM rank_history rh
JOIN works w ON rh.work_id = w.id
WHERE w.id = ? AND rh.rank_date BETWEEN ? AND ?
ORDER BY rh.rank_date
```

#### 分类筛选优化

```sql
-- 高效查询特定分类的最新榜单
SELECT rh.rank_position, rh.score, w.title, w.category
FROM rank_history rh
JOIN works w ON rh.work_id = w.id
WHERE rh.rank_date = ? AND rh.category = ?
ORDER BY rh.rank_position
LIMIT ?
```

#### 排名变化追踪

```sql
-- 计算作品排名变化
SELECT 
    w.title,
    rh1.rank_position as previous_rank,
    rh2.rank_position as current_rank,
    (rh1.rank_position - rh2.rank_position) as rank_change
FROM rank_history rh1
JOIN rank_history rh2 ON rh1.work_id = rh2.work_id
JOIN works w ON w.id = rh1.work_id
WHERE rh1.rank_date = ? AND rh2.rank_date = ? AND rh1.category = ? AND rh2.category = ?
ORDER BY rank_change
```

### 存储策略优化

#### 分区策略建议

对于大规模数据，建议考虑以下分区策略：
- **按日期分区**: 将历史数据按月或季度分区
- **按类别分区**: 将不同分类的榜单数据分离存储
- **混合分区**: 结合日期和类别的复合分区

#### 缓存策略

- **热点数据缓存**: 缓存最新日期的榜单数据
- **查询结果缓存**: 缓存常用的查询结果
- **配置数据缓存**: 缓存分类和标签等静态数据

## 故障排除指南

### 常见问题诊断

#### 数据不一致问题

**症状**: 榜单排名与预期不符
**排查步骤**:
1. 检查rank_history表的唯一约束是否被违反
2. 验证works表的current_rank和current_score字段
3. 确认RankEngine的计算逻辑是否正确

#### 查询性能问题

**症状**: API响应时间过长
**排查步骤**:
1. 检查索引使用情况
2. 分析慢查询日志
3. 优化查询条件和LIMIT设置

#### 数据完整性问题

**症状**: 外键约束错误
**排查步骤**:
1. 检查works表中是否存在对应的记录
2. 验证work_id的有效性
3. 确认数据插入顺序的正确性

**章节来源**
- [rank_engine.py:87-138](file://crawler/rank_engine.py#L87-L138)
- [schema.sql:80-91](file://backend/src/db/schema.sql#L80-L91)

## 结论

RankHistory历史榜单表通过精心设计的存储架构和索引策略，成功实现了全量榜单数据的高效存储和查询。该设计的核心优势包括：

1. **双重存储策略**: 同时支持总榜和分类榜，满足多样化的业务需求
2. **复合索引优化**: 通过uk_date_cat_rank和idx_date_cat索引，显著提升查询性能
3. **数据完整性保障**: 外键约束和唯一约束确保数据的准确性和一致性
4. **可扩展性设计**: 支持未来功能扩展和性能优化

该表在数据回溯分析和报表生成中发挥着关键作用，为业务决策提供了可靠的数据基础。

## 附录

### SQL查询模式参考

#### 基础查询模式
- 最新榜单查询：按最新日期和分类筛选
- 历史数据查询：按日期范围和分类筛选
- 作品详情查询：通过work_id关联查询

#### 高级分析查询
- 排名变化分析：比较不同日期的排名变化
- 分类对比分析：比较不同类型作品的表现
- 趋势分析：分析作品在一段时间内的表现趋势

### 维护建议

1. **定期清理**: 清理过期的历史数据，保持表的大小在合理范围内
2. **监控告警**: 建立查询性能和数据质量的监控体系
3. **备份策略**: 制定定期备份和恢复计划
4. **性能调优**: 根据实际使用情况进行索引和查询优化