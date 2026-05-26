# Works作品表设计

<cite>
**本文档引用的文件**
- [schema.sql](file://backend/src/db/schema.sql)
- [rank_engine.py](file://crawler/rank_engine.py)
- [rankings.ts](file://backend/src/routes/rankings.ts)
- [works.ts](file://backend/src/routes/works.ts)
- [trends.ts](file://backend/src/routes/trends.ts)
- [seed_mock.py](file://crawler/seed_mock.py)
- [processor.py](file://crawler/processor.py)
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

本设计文档深入解析Works作品表的完整设计方案，这是一个面向漫剧排行榜系统的数据库核心表。该表采用腾讯云TDSQL-C (MySQL 8.0兼容)实现，使用utf8mb4字符集和InnoDB引擎，专门设计用于存储和管理动漫作品的元数据、状态信息和实时榜单数据。

系统通过爬虫引擎定期抓取各平台数据，经过评分算法计算后更新作品状态，并维护完整的榜单历史记录。Works表作为整个系统的核心数据载体，承载着作品的基本信息、分类属性、状态管理和统计分析所需的所有关键字段。

## 项目结构

漫剧排行榜系统采用前后端分离架构，数据库层位于后端服务中，通过Express.js提供RESTful API接口。整体项目结构清晰，模块职责明确：

```mermaid
graph TB
subgraph "前端应用"
FE[Next.js 应用]
Components[React 组件]
end
subgraph "后端服务"
API[Express.js API]
Routes[路由层]
DB[(MySQL 数据库)]
end
subgraph "爬虫系统"
Crawler[爬虫引擎]
Processor[数据处理器]
RankEngine[榜单引擎]
end
FE --> API
API --> Routes
Routes --> DB
Crawler --> DB
Processor --> DB
RankEngine --> DB
```

**图表来源**
- [index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

**章节来源**
- [index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

## 核心组件

### 数据库表结构概述

Works作品表是整个系统的核心，包含以下关键特性：

- **主键设计**: 使用自增INT类型的id作为主键，提供高效的行定位能力
- **联合唯一约束**: source_platform + source_id确保跨平台数据去重
- **索引优化**: 多个业务相关索引支持高频查询场景
- **时间戳管理**: 自动化的创建和更新时间跟踪

### 字段设计矩阵

| 字段名 | 数据类型 | 约束条件 | 描述 | 技术考量 |
|--------|----------|----------|------|----------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | 主键ID | 高效行定位，适合JOIN操作 |
| source_id | VARCHAR(64) | NOT NULL | 来源平台内部ID | 支持多平台唯一标识 |
| source_platform | VARCHAR(20) | NOT NULL, DEFAULT 'hongguo' | 平台标识 | 联合唯一约束基础 |
| title | VARCHAR(255) | NOT NULL | 作品标题 | UTF8MB4支持表情符号 |
| cover_url | TEXT | NULL | 封面图片URL | 支持长URL存储 |
| category | ENUM('real','2d','3d') | NOT NULL, DEFAULT 'real' | 作品分类 | 枚举优化存储空间 |
| episode_count | INT | NOT NULL, DEFAULT 0 | 总集数 | 数值型便于比较 |
| update_status | VARCHAR(20) | NOT NULL, DEFAULT '连载中' | 更新状态 | 文本描述状态 |
| first_on_list | DATE | NULL | 首次上榜日期 | 统计分析起点 |
| last_on_list | DATE | NULL | 最近一次上榜日期 | 连续性追踪 |
| consecutive_days | INT | NOT NULL, DEFAULT 0 | 当前连续在榜天数 | 稳定性指标 |
| total_days | INT | NOT NULL, DEFAULT 0 | 历史累计在榜天数 | 生命周期统计 |
| current_rank | INT | NULL | 当前总榜排名 | 实时榜单位置 |
| current_score | DECIMAL(10,2) | NOT NULL, DEFAULT 0 | 当前综合得分 | 精确分数计算 |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 创建时间 | 自动时间戳 |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 更新时间 | 自动更新 |

**章节来源**
- [schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)

## 架构概览

系统采用三层架构设计，从数据采集到展示的完整流程如下：

```mermaid
sequenceDiagram
participant Crawler as 爬虫引擎
participant Processor as 数据处理器
participant Engine as 榜单引擎
participant DB as MySQL数据库
participant API as API服务
participant Frontend as 前端应用
Crawler->>DB : 抓取平台数据
Processor->>DB : 清洗和标准化数据
Engine->>DB : 计算综合评分
Engine->>DB : 更新作品状态
Engine->>DB : 写入榜单历史
API->>DB : 查询作品详情
API->>DB : 获取榜单数据
Frontend->>API : 请求数据
API-->>Frontend : 返回JSON响应
```

**图表来源**
- [rank_engine.py:25-55](file://crawler/rank_engine.py#L25-L55)
- [processor.py:71-85](file://crawler/processor.py#L71-L85)
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)

## 详细组件分析

### 主键ID设计理念

Works表采用自增INT类型的主键设计，这一选择基于以下技术考量：

- **性能优势**: INT主键在所有索引中都具有最佳的查询性能
- **内存效率**: 相比VARCHAR类型，INT占用更少的存储空间
- **JOIN优化**: 自增主键天然有序，有利于外键关联的性能
- **范围查询**: 支持高效的范围扫描和分页查询

```mermaid
classDiagram
class Works {
+int id
+string source_id
+string source_platform
+string title
+string cover_url
+string category
+int episode_count
+string update_status
+date first_on_list
+date last_on_list
+int consecutive_days
+int total_days
+int current_rank
+decimal current_score
+timestamp created_at
+timestamp updated_at
}
class UniqueConstraint {
+uk_source(source_platform, source_id)
}
class Indexes {
+idx_category(category)
+idx_rank(current_rank)
+idx_score(current_score DESC)
}
Works --> UniqueConstraint : "联合唯一约束"
Works --> Indexes : "多字段索引"
```

**图表来源**
- [schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)

### 联合唯一约束设计

source_platform和source_id的联合唯一约束是数据去重的核心机制：

```mermaid
flowchart TD
Start([新作品入库]) --> CheckPlatform["检查 source_platform"]
CheckPlatform --> CheckSourceId["检查 source_id"]
CheckSourceId --> QueryDB["查询唯一索引"]
QueryDB --> Exists{"是否已存在?"}
Exists --> |是| SkipInsert["跳过插入"]
Exists --> |否| InsertRecord["插入新记录"]
SkipInsert --> End([结束])
InsertRecord --> End
```

**图表来源**
- [schema.sql](file://backend/src/db/schema.sql#L33)

这种设计确保了：
- **跨平台去重**: 不同平台相同作品不会重复存储
- **数据一致性**: 避免了重复数据导致的统计偏差
- **扩展性**: 支持新增更多内容平台

**章节来源**
- [schema.sql](file://backend/src/db/schema.sql#L33)

### 标题和封面URL存储策略

标题和封面URL采用不同的存储策略以满足不同需求：

- **标题存储**: 使用VARCHAR(255)，支持UTF8MB4字符集，能够正确存储中文、英文和表情符号
- **封面URL**: 使用TEXT类型，支持超长URL字符串，适应各种CDN和图片服务的URL格式

这种设计考虑了：
- **字符集兼容**: UTF8MB4确保表情符号和特殊字符的正确显示
- **URL长度**: TEXT类型可容纳各种平台的长URL
- **性能平衡**: 标题长度有限制，封面URL可能很长但不常用作查询条件

### 分类字段枚举设计

category字段采用ENUM类型，包含以下枚举值：
- 'real': 真人剧
- '2d': 二维动画
- '3d': 三维动画

```mermaid
stateDiagram-v2
[*] --> Real : "real"
[*] --> D2 : "2d"
[*] --> D3 : "3d"
Real --> Real : "保持不变"
D2 --> D2 : "保持不变"
D3 --> D3 : "保持不变"
Real --> D2 : "更新为2D"
D2 --> D3 : "更新为3D"
D3 --> Real : "更新为真人"
```

**图表来源**
- [schema.sql](file://backend/src/db/schema.sql#L22)

枚举设计的优势：
- **存储优化**: ENUM在存储上比VARCHAR更高效
- **完整性**: 限制了可能的值，确保数据质量
- **查询优化**: MySQL可以对ENUM进行优化处理

**章节来源**
- [schema.sql](file://backend/src/db/schema.sql#L22)

### 索引优化策略

Works表建立了多个业务相关的索引以支持高频查询：

```mermaid
graph LR
subgraph "查询场景"
CategoryQuery["按分类查询"]
RankQuery["按排名查询"]
ScoreQuery["按分数查询"]
DetailQuery["按ID详情查询"]
end
subgraph "索引设计"
CategoryIndex["idx_category(category)"]
RankIndex["idx_rank(current_rank)"]
ScoreIndex["idx_score(current_score DESC)"]
PrimaryKey["PRIMARY KEY(id)"]
end
CategoryQuery --> CategoryIndex
RankQuery --> RankIndex
ScoreQuery --> ScoreIndex
DetailQuery --> PrimaryKey
```

**图表来源**
- [schema.sql:34-36](file://backend/src/db/schema.sql#L34-L36)

索引设计原则：
- **查询频率**: 基于实际业务查询模式设计
- **覆盖查询**: 索引包含查询所需的全部字段
- **存储成本**: 平衡查询性能和存储开销

### 作品状态管理字段

episode_count和update_status字段协同工作，提供完整的作品状态管理：

- **episode_count**: 整数值，表示作品的总集数或章节数量
- **update_status**: 文本描述，标识作品的更新状态（如"连载中"、"已完结"）

这些字段支持：
- **内容完整性**: 确保作品信息的完整性
- **用户筛选**: 用户可以根据集数和状态筛选作品
- **统计分析**: 支持按状态和集数的统计分析

### 在榜统计分析字段

first_on_list、last_on_list、consecutive_days、total_days字段专门用于在榜统计分析：

```mermaid
flowchart TD
Start([作品进入榜单]) --> SetFirst["设置 first_on_list"]
SetFirst --> IncrementDays["increment total_days"]
IncrementDays --> UpdateConsecutive["consecutive_days += 1"]
UpdateConsecutive --> UpdateLast["设置 last_on_list"]
UpdateLast --> NextDay{"第二天继续在榜?"}
NextDay --> |是| UpdateConsecutive
NextDay --> |否| ResetConsecutive["consecutive_days = 0"]
ResetConsecutive --> UpdateLast
UpdateLast --> End([持续监控])
```

**图表来源**
- [rank_engine.py:94-104](file://crawler/rank_engine.py#L94-L104)

这些字段提供了：
- **生命周期追踪**: 完整记录作品在榜单上的表现
- **稳定性分析**: 通过连续天数评估作品的受欢迎程度
- **历史统计**: 累计天数反映作品的长期表现

### 实时榜单字段设计

current_rank和current_score字段直接支持实时榜单功能：

- **current_rank**: 当前总榜排名，未上榜时为NULL
- **current_score**: 当前综合得分，精确到小数点后两位

这两个字段的设计考虑：
- **实时性**: 直接反映最新的榜单状态
- **精度**: DECIMAL类型确保分数计算的准确性
- **NULL处理**: 未上榜作品的特殊标记

### 时间戳管理机制

created_at和updated_at字段实现了完整的生命周期管理：

```mermaid
stateDiagram-v2
[*] --> Created : "记录创建"
Created --> Updated : "数据更新"
Updated --> Updated : "多次更新"
Updated --> [*] : "数据删除"
note right of Created
created_at :
CURRENT_TIMESTAMP
end note
note right of Updated
updated_at :
CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
end note
```

**图表来源**
- [schema.sql:31-32](file://backend/src/db/schema.sql#L31-L32)

时间戳管理的优势：
- **自动化**: 数据库自动维护时间戳
- **审计**: 完整的数据变更历史
- **性能**: 减少了应用层的时间戳处理逻辑

**章节来源**
- [schema.sql:31-32](file://backend/src/db/schema.sql#L31-L32)

## 依赖关系分析

### 数据流依赖

Works表与其他表之间存在紧密的依赖关系：

```mermaid
erDiagram
WORKS {
int id PK
varchar source_id
varchar source_platform
varchar title
varchar cover_url
enum category
int episode_count
varchar update_status
date first_on_list
date last_on_list
int consecutive_days
int total_days
int current_rank
decimal current_score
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
TAGS {
int id PK
varchar name UK
}
WORK_TAGS {
int work_id PK
int tag_id PK
}
WORKS ||--o{ DAILY_SNAPSHOTS : "拥有"
WORKS ||--o{ RANK_HISTORY : "参与"
WORKS ||--o{ WORK_TAGS : "关联"
TAGS ||--o{ WORK_TAGS : "被关联"
```

**图表来源**
- [schema.sql:16-106](file://backend/src/db/schema.sql#L16-L106)

### API依赖关系

后端API服务对Works表的依赖关系：

```mermaid
sequenceDiagram
participant Client as 客户端
participant Rankings as 排行榜API
participant Works as 作品API
participant Trends as 趋势API
participant DB as 数据库
Client->>Rankings : GET /api/rankings
Rankings->>DB : 查询 rank_history JOIN works
DB-->>Rankings : 返回榜单数据
Rankings-->>Client : 榜单JSON
Client->>Works : GET /api/works/ : id
Works->>DB : 查询 works + tags + trends
DB-->>Works : 返回作品详情
Works-->>Client : 详情JSON
Client->>Trends : GET /api/trends
Trends->>DB : 查询趋势统计
DB-->>Trends : 返回趋势数据
Trends-->>Client : 趋势JSON
```

**图表来源**
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)
- [works.ts:9-35](file://backend/src/routes/works.ts#L9-L35)
- [trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)

**章节来源**
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)
- [works.ts:9-35](file://backend/src/routes/works.ts#L9-L35)
- [trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)

## 性能考虑

### 存储优化

- **数据类型选择**: ENUM用于category字段，DECIMAL用于分数，INT用于ID和计数器
- **字符集配置**: 使用utf8mb4支持完整的Unicode字符集
- **索引策略**: 针对高频查询建立专用索引

### 查询优化

- **复合索引**: uk_source联合索引支持去重查询
- **排序优化**: idx_rank和idx_score索引支持排行榜查询
- **范围查询**: idx_category索引支持分类过滤

### 批处理优化

爬虫系统采用批量处理策略：
- **批量插入**: 使用ON DUPLICATE KEY UPDATE减少查询次数
- **事务处理**: 使用事务确保数据一致性
- **连接池**: 后端使用连接池提高并发性能

## 故障排除指南

### 常见问题及解决方案

**数据重复问题**
- 检查source_platform和source_id组合是否唯一
- 验证uk_source索引是否存在且正常工作
- 查看是否有重复的平台ID映射

**查询性能问题**
- 确认相关索引是否被正确使用
- 检查查询语句是否包含不必要的字段
- 验证索引统计信息是否需要更新

**数据同步问题**
- 检查rank_engine.py的计算逻辑
- 验证daily_snapshots表的数据完整性
- 确认时间戳处理是否正确

**章节来源**
- [rank_engine.py:87-137](file://crawler/rank_engine.py#L87-L137)

## 结论

Works作品表设计充分体现了现代Web应用对高性能、高可用性和可扩展性的要求。通过精心设计的字段结构、索引策略和约束机制，该表能够有效支撑漫剧排行榜系统的各项功能需求。

主要设计亮点包括：
- **数据去重机制**: 通过联合唯一约束确保数据质量
- **实时性支持**: 通过current_rank和current_score字段实现实时榜单
- **统计分析能力**: 丰富的状态字段支持全面的统计分析
- **性能优化**: 合理的索引设计和数据类型选择
- **扩展性**: 支持多平台内容源和未来功能扩展

该设计为后续的功能扩展和性能优化奠定了坚实的基础，能够有效支撑系统的长期发展需求。