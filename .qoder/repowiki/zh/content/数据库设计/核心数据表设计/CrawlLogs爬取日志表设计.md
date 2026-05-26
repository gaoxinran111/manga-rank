# CrawlLogs爬取日志表设计

<cite>
**本文引用的文件**
- [schema.sql](file://backend/src/db/schema.sql)
- [main.py](file://crawler/main.py)
- [db.py](file://crawler/db.py)
- [processor.py](file://crawler/processor.py)
- [rank_engine.py](file://crawler/rank_engine.py)
- [hongguo.py](file://crawler/scrapers/hongguo.py)
- [index.ts](file://backend/src/index.ts)
- [rankings.ts](file://backend/src/routes/rankings.ts)
- [serverless.yml](file://deploy/serverless.yml)
- [docker-compose.yml](file://docker-compose.yml)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构概览](#架构概览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介

CrawlLogs是漫剧排行榜系统中的关键运维可观测性组件，专门用于记录爬虫系统的运行状态和性能指标。该表的设计体现了现代数据驱动运维的核心理念，通过结构化的日志记录为系统监控、告警和故障排查提供了坚实的数据基础。

本设计文档将深入解析CrawlLogs表的字段设计理念、数据流架构、监控告警策略，以及在系统运维和质量保证中的重要作用。同时提供日志查询和分析的最佳实践，包括任务成功率统计、性能趋势分析和故障排查的SQL查询模式。

## 项目结构

漫剧排行榜系统采用前后端分离的微服务架构，主要由以下核心组件组成：

```mermaid
graph TB
subgraph "前端层"
FE[Next.js 前端应用]
end
subgraph "后端层"
API[Express API 服务]
ROUTES[路由模块]
DB[(MySQL 数据库)]
end
subgraph "爬虫层"
CRAWLER[爬虫调度器]
SCRAPER[数据抓取器]
PROC[数据处理器]
RANK[排名引擎]
end
subgraph "基础设施"
SCF[腾讯云 SCF]
TIMER[定时触发器]
MYSQL[MySQL 8.0]
end
FE --> API
API --> ROUTES
ROUTES --> DB
SCF --> CRAWLER
CRAWLER --> SCRAPER
CRAWLER --> PROC
CRAWLER --> RANK
CRAWLER --> DB
API --> DB
SCF --> TIMER
```

**图表来源**
- [serverless.yml:8-29](file://deploy/serverless.yml#L8-L29)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)

**章节来源**
- [serverless.yml:1-56](file://deploy/serverless.yml#L1-L56)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)

## 核心组件

### CrawlLogs表结构设计

CrawlLogs表作为运维可观测性的核心数据存储，采用了精心设计的字段结构来满足监控和分析需求：

| 字段名 | 类型 | 约束 | 描述 | 监控价值 |
|--------|------|------|------|----------|
| id | BIGINT | PRIMARY KEY, AUTO_INCREMENT | 主键标识 | 唯一记录标识 |
| run_date | DATE | NOT NULL | 执行日期 | 时间维度聚合 |
| platform | VARCHAR(20) | NOT NULL | 平台标识 | 多源数据区分 |
| status | ENUM | NOT NULL | 执行状态 | 成功/部分/失败 |
| item_count | INT | NOT NULL DEFAULT 0 | 处理条目数 | 业务量度量 |
| duration_ms | INT | NOT NULL DEFAULT 0 | 执行耗时(ms) | 性能监控 |
| message | TEXT | NULL | 异常信息 | 故障诊断 |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | 记录时间戳 | 数据时效 |

**章节来源**
- [schema.sql:96-106](file://backend/src/db/schema.sql#L96-L106)

### 爬虫执行流水线

爬虫系统采用端到端的执行流水线，确保每个环节的状态都被完整记录：

```mermaid
sequenceDiagram
participant Timer as 定时触发器
participant Handler as SCF处理器
participant Pipeline as 执行流水线
participant Scraper as 数据抓取器
participant Processor as 数据处理器
participant RankEngine as 排名引擎
participant DB as 数据库
participant Log as CrawlLogs
Timer->>Handler : 定时触发
Handler->>Pipeline : run_pipeline()
Pipeline->>Pipeline : 记录开始时间
Pipeline->>Scraper : 抓取榜单数据
Scraper->>Processor : 清洗处理数据
Processor->>RankEngine : 计算排名
RankEngine->>DB : 写入结果
Pipeline->>Log : 记录执行状态
Log->>DB : 插入日志记录
Pipeline->>Handler : 返回执行结果
Handler-->>Timer : 完成执行
```

**图表来源**
- [main.py:18-44](file://crawler/main.py#L18-L44)
- [main.py:46-60](file://crawler/main.py#L46-L60)

**章节来源**
- [main.py:18-44](file://crawler/main.py#L18-L44)
- [main.py:46-60](file://crawler/main.py#L46-L60)

## 架构概览

### 数据流架构

CrawlLogs表在整个数据生态系统中扮演着关键角色，连接着数据采集、处理和展示的各个环节：

```mermaid
flowchart TD
Start([爬虫执行开始]) --> Init["初始化执行参数<br/>记录开始时间"]
Init --> Scrape["抓取平台数据"]
Scrape --> Process["数据清洗处理"]
Process --> Rank["计算榜单排名"]
Rank --> WriteDB["写入数据库"]
WriteDB --> CalcMetrics["计算性能指标"]
CalcMetrics --> LogRun["记录CrawlLogs"]
LogRun --> StatusCheck{"执行状态"}
StatusCheck --> |成功| Success["标记success"]
StatusCheck --> |部分| Partial["标记partial"]
StatusCheck --> |失败| Failed["标记failed"]
Success --> End([执行完成])
Partial --> End
Failed --> End
```

**图表来源**
- [main.py:18-44](file://crawler/main.py#L18-L44)
- [processor.py:15-85](file://crawler/processor.py#L15-L85)
- [rank_engine.py:26-55](file://crawler/rank_engine.py#L26-L55)

### 监控告警架构

基于CrawlLogs表的监控告警体系设计：

```mermaid
graph LR
subgraph "数据收集层"
CrawlLogs[CrawlLogs表]
Metrics[性能指标]
end
subgraph "监控层"
SLA[SLA监控]
Perf[性能监控]
Alert[告警规则]
end
subgraph "告警通知"
Email[邮件告警]
Webhook[Webhook通知]
Ops[运维平台]
end
CrawlLogs --> SLA
CrawlLogs --> Perf
Metrics --> Alert
SLA --> Alert
Perf --> Alert
Alert --> Email
Alert --> Webhook
Alert --> Ops
```

## 详细组件分析

### 字段设计深度解析

#### run_date字段
- **时间粒度**：按日聚合，便于趋势分析和报表生成
- **索引优化**：建立独立索引支持高效的时间范围查询
- **业务价值**：支撑日度KPI统计和同比环比分析

#### platform字段
- **多源支持**：支持不同数据源的统一管理
- **扩展性**：预留其他平台接入的空间
- **隔离性**：便于按平台维度进行独立监控

#### status字段
- **状态枚举**：success/partial/failed三种状态
- **告警阈值**：可直接设置告警阈值
- **统计口径**：支持成功率计算和趋势分析

#### item_count字段
- **业务量度量**：反映数据采集规模
- **容量规划**：支撑资源使用预测
- **成本控制**：帮助评估数据采集成本

#### duration_ms字段
- **性能监控**：实时监控执行效率
- **容量预警**：异常增长及时发现
- **优化依据**：为性能优化提供数据支撑

#### message字段
- **异常记录**：完整记录错误堆栈
- **调试支持**：提供详细的故障信息
- **合规要求**：满足审计和追溯需求

**章节来源**
- [schema.sql:96-106](file://backend/src/db/schema.sql#L96-L106)
- [main.py:46-60](file://crawler/main.py#L46-L60)

### 数据处理流程

#### 异常处理机制

```mermaid
flowchart TD
TryBlock["try: 执行爬取流水线"] --> Success["执行成功"]
TryBlock --> |异常| CatchBlock["except: 捕获异常"]
CatchBlock --> SetFailed["设置status=failed"]
CatchBlock --> SetMessage["记录异常信息"]
SetFailed --> FinallyBlock["finally: 计算耗时"]
SetMessage --> FinallyBlock
Success --> FinallyBlock
FinallyBlock --> LogCall["调用_log_run()"]
LogCall --> InsertDB["插入CrawlLogs记录"]
InsertDB --> End["结束"]
```

**图表来源**
- [main.py:25-44](file://crawler/main.py#L25-L44)
- [main.py:46-60](file://crawler/main.py#L46-L60)

#### 数据库事务管理

```mermaid
sequenceDiagram
participant Main as 主程序
participant Tx as 事务管理器
participant Cursor as 游标
participant MySQL as MySQL服务器
Main->>Tx : transaction()上下文管理
Tx->>MySQL : 建立数据库连接
Main->>Cursor : 获取游标
Main->>Cursor : 执行INSERT语句
Cursor->>MySQL : 发送SQL请求
MySQL-->>Cursor : 返回执行结果
Cursor-->>Main : 返回影响行数
Main->>Tx : 正常退出
Tx->>MySQL : 提交事务
Tx->>MySQL : 关闭连接
```

**图表来源**
- [db.py:28-40](file://crawler/db.py#L28-L40)

**章节来源**
- [main.py:25-44](file://crawler/main.py#L25-L44)
- [db.py:28-40](file://crawler/db.py#L28-L40)

### 查询和分析最佳实践

#### 任务成功率统计

```sql
-- 日度成功率统计
SELECT 
    run_date,
    COUNT(*) as total_runs,
    SUM(CASE WHEN status='success' THEN 1 ELSE 0 END) as success_count,
    ROUND(
        SUM(CASE WHEN status='success' THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 
        2
    ) as success_rate
FROM crawl_logs 
WHERE run_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
GROUP BY run_date
ORDER BY run_date DESC;

-- 平台维度成功率
SELECT 
    platform,
    status,
    COUNT(*) as count,
    ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (PARTITION BY platform), 2) as percentage
FROM crawl_logs 
WHERE run_date = CURDATE()
GROUP BY platform, status
ORDER BY platform, count DESC;
```

#### 性能趋势分析

```sql
-- 执行时长趋势分析
SELECT 
    run_date,
    AVG(duration_ms) as avg_duration,
    MIN(duration_ms) as min_duration,
    MAX(duration_ms) as max_duration,
    STDDEV(duration_ms) as std_duration
FROM crawl_logs 
WHERE run_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
GROUP BY run_date
ORDER BY run_date;

-- 处理量趋势分析
SELECT 
    run_date,
    AVG(item_count) as avg_items,
    SUM(item_count) as total_items,
    MAX(item_count) as max_items
FROM crawl_logs 
WHERE run_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
GROUP BY run_date
ORDER BY run_date;
```

#### 故障排查SQL模式

```sql
-- 最近异常记录查询
SELECT 
    run_date,
    platform,
    status,
    item_count,
    duration_ms,
    LEFT(message, 200) as brief_message,
    created_at
FROM crawl_logs 
WHERE status != 'success' 
    AND run_date >= CURDATE()
ORDER BY created_at DESC;

-- 异常类型统计
SELECT 
    status,
    platform,
    COUNT(*) as frequency,
    AVG(duration_ms) as avg_duration,
    MAX(duration_ms) as max_duration
FROM crawl_logs 
WHERE status != 'success'
GROUP BY status, platform
ORDER BY frequency DESC;
```

**章节来源**
- [schema.sql:96-106](file://backend/src/db/schema.sql#L96-L106)

## 依赖分析

### 组件耦合关系

```mermaid
graph TB
subgraph "爬虫层"
Main[main.py]
DB[db.py]
Proc[processor.py]
Rank[rank_engine.py]
Hongguo[hongguo.py]
end
subgraph "后端层"
Index[index.ts]
Rankings[rankings.ts]
Pool[db/pool.ts]
end
subgraph "数据库层"
Schema[schema.sql]
CrawlLogs[crawl_logs表]
Works[works表]
Snapshots[daily_snapshots表]
History[rank_history表]
end
Main --> DB
Main --> Proc
Main --> Rank
Proc --> Hongguo
Rank --> DB
Index --> Rankings
Rankings --> Pool
DB --> Schema
Schema --> CrawlLogs
Schema --> Works
Schema --> Snapshots
Schema --> History
```

**图表来源**
- [main.py:12-15](file://crawler/main.py#L12-L15)
- [processor.py:11-12](file://crawler/processor.py#L11-L12)
- [rank_engine.py:19](file://crawler/rank_engine.py#L19)
- [rankings.ts:2](file://backend/src/routes/rankings.ts#L2)

### 外部依赖

- **腾讯云 SCF**: 提供无服务器计算环境和定时触发
- **MySQL 8.0**: 支持utf8mb4字符集和InnoDB引擎
- **Express.js**: 提供RESTful API服务
- **Next.js**: 构建现代化前端应用

**章节来源**
- [serverless.yml:8-29](file://deploy/serverless.yml#L8-L29)
- [docker-compose.yml:1-28](file://docker-compose.yml#L1-L28)

## 性能考虑

### 存储优化

- **索引策略**: 在run_date上建立索引以支持时间范围查询
- **字符集选择**: 使用utf8mb4支持完整的Unicode字符
- **TEXT字段限制**: message字段限制长度避免过大记录
- **ENUM优化**: 使用枚举类型减少存储空间

### 查询性能

- **分区策略**: 可考虑按时间对CrawlLogs表进行分区
- **缓存策略**: 对常用查询结果进行缓存
- **批量操作**: 支持批量插入和查询优化

### 监控性能

- **采样率**: 对高频查询进行采样监控
- **慢查询追踪**: 记录执行时间超过阈值的查询
- **资源使用**: 监控数据库连接池使用情况

## 故障排查指南

### 常见问题诊断

#### 爬取失败排查

```sql
-- 查看最近失败记录
SELECT 
    run_date,
    platform,
    status,
    duration_ms,
    LENGTH(message) as message_length
FROM crawl_logs 
WHERE status = 'failed' 
    AND run_date >= CURDATE()
ORDER BY created_at DESC
LIMIT 10;
```

#### 性能异常检测

```sql
-- 检测异常增长的执行时间
WITH daily_stats AS (
    SELECT 
        run_date,
        AVG(duration_ms) as avg_duration,
        STDDEV(duration_ms) as std_duration
    FROM crawl_logs 
    WHERE run_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
    GROUP BY run_date
)
SELECT 
    run_date,
    avg_duration,
    CASE 
        WHEN avg_duration > (SELECT AVG(avg_duration) FROM daily_stats) + 2*STDDEV(avg_duration) 
        THEN '异常高'
        ELSE '正常'
    END as status
FROM daily_stats
ORDER BY run_date DESC;
```

#### 数据完整性检查

```sql
-- 检查日度数据完整性
SELECT 
    run_date,
    COUNT(*) as record_count,
    COUNT(DISTINCT platform) as platform_count
FROM crawl_logs 
WHERE run_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
GROUP BY run_date
HAVING COUNT(*) != COUNT(DISTINCT platform)
ORDER BY run_date DESC;
```

### 调试技巧

1. **日志级别**: 根据严重程度设置不同的日志级别
2. **采样记录**: 对高频操作进行采样记录
3. **时间窗口**: 使用固定时间窗口进行问题复现
4. **对比分析**: 对比正常和异常时间段的数据特征

**章节来源**
- [main.py:25-44](file://crawler/main.py#L25-L44)
- [db.py:28-40](file://crawler/db.py#L28-L40)

## 结论

CrawlLogs表作为漫剧排行榜系统运维可观测性的核心组件，通过精心设计的字段结构和完整的数据流架构，为系统的稳定运行提供了强有力的技术支撑。

该设计体现了以下核心价值：
- **全面监控**: 覆盖爬虫执行的各个关键环节
- **快速定位**: 通过结构化日志快速定位问题
- **智能告警**: 基于状态和性能指标的自动化告警
- **持续改进**: 通过数据分析驱动系统优化

建议在实际部署中结合具体的业务场景，进一步完善监控告警策略，优化查询性能，并建立完善的日志保留和清理机制。

## 附录

### 部署配置要点

#### 腾讯云 SCF配置
- **运行时**: Python 3.9
- **内存**: 256MB
- **超时**: 300秒
- **定时触发**: 每日02:00 UTC

#### 数据库配置
- **字符集**: utf8mb4_unicode_ci
- **引擎**: InnoDB
- **索引**: run_date字段建立索引

### 维护建议

1. **定期清理**: 建议保留3-6个月的日志数据
2. **备份策略**: 确保CrawlLogs表的定期备份
3. **监控告警**: 设置合理的告警阈值和通知机制
4. **性能优化**: 定期分析查询性能并优化索引