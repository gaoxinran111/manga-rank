# 趋势分析API

<cite>
**本文档引用的文件**
- [backend/src/routes/trends.ts](file://backend/src/routes/trends.ts)
- [backend/src/db/schema.sql](file://backend/src/db/schema.sql)
- [backend/src/db/pool.ts](file://backend/src/db/pool.ts)
- [backend/src/index.ts](file://backend/src/index.ts)
- [frontend/components/TrendPanel.tsx](file://frontend/components/TrendPanel.tsx)
- [frontend/lib/api.ts](file://frontend/lib/api.ts)
- [frontend/lib/mock.ts](file://frontend/lib/mock.ts)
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

漫剧排行榜项目的趋势分析API提供了三个核心功能模块：飙升榜、在榜最久作品统计和7日总播放走势分析。该API通过单一端点GET /api/trends返回综合性的趋势数据，帮助用户快速了解动漫作品的热度变化和市场表现。

本API基于MySQL数据库的每日快照表进行实时趋势分析，采用多维度指标评估作品表现，包括播放增量、增长率和持续在榜时长等关键指标。

## 项目结构

漫剧排行榜项目采用前后端分离架构，趋势分析API位于后端服务中，前端通过React组件展示趋势数据。

```mermaid
graph TB
subgraph "前端应用"
TP[TrendPanel.tsx]
API[api.ts]
MOCK[mock.ts]
end
subgraph "后端服务"
APP[index.ts]
TRENDS[trends.ts]
DB[(MySQL数据库)]
end
subgraph "数据库表"
WORKS[works表]
SNAP[daily_snapshots表]
RANK[rank_history表]
end
TP --> API
API --> APP
APP --> TRENDS
TRENDS --> DB
DB --> WORKS
DB --> SNAP
DB --> RANK
```

**图表来源**
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/routes/trends.ts:1-48](file://backend/src/routes/trends.ts#L1-L48)
- [backend/src/db/schema.sql:15-107](file://backend/src/db/schema.sql#L15-L107)

**章节来源**
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/routes/trends.ts:1-48](file://backend/src/routes/trends.ts#L1-L48)
- [backend/src/db/schema.sql:15-107](file://backend/src/db/schema.sql#L15-L107)

## 核心组件

趋势分析API由三个主要查询组成，每个查询针对不同的业务场景：

### 1. 飙升榜查询
- **目的**：识别播放量增长最快的Top 10作品
- **算法**：基于play_delta字段降序排列
- **计算**：增长率为play_delta/(play_count-play_delta)*100

### 2. 在榜最久查询  
- **目的**：统计持续在榜时间最长的作品
- **算法**：基于consecutive_days字段降序排列
- **筛选**：仅包含current_rank不为空的作品

### 3. 7日总播放走势查询
- **目的**：展示过去7天的总播放量趋势
- **范围**：DATE_SUB(CURDATE(), INTERVAL 7 DAY)到当前日期
- **聚合**：按日期分组求和play_delta

**章节来源**
- [backend/src/routes/trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)

## 架构概览

趋势分析API采用Express.js框架构建，通过数据库连接池提供高效的数据访问。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Express as "Express应用"
participant Trends as "趋势路由"
participant Pool as "数据库连接池"
participant MySQL as "MySQL数据库"
Client->>Express : GET /api/trends
Express->>Trends : 路由匹配
Trends->>Pool : 获取数据库连接
Pool->>MySQL : 执行查询1飙升榜
MySQL-->>Trends : 返回飙升榜数据
Trends->>Pool : 执行查询2在榜最久
MySQL-->>Trends : 返回在榜最久数据
Trends->>Pool : 执行查询37日走势
MySQL-->>Trends : 返回7日走势数据
Trends-->>Express : 组合响应数据
Express-->>Client : JSON响应
Note over Client,MySQL : 单次请求获取所有趋势数据
```

**图表来源**
- [backend/src/routes/trends.ts:10-41](file://backend/src/routes/trends.ts#L10-L41)
- [backend/src/db/pool.ts:21-24](file://backend/src/db/pool.ts#L21-L24)

## 详细组件分析

### 数据模型设计

趋势分析API依赖于精心设计的数据库模式，特别是daily_snapshots表存储了关键的趋势数据。

```mermaid
erDiagram
WORKS {
int id PK
varchar title
enum category
int consecutive_days
int current_rank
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
}
WORKS ||--o{ DAILY_SNAPSHOTS : "包含"
WORKS ||--o{ RANK_HISTORY : "包含"
```

**图表来源**
- [backend/src/db/schema.sql:16-91](file://backend/src/db/schema.sql#L16-L91)

### 查询执行流程

趋势分析API的查询执行遵循严格的顺序和逻辑：

```mermaid
flowchart TD
Start([开始请求]) --> GetPool["获取数据库连接池"]
GetPool --> Query1["飙升榜查询<br/>按play_delta降序"]
Query1 --> Query2["在榜最久查询<br/>按consecutive_days降序"]
Query2 --> Query3["7日走势查询<br/>按日期分组聚合"]
Query3 --> Combine["组合响应数据"]
Combine --> End([返回JSON响应])
Query1 --> ValidateDate["验证最新快照日期"]
Query2 --> FilterRank["过滤有排名的作品"]
Query3 --> DateRange["7天日期范围"]
```

**图表来源**
- [backend/src/routes/trends.ts:14-39](file://backend/src/routes/trends.ts#L14-L39)

### 响应数据结构

API返回统一的JSON响应格式，包含三个主要部分：

| 字段名 | 类型 | 描述 | 示例值 |
|--------|------|------|--------|
| trending | Array | 飙升榜Top 10作品列表 | [] |
| longest | Array | 在榜最久Top 10作品列表 | [] |
| series | Array | 7日总播放量时间序列 | [] |

#### trending数组项结构
- id: 作品ID
- title: 作品标题  
- category: 作品分类
- cover_url: 封面URL
- play_delta: 播放增量
- growth_pct: 增长率百分比

#### longest数组项结构
- id: 作品ID
- title: 作品标题
- category: 作品分类  
- consecutive_days: 连续在榜天数

#### series数组项结构
- date: 日期字符串
- plays: 当日总播放量

**章节来源**
- [backend/src/routes/trends.ts:15-39](file://backend/src/routes/trends.ts#L15-L39)
- [backend/src/db/schema.sql:60-74](file://backend/src/db/schema.sql#L60-L74)

### 数据聚合逻辑

趋势分析API实现了三种不同的数据聚合策略：

#### 1. 飙升榜聚合
- **基础数据**：使用daily_snapshots表的最新快照
- **排序规则**：play_delta字段降序排列
- **增长率计算**：play_delta/(play_count-play_delta)*100
- **限制条件**：仅返回Top 10

#### 2. 在榜最久统计  
- **基础数据**：使用works表的current_rank字段
- **筛选条件**：current_rank IS NOT NULL
- **排序规则**：consecutive_days降序
- **限制条件**：仅返回Top 10

#### 3. 7日走势聚合
- **时间范围**：最近7天（包含当天）
- **聚合函数**：SUM(play_delta)
- **分组策略**：按snapshot_date分组
- **排序规则**：按日期升序排列

**章节来源**
- [backend/src/routes/trends.ts:14-39](file://backend/src/routes/trends.ts#L14-L39)

## 依赖关系分析

趋势分析API的依赖关系清晰明确，遵循单一职责原则：

```mermaid
graph LR
subgraph "外部依赖"
EXPR[Express.js]
MYSQL[mysql2/promise]
DOTENV[dotenv]
end
subgraph "内部模块"
ROUTES[routes/trends.ts]
POOL[db/pool.ts]
SCHEMA[db/schema.sql]
INDEX[index.ts]
end
EXPR --> ROUTES
ROUTES --> POOL
POOL --> MYSQL
POOL --> DOTENV
INDEX --> ROUTES
ROUTES --> SCHEMA
```

**图表来源**
- [backend/src/routes/trends.ts:4-5](file://backend/src/routes/trends.ts#L4-L5)
- [backend/src/db/pool.ts:1-2](file://backend/src/db/pool.ts#L1-L2)
- [backend/src/index.ts:6-9](file://backend/src/index.ts#L6-L9)

### 外部依赖分析

- **Express.js**: 提供Web服务器框架和路由管理
- **mysql2/promise**: MySQL数据库驱动，支持Promise异步操作
- **dotenv**: 环境变量管理，支持配置外部化

### 内部模块耦合

- trends路由模块独立性强，仅依赖数据库连接池
- 数据库连接池提供单一实例，避免连接泄漏
- schema定义了清晰的数据模型边界

**章节来源**
- [backend/src/db/pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)
- [backend/src/routes/trends.ts:4-5](file://backend/src/routes/trends.ts#L4-L5)

## 性能考虑

### 数据库优化策略

1. **索引优化**
   - daily_snapshots表对snapshot_date建立索引，支持快速日期查询
   - works表对current_rank建立索引，加速在榜作品筛选
   - 复合索引idx_date_rank支持日期和排名的联合查询

2. **查询优化**
   - 使用LIMIT 10限制结果集大小
   - 通过子查询获取最新快照日期，避免全表扫描
   - 合理使用UNIQUE约束防止重复数据

3. **连接池配置**
   - connectionLimit: 5，控制并发连接数
   - enableKeepAlive: 防止SCF实例复用导致的连接累积
   - keepAliveInitialDelay: 10秒延迟，确保连接有效性

### 前端性能优化

前端组件通过Mock数据实现快速原型开发，实际部署时可直接替换为真实API调用。

**章节来源**
- [backend/src/db/schema.sql:70-73](file://backend/src/db/schema.sql#L70-L73)
- [backend/src/db/pool.ts:4-17](file://backend/src/db/pool.ts#L4-L17)

## 故障排除指南

### 常见问题及解决方案

#### 1. 数据库连接失败
**症状**：API返回500错误，日志显示连接异常
**原因**：环境变量配置错误或数据库服务不可用
**解决方案**：
- 检查DB_HOST、DB_PORT、DB_USER、DB_PASS环境变量
- 验证数据库服务状态和网络连通性
- 确认数据库名称和字符集设置正确

#### 2. 查询超时
**症状**：API响应缓慢或超时
**原因**：数据库查询复杂度高或索引缺失
**解决方案**：
- 检查查询执行计划
- 确认相关索引存在且有效
- 考虑添加适当的查询限制

#### 3. 数据不一致
**症状**：飙升榜和在榜最久数据不匹配
**原因**：数据同步延迟或快照不完整
**解决方案**：
- 检查数据采集流程是否正常
- 验证daily_snapshots表的完整性
- 确认works表的current_rank字段更新

**章节来源**
- [backend/src/db/pool.ts:21-24](file://backend/src/db/pool.ts#L21-L24)
- [backend/src/index.ts:22-26](file://backend/src/index.ts#L22-L26)

## 结论

漫剧排行榜项目的趋势分析API设计合理，实现了高效的多维度趋势分析功能。通过单一端点提供综合性的趋势数据，满足了用户对动漫作品热度变化的多样化需求。

该API的主要优势包括：
- **数据完整性**：基于完整的每日快照数据，确保趋势分析的准确性
- **查询效率**：通过合理的索引设计和查询优化，保证响应性能
- **扩展性强**：模块化的架构设计便于后续功能扩展
- **维护友好**：清晰的代码结构和完善的错误处理机制

未来可以考虑的功能增强：
- 支持自定义时间范围查询
- 添加更多指标如点赞率、评论增长率等
- 实现缓存机制提升高频访问性能
- 提供更丰富的数据可视化选项

## 附录

### API调用示例

#### 基本调用
```bash
curl -X GET "https://your-api-base.com/api/trends"
```

#### 响应示例
```json
{
  "trending": [
    {
      "id": 1,
      "title": "霸道总裁爱上我",
      "category": "real",
      "cover_url": "",
      "play_delta": 1500,
      "growth_pct": 320.0
    }
  ],
  "longest": [
    {
      "id": 5,
      "title": "一念永恒", 
      "category": "2d",
      "consecutive_days": 127
    }
  ],
  "series": [
    {
      "date": "2024-01-01",
      "plays": 12000
    },
    {
      "date": "2024-01-02", 
      "plays": 15000
    }
  ]
}
```

### 业务含义解读

#### 飙升榜解读
- **高增长作品**：growth_pct > 200通常表示作品出现爆发式增长
- **稳定增长作品**：growth_pct 100-200表示持续稳定的增长趋势
- **正常波动**：growth_pct 0-100表示正常的市场波动

#### 在榜最久解读
- **头部作品**：consecutive_days > 100表示长期受欢迎的热门作品
- **稳定作品**：consecutive_days 30-100表示稳定的受众基础
- **新晋作品**：consecutive_days < 30表示刚进入市场的作品

#### 7日走势解读
- **上升趋势**：整体呈上升趋势表示市场热度持续增加
- **下降趋势**：整体呈下降趋势表示作品热度正在消退
- **震荡趋势**：波动较大表示市场反应不稳定

### 数据可视化建议

#### 飆升榜展示
- 使用柱状图展示Top 10作品的增长率
- 颜色编码区分不同作品分类
- 添加排名标识突出作品位置

#### 7日走势展示
- 使用折线图展示7天总播放量变化
- 添加平均线辅助判断趋势
- 使用渐变色填充区域增强视觉效果

#### 在榜最久展示
- 使用条形图展示连续在榜天数
- 按时间长度分组显示不同区间
- 添加分类标签便于对比分析