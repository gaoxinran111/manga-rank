# 作品详情API

<cite>
**本文档引用的文件**
- [backend/src/routes/works.ts](file://backend/src/routes/works.ts)
- [backend/src/db/schema.sql](file://backend/src/db/schema.sql)
- [backend/src/index.ts](file://backend/src/index.ts)
- [backend/src/db/pool.ts](file://backend/src/db/pool.ts)
- [frontend/app/work[id]/page.tsx](file://frontend/app/work[id]/page.tsx)
- [frontend/lib/api.ts](file://frontend/lib/api.ts)
- [frontend/lib/mock.ts](file://frontend/lib/mock.ts)
- [backend/src/routes/trends.ts](file://backend/src/routes/trends.ts)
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

作品详情API是漫剧排行榜项目的核心接口之一，负责提供单个作品的完整信息。该API通过GET /api/works/:id端点实现，支持路径参数验证、多表查询和数据聚合功能。本文档将详细介绍该API的实现细节、数据结构、错误处理机制以及客户端集成指南。

## 项目结构

漫剧排行榜项目采用前后端分离架构，主要由以下组件构成：

```mermaid
graph TB
subgraph "前端应用"
FE_App[Next.js 应用]
FE_Page[作品详情页面]
FE_API[API 客户端]
FE_Mock[Mock 数据]
end
subgraph "后端服务"
BE_Index[Express 应用]
BE_Routes[路由模块]
BE_Works[作品路由]
BE_Trends[趋势路由]
BE_DB[(MySQL 数据库)]
end
subgraph "数据层"
DB_Schema[数据库模式]
DB_Pool[连接池]
end
FE_App --> FE_Page
FE_Page --> FE_API
FE_API --> BE_Index
BE_Index --> BE_Routes
BE_Routes --> BE_Works
BE_Routes --> BE_Trends
BE_Works --> DB_Pool
BE_Trends --> DB_Pool
DB_Pool --> DB_Schema
```

**图表来源**
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/routes/works.ts:1-38](file://backend/src/routes/works.ts#L1-L38)
- [backend/src/db/pool.ts:1-25](file://backend/src/db/pool.ts#L1-L25)

**章节来源**
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

## 核心组件

### API 端点定义

作品详情API的核心端点是 `/api/works/:id`，该端点具有以下特性：

- **HTTP 方法**: GET
- **路径参数**: `:id` - 作品唯一标识符
- **请求格式**: 无请求体
- **响应格式**: JSON 对象
- **认证要求**: 无需认证

### 路径参数验证

API对路径参数进行严格的类型验证：

```mermaid
flowchart TD
Start([接收请求]) --> ParseParam["解析路径参数 :id"]
ParseParam --> ConvertType["转换为数字类型"]
ConvertType --> ValidateFinite{"是否为有限数值?"}
ValidateFinite --> |否| Return400["返回 400 错误<br/>{ error: 'invalid id' }"]
ValidateFinite --> |是| QueryDB["查询数据库"]
QueryDB --> CheckResult{"是否有结果?"}
CheckResult --> |否| Return404["返回 404 错误<br/>{ error: 'not found' }"]
CheckResult --> |是| Return200["返回 200 成功响应"]
Return400 --> End([结束])
Return404 --> End
Return200 --> End
```

**图表来源**
- [backend/src/routes/works.ts:9-16](file://backend/src/routes/works.ts#L9-L16)

**章节来源**
- [backend/src/routes/works.ts:6-35](file://backend/src/routes/works.ts#L6-L35)

## 架构概览

作品详情API的架构设计体现了清晰的关注点分离和数据访问模式：

```mermaid
sequenceDiagram
participant Client as 客户端
participant Express as Express 应用
participant WorksRoute as 作品路由
participant DB as 数据库连接池
participant MySQL as MySQL 数据库
Client->>Express : GET /api/works/ : id
Express->>WorksRoute : 路由分发
WorksRoute->>WorksRoute : 参数验证
WorksRoute->>DB : 获取连接池
DB->>MySQL : 查询作品信息
MySQL-->>DB : 返回作品数据
DB->>MySQL : 查询标签信息
MySQL-->>DB : 返回标签数据
DB->>MySQL : 查询趋势数据
MySQL-->>DB : 返回趋势数据
DB-->>WorksRoute : 返回所有数据
WorksRoute-->>Client : JSON 响应
```

**图表来源**
- [backend/src/routes/works.ts:9-31](file://backend/src/routes/works.ts#L9-L31)
- [backend/src/db/pool.ts:21-24](file://backend/src/db/pool.ts#L21-L24)

## 详细组件分析

### 数据模型设计

作品详情API涉及三个核心数据表，每个表都有明确的职责分工：

#### 作品主表 (works)
存储作品的基本信息和当前状态：
- `id`: 主键，自增整数
- `source_id`: 来源平台内部ID
- `source_platform`: 来源平台名称，默认'hongguo'
- `title`: 作品标题
- `cover_url`: 封面图片URL
- `category`: 类别枚举(real, 2d, 3d)
- `episode_count`: 总集数
- `update_status`: 更新状态
- `first_on_list`: 首次上榜日期
- `last_on_list`: 最近一次上榜日期
- `consecutive_days`: 连续在榜天数
- `total_days`: 历史累计在榜天数
- `current_rank`: 当前总榜排名
- `current_score`: 当前分数

#### 标签表 (tags) 和关联表 (work_tags)
实现作品与标签的多对多关系：
- `tags`: 标签字典表，包含标签ID和名称
- `work_tags`: 作品-标签关联表，维护作品与标签的对应关系

#### 每日快照表 (daily_snapshots)
存储每日的统计数据，用于趋势分析：
- `snapshot_date`: 快照日期
- `rank_position`: 排名位置
- `score`: 当日分数
- `play_count`: 总播放量
- `like_count`: 总点赞数
- `play_delta`: 相对前一天的播放增量
- `like_delta`: 相对前一天的点赞增量

### 响应数据结构

作品详情API返回的JSON响应包含三个主要部分：

#### 基本信息 (work)
作品的核心信息，直接来自works表：
- `id`: 作品ID
- `title`: 作品标题
- `cover_url`: 封面URL
- `category`: 作品类别
- `episode_count`: 总集数
- `update_status`: 更新状态
- `current_rank`: 当前排名
- `current_score`: 当前分数
- `consecutive_days`: 连续在榜天数
- `total_days`: 累计在榜天数

#### 标签信息 (tags)
作品关联的所有标签列表：
- `id`: 标签ID
- `name`: 标签名称

#### 趋势数据 (trend)
过去30天的每日统计数据：
- `snapshot_date`: 快照日期
- `play_count`: 当日播放量
- `like_count`: 当日点赞数
- `play_delta`: 播放量增量
- `score`: 当日分数
- `rank_position`: 当日排名

### 查询执行流程

API的查询执行遵循以下顺序：

```mermaid
flowchart TD
Start([开始查询]) --> ValidateParam["验证路径参数"]
ValidateParam --> QueryWork["查询作品信息"]
QueryWork --> CheckWork{"作品存在?"}
CheckWork --> |否| Return404["返回 404 错误"]
CheckWork --> |是| QueryTags["查询标签信息"]
QueryTags --> QueryTrend["查询趋势数据"]
QueryTrend --> BuildResponse["构建响应对象"]
BuildResponse --> Return200["返回 200 成功"]
Return404 --> End([结束])
Return200 --> End
```

**图表来源**
- [backend/src/routes/works.ts:15-29](file://backend/src/routes/works.ts#L15-L29)

**章节来源**
- [backend/src/routes/works.ts:18-29](file://backend/src/routes/works.ts#L18-L29)
- [backend/src/db/schema.sql:16-37](file://backend/src/db/schema.sql#L16-L37)

### 错误处理机制

API实现了多层次的错误处理：

#### 参数验证错误
- **状态码**: 400 Bad Request
- **响应**: `{ error: 'invalid id' }`
- **触发条件**: 路径参数无法转换为有限数值

#### 资源不存在错误
- **状态码**: 404 Not Found
- **响应**: `{ error: 'not found' }`
- **触发条件**: 作品ID对应的记录不存在

#### 服务器内部错误
- **状态码**: 500 Internal Server Error
- **响应**: `{ error: 'internal error' }`
- **触发条件**: 数据库查询异常或其他未处理错误

**章节来源**
- [backend/src/routes/works.ts:12-16](file://backend/src/routes/works.ts#L12-L16)
- [backend/src/index.ts:22-26](file://backend/src/index.ts#L22-L26)

## 依赖关系分析

### 外部依赖

作品详情API依赖以下外部组件：

```mermaid
graph LR
subgraph "运行时依赖"
Express[Express.js]
MySQL2[mysql2]
Dotenv[dotenv]
Cors[CORS]
end
subgraph "后端模块"
WorksRoute[works.ts]
DBPool[pool.ts]
Schema[schema.sql]
end
WorksRoute --> DBPool
DBPool --> MySQL2
WorksRoute --> Express
WorksRoute --> Cors
DBPool --> Dotenv
DBPool --> Schema
```

**图表来源**
- [backend/src/routes/works.ts:1-3](file://backend/src/routes/works.ts#L1-L3)
- [backend/src/db/pool.ts:1-2](file://backend/src/db/pool.ts#L1-L2)
- [backend/package.json:11-16](file://backend/package.json#L11-L16)

### 内部模块依赖

```mermaid
graph TD
Index[backend/src/index.ts] --> Works[backend/src/routes/works.ts]
Index --> Trends[backend/src/routes/trends.ts]
Index --> Tags[backend/src/routes/tags.ts]
Index --> Rankings[backend/src/routes/rankings.ts]
Works --> Pool[backend/src/db/pool.ts]
Trends --> Pool
Tags --> Pool
Rankings --> Pool
Pool --> Schema[backend/src/db/schema.sql]
```

**图表来源**
- [backend/src/index.ts:6-9](file://backend/src/index.ts#L6-L9)
- [backend/src/db/pool.ts:1-2](file://backend/src/db/pool.ts#L1-L2)

**章节来源**
- [backend/src/index.ts:6-20](file://backend/src/index.ts#L6-L20)
- [backend/package.json:11-24](file://backend/package.json#L11-L24)

## 性能考虑

### 数据库优化策略

1. **索引优化**
   - 作品表在category、current_rank、current_score上建立索引
   - 每日快照表在snapshot_date和日期排名组合索引上建立索引
   - 标签关联表在tag_id上建立索引

2. **查询优化**
   - 使用LIMIT 30限制趋势数据量，避免大量数据传输
   - 采用JOIN查询减少数据库往返次数
   - 使用UNIQUE约束确保查询效率

3. **连接池管理**
   - 连接池大小设置为5，平衡并发和资源消耗
   - 启用keep-alive机制，避免SCF实例复用导致的连接问题

### 缓存策略

虽然当前实现未实现缓存，但建议的缓存策略：
- 作品详情数据可缓存1-5分钟
- 标签和趋势数据可缓存30-60秒
- 使用Redis或内存缓存提高响应速度

## 故障排除指南

### 常见问题诊断

#### 400 错误 (无效ID)
**症状**: 返回 `{ error: 'invalid id' }`
**原因**: 
- 路径参数不是数字
- 路径参数为空
- 路径参数超出数值范围

**解决方案**:
- 确保传递有效的数字ID
- 检查URL路径中的ID值

#### 404 错误 (作品不存在)
**症状**: 返回 `{ error: 'not found' }`
**原因**:
- 作品ID不存在
- 数据库中没有对应记录

**解决方案**:
- 验证作品ID的有效性
- 检查数据库连接和权限

#### 500 错误 (服务器内部错误)
**症状**: 返回 `{ error: 'internal error' }`
**原因**:
- 数据库连接失败
- SQL查询语法错误
- 服务器资源不足

**解决方案**:
- 检查数据库连接配置
- 查看服务器日志
- 监控系统资源使用情况

### 调试建议

1. **启用详细日志**
   ```javascript
   // 在开发环境中添加日志
   console.log('查询参数:', req.params);
   console.log('SQL查询:', sql);
   ```

2. **测试数据库连接**
   ```bash
   # 测试数据库连接
   mysql -h $DB_HOST -P $DB_PORT -u $DB_USER -p$DB_PASS $DB_NAME
   ```

3. **验证SQL查询**
   ```sql
   -- 测试作品查询
   SELECT * FROM works WHERE id=1;
   
   -- 测试标签查询  
   SELECT t.id, t.name FROM work_tags wt JOIN tags t ON t.id = wt.tag_id WHERE wt.work_id=1;
   
   -- 测试趋势查询
   SELECT snapshot_date, play_count, like_count, play_delta, score, rank_position FROM daily_snapshots WHERE work_id=1 ORDER BY snapshot_date DESC LIMIT 30;
   ```

**章节来源**
- [backend/src/routes/works.ts:32-34](file://backend/src/routes/works.ts#L32-L34)
- [backend/src/index.ts:22-26](file://backend/src/index.ts#L22-L26)

## 结论

作品详情API设计合理，实现了清晰的职责分离和良好的错误处理机制。通过多表查询和数据聚合，为前端提供了完整的作品信息展示能力。建议在未来版本中增加缓存机制、监控指标和更详细的错误信息，以进一步提升系统的可用性和可维护性。

## 附录

### API 调用示例

#### 成功响应示例
```json
{
  "work": {
    "id": 1,
    "title": "霸道总裁爱上我",
    "cover_url": "",
    "category": "real",
    "episode_count": 80,
    "update_status": "连载中",
    "current_rank": 1,
    "current_score": 92.40,
    "consecutive_days": 12,
    "total_days": 150
  },
  "tags": [
    {"id": 1, "name": "搞笑"},
    {"id": 2, "name": "恋爱"}
  ],
  "trend": [
    {
      "snapshot_date": "2024-01-15",
      "play_count": 1000000,
      "like_count": 50000,
      "play_delta": 15000,
      "score": 92.40,
      "rank_position": 1
    }
  ]
}
```

#### 错误响应示例
```json
// 404 错误
{"error": "not found"}

// 400 错误  
{"error": "invalid id"}

// 500 错误
{"error": "internal error"}
```

### 客户端集成指南

#### 前端集成步骤

1. **安装依赖**
   ```bash
   npm install axios
   ```

2. **配置API基础URL**
   ```typescript
   // 在环境变量中设置
   NEXT_PUBLIC_API_BASE=https://your-api-domain.com
   ```

3. **实现API调用**
   ```typescript
   export async function fetchWorkDetail(workId: number) {
     try {
       const response = await fetch(`${API_BASE}/api/works/${workId}`);
       if (!response.ok) {
         throw new Error(`HTTP error! status: ${response.status}`);
       }
       return response.json();
     } catch (error) {
       console.error('获取作品详情失败:', error);
       throw error;
     }
   }
   ```

4. **在页面中使用**
   ```typescript
   export default function WorkDetailPage({ params }: { params: { id: string } }) {
     const [workData, setWorkData] = useState(null);
     const [loading, setLoading] = useState(true);
     
     useEffect(() => {
       fetchWorkDetail(parseInt(params.id))
         .then(data => setWorkData(data))
         .finally(() => setLoading(false));
     }, [params.id]);
     
     if (loading) return <div>加载中...</div>;
     return <div>{workData?.work.title}</div>;
   }
   ```

#### 后端集成步骤

1. **安装依赖**
   ```bash
   npm install express mysql2 dotenv cors
   ```

2. **配置数据库连接**
   ```bash
   # .env 文件
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=username
   DB_PASS=password
   DB_NAME=manga_rank
   ```

3. **启动服务**
   ```bash
   npm run dev  # 开发模式
   npm start    # 生产模式
   ```

**章节来源**
- [frontend/lib/api.ts:13-30](file://frontend/lib/api.ts#L13-L30)
- [frontend/app/work[id]/page.tsx:1-50](file://frontend/app/work[id]/page.tsx#L1-L50)