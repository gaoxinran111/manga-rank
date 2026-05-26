# API客户端集成

<cite>
**本文引用的文件**
- [frontend/lib/api.ts](file://frontend/lib/api.ts)
- [frontend/lib/mock.ts](file://frontend/lib/mock.ts)
- [frontend/components/FilterBar.tsx](file://frontend/components/FilterBar.tsx)
- [frontend/components/RankList.tsx](file://frontend/components/RankList.tsx)
- [frontend/components/RankCard.tsx](file://frontend/components/RankCard.tsx)
- [frontend/components/TrendPanel.tsx](file://frontend/components/TrendPanel.tsx)
- [frontend/app/page.tsx](file://frontend/app/page.tsx)
- [backend/src/index.ts](file://backend/src/index.ts)
- [backend/src/routes/rankings.ts](file://backend/src/routes/rankings.ts)
- [backend/src/routes/trends.ts](file://backend/src/routes/trends.ts)
- [backend/src/routes/works.ts](file://backend/src/routes/works.ts)
- [backend/src/routes/tags.ts](file://backend/src/routes/tags.ts)
- [backend/src/db/schema.sql](file://backend/src/db/schema.sql)
- [backend/package.json](file://backend/package.json)
- [frontend/package.json](file://frontend/package.json)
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
本文件面向“漫剧排行榜”项目的前端API客户端集成，聚焦以下目标：
- API客户端封装与使用：请求配置、响应处理、错误管理
- Mock数据系统：开发环境模拟与单元测试支持
- 类型定义与接口规范：数据模型、类型安全与IDE智能提示
- 缓存策略与性能优化：请求去重、数据缓存、加载状态管理
- 调试与监控：网络请求跟踪、错误日志记录、性能分析

当前前端API客户端仍以Mock数据为主，后端路由已就绪，可无缝切换至真实HTTP请求。

## 项目结构
前端采用Next.js应用，核心API与Mock位于frontend/lib；后端基于Express，路由集中在backend/src/routes，数据库Schema在backend/src/db。

```mermaid
graph TB
subgraph "前端(Next.js)"
FE_API["frontend/lib/api.ts"]
FE_MOCK["frontend/lib/mock.ts"]
FE_COMP_FILTER["frontend/components/FilterBar.tsx"]
FE_COMP_RANKLIST["frontend/components/RankList.tsx"]
FE_COMP_RANKCARD["frontend/components/RankCard.tsx"]
FE_COMP_TREND["frontend/components/TrendPanel.tsx"]
FE_PAGE["frontend/app/page.tsx"]
end
subgraph "后端(Express)"
BE_APP["backend/src/index.ts"]
BE_ROUTE_RANK["backend/src/routes/rankings.ts"]
BE_ROUTE_TREND["backend/src/routes/trends.ts"]
BE_ROUTE_WORKS["backend/src/routes/works.ts"]
BE_ROUTE_TAGS["backend/src/routes/tags.ts"]
BE_SCHEMA["backend/src/db/schema.sql"]
end
FE_API --> FE_MOCK
FE_COMP_FILTER --> FE_MOCK
FE_COMP_RANKLIST --> FE_MOCK
FE_COMP_RANKCARD --> FE_MOCK
FE_COMP_TREND --> FE_MOCK
FE_PAGE --> FE_COMP_FILTER
FE_PAGE --> FE_COMP_RANKLIST
FE_PAGE --> FE_COMP_TREND
FE_API -. "待替换为fetch" .-> BE_APP
BE_APP --> BE_ROUTE_RANK
BE_APP --> BE_ROUTE_TREND
BE_APP --> BE_ROUTE_WORKS
BE_APP --> BE_ROUTE_TAGS
BE_ROUTE_RANK --> BE_SCHEMA
BE_ROUTE_TREND --> BE_SCHEMA
BE_ROUTE_WORKS --> BE_SCHEMA
BE_ROUTE_TAGS --> BE_SCHEMA
```

**图表来源**
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)
- [backend/src/routes/rankings.ts:1-56](file://backend/src/routes/rankings.ts#L1-L56)
- [backend/src/routes/trends.ts:1-48](file://backend/src/routes/trends.ts#L1-L48)
- [backend/src/routes/works.ts:1-38](file://backend/src/routes/works.ts#L1-L38)
- [backend/src/routes/tags.ts:1-27](file://backend/src/routes/tags.ts#L1-L27)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

**章节来源**
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)
- [backend/src/index.ts:1-37](file://backend/src/index.ts#L1-L37)

## 核心组件
- API客户端封装：集中于frontend/lib/api.ts，导出基础地址与若干查询函数，当前返回Mock数据，便于后端联通后直接替换为fetch调用。
- Mock数据系统：frontend/lib/mock.ts提供类型定义与Mock数据，覆盖榜单、飙升榜、在榜最久、系列趋势等，并包含分类样式映射与热门标签。
- UI组件消费：RankList、RankCard、TrendPanel、FilterBar等组件直接消费Mock数据，保证页面渲染与交互逻辑在后端未联通时可用。
- 后端路由：backend/src/routes/rankings.ts、trends.ts、works.ts、tags.ts提供REST接口，返回真实数据结构，与Mock类型保持一致。

**章节来源**
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [backend/src/routes/rankings.ts:1-56](file://backend/src/routes/rankings.ts#L1-L56)
- [backend/src/routes/trends.ts:1-48](file://backend/src/routes/trends.ts#L1-L48)
- [backend/src/routes/works.ts:1-38](file://backend/src/routes/works.ts#L1-L38)
- [backend/src/routes/tags.ts:1-27](file://backend/src/routes/tags.ts#L1-L27)

## 架构概览
前端通过API客户端发起请求，当前返回Mock数据；后端提供REST接口，前端在后端联通后替换为真实HTTP调用。Mock层与后端路由共享类型定义，确保一致性。

```mermaid
sequenceDiagram
participant UI as "UI组件"
participant API as "API客户端(api.ts)"
participant MOCK as "Mock数据(mock.ts)"
participant BE as "后端路由"
UI->>API : 调用查询函数
API->>MOCK : 返回Mock数据
MOCK-->>API : 数据对象
API-->>UI : Promise<数据>
Note over API,BE : 后端联通后，API将替换为fetch调用
```

**图表来源**
- [frontend/lib/api.ts:15-29](file://frontend/lib/api.ts#L15-L29)
- [frontend/lib/mock.ts:34-57](file://frontend/lib/mock.ts#L34-L57)
- [backend/src/index.ts:15-26](file://backend/src/index.ts#L15-L26)

## 详细组件分析

### API客户端封装与Mock切换
- 基础地址：从环境变量读取NEXT_PUBLIC_API_BASE作为API_BASE，便于不同环境配置。
- 查询函数：提供榜单、飙升榜、最长在榜、系列趋势等查询函数，返回Promise数组。
- 当前实现：直接返回Mock数据，注释中给出fetch替换示例，便于后端联通后快速上线。
- 错误管理：当前无异常抛出；建议在fetch版本中增加超时、重试、错误码解析与统一错误响应。

```mermaid
flowchart TD
Start(["开始"]) --> GetBase["读取环境变量API_BASE"]
GetBase --> ExportAPI["导出查询函数"]
ExportAPI --> ReturnMock["返回Mock数据"]
ReturnMock --> End(["结束"])
```

**图表来源**
- [frontend/lib/api.ts:13-29](file://frontend/lib/api.ts#L13-L29)

**章节来源**
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)

### Mock数据系统与类型定义
- 类型定义：Category、RankItem、TrendItem、LongestItem等，确保类型安全与IDE智能提示。
- Mock数据：榜单、飙升榜、最长在榜、系列趋势等，覆盖主要页面展示需求。
- 样式映射：CAT_STYLE与CATEGORIES提供分类到样式的映射，避免Tailwind JIT遗漏。
- 热门标签：POPULAR_TAGS用于筛选栏位。

```mermaid
classDiagram
class Category {
+"all"
+"real"
+"2d"
+"3d"
}
class RankItem {
+number id
+number rank
+string title
+string cover_url
+Category category
+number score
+number episode_count
+string update_status
+number consecutive_days
}
class TrendItem {
+number id
+number rank
+string title
+Category category
+number growth_pct
}
class LongestItem {
+number id
+string title
+Category category
+number consecutive_days
}
class MockData {
+RankItem[] MOCK_RANK
+TrendItem[] MOCK_TRENDING
+LongestItem[] MOCK_LONGEST
+number[] MOCK_SERIES
+string[] POPULAR_TAGS
+Record~Category,Style~ CAT_STYLE
+Category[] CATEGORIES
}
Category <.. RankItem : "使用"
Category <.. TrendItem : "使用"
Category <.. LongestItem : "使用"
MockData --> RankItem : "包含"
MockData --> TrendItem : "包含"
MockData --> LongestItem : "包含"
```

**图表来源**
- [frontend/lib/mock.ts:5-73](file://frontend/lib/mock.ts#L5-L73)

**章节来源**
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)

### UI组件与Mock数据消费
- FilterBar：维护分类与标签选择状态，使用CATEGORIES与POPULAR_TAGS进行渲染。
- RankList：遍历MOCK_RANK渲染RankCard列表。
- TrendPanel：渲染飙升榜、7日趋势图、在榜最久。
- RankCard：根据排名与分类动态设置样式，展示封面、标题、评分、更新状态等。

```mermaid
graph LR
FilterBar["FilterBar"] --> CATEGORIES["CATEGORIES/POPULAR_TAGS"]
RankList["RankList"] --> MOCK_RANK["MOCK_RANK"]
TrendPanel["TrendPanel"] --> MOCK_TRENDING["MOCK_TRENDING"]
TrendPanel --> MOCK_LONGEST["MOCK_LONGEST"]
TrendPanel --> MOCK_SERIES["MOCK_SERIES"]
RankCard["RankCard"] --> CAT_STYLE["CAT_STYLE"]
```

**图表来源**
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)
- [frontend/lib/mock.ts:59-73](file://frontend/lib/mock.ts#L59-L73)

**章节来源**
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)

### 后端路由与数据模型
- 健康检查：GET /api/health
- 榜单接口：GET /api/rankings，支持category、limit、offset、date参数，返回日期、分类与条目列表
- 趋势聚合：GET /api/trends，返回飙升榜、在榜最久、7日总播放走势
- 作品详情：GET /api/works/:id，返回作品信息、标签与近30日趋势
- 热门标签：GET /api/tags?limit=50，按使用频次排序返回标签列表
- 数据库Schema：定义works、daily_snapshots、rank_history、tags、work_tags、crawl_logs等表及索引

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
TAGS ||--o{ WORK_TAGS : "被拥有"
WORKS ||--o{ DAILY_SNAPSHOTS : "产生快照"
WORKS ||--o{ RANK_HISTORY : "进入榜单"
```

**图表来源**
- [backend/src/db/schema.sql:16-91](file://backend/src/db/schema.sql#L16-L91)

**章节来源**
- [backend/src/index.ts:15-26](file://backend/src/index.ts#L15-L26)
- [backend/src/routes/rankings.ts:6-53](file://backend/src/routes/rankings.ts#L6-L53)
- [backend/src/routes/trends.ts:9-45](file://backend/src/routes/trends.ts#L9-L45)
- [backend/src/routes/works.ts:6-35](file://backend/src/routes/works.ts#L6-L35)
- [backend/src/routes/tags.ts:6-24](file://backend/src/routes/tags.ts#L6-L24)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

## 依赖分析
- 前端依赖：Next.js、React、TailwindCSS、TypeScript等，用于构建用户界面与类型系统。
- 后端依赖：Express、CORS、mysql2、serverless-http等，提供REST服务与数据库连接。
- 前后端耦合点：API客户端与后端路由的URL与参数约定需保持一致；Mock类型与后端返回结构保持一致。

```mermaid
graph TB
FE_PKG["frontend/package.json"] --> FE_DEPS["Next.js / React / Tailwind / TS"]
BE_PKG["backend/package.json"] --> BE_DEPS["Express / CORS / mysql2 / serverless-http"]
FE_API["frontend/lib/api.ts"] --> BE_APP["backend/src/index.ts"]
BE_APP --> BE_ROUTES["backend/src/routes/*"]
BE_ROUTES --> BE_SCHEMA["backend/src/db/schema.sql"]
```

**图表来源**
- [frontend/package.json:1-26](file://frontend/package.json#L1-L26)
- [backend/package.json:1-26](file://backend/package.json#L1-L26)
- [frontend/lib/api.ts:13-29](file://frontend/lib/api.ts#L13-L29)
- [backend/src/index.ts:15-26](file://backend/src/index.ts#L15-L26)
- [backend/src/db/schema.sql:1-107](file://backend/src/db/schema.sql#L1-L107)

**章节来源**
- [frontend/package.json:1-26](file://frontend/package.json#L1-L26)
- [backend/package.json:1-26](file://backend/package.json#L1-L26)

## 性能考虑
- 请求去重：在API客户端中引入请求去重机制，避免同一参数的重复请求造成资源浪费。
- 数据缓存：对热点数据（如分类榜单、热门标签）实施短期缓存，结合失效时间控制，减少后端压力。
- 加载状态管理：在UI层引入加载态与骨架屏，提升用户体验；对长列表渲染采用虚拟滚动或分页策略。
- 并发控制：限制并发请求数量，防止过度占用带宽与服务器资源。
- CDN与静态资源：将图片与静态资源托管至CDN，缩短首屏加载时间。
- 前端Mock到真实请求的切换：确保Mock与真实请求的参数与响应结构完全一致，降低切换成本。

## 故障排查指南
- 网络请求跟踪：使用浏览器开发者工具Network面板查看请求URL、Headers、Status与Response；确认NEXT_PUBLIC_API_BASE配置正确。
- 错误日志记录：后端统一错误处理器会输出错误堆栈；前端可在API客户端捕获异常并上报。
- 健康检查：访问GET /api/health验证后端是否正常运行。
- 参数校验：后端对category、id等参数进行校验，若返回400错误，检查请求参数是否符合要求。
- 数据一致性：确保Mock类型与后端返回结构一致，避免类型断言失败导致的运行时错误。

**章节来源**
- [backend/src/index.ts:22-26](file://backend/src/index.ts#L22-L26)
- [backend/src/routes/rankings.ts:17-19](file://backend/src/routes/rankings.ts#L17-L19)
- [backend/src/routes/works.ts:12-16](file://backend/src/routes/works.ts#L12-L16)

## 结论
本项目采用“前端Mock先行、后端路由就绪”的开发模式，前端API客户端与Mock系统清晰分离，便于快速迭代与测试。后端路由与数据库Schema已具备完整的榜单、趋势与作品详情能力。建议在后续阶段完成前端到后端的真实HTTP迁移，并完善缓存与性能优化策略，以支撑更高的并发与更丰富的功能。

## 附录
- 开发环境启动
  - 前端：在frontend目录执行开发命令，Next.js自动热更新
  - 后端：在backend目录执行开发命令，Express监听端口
- Mock到真实请求的迁移步骤
  - 将frontend/lib/api.ts中的函数体替换为fetch调用
  - 确认后端CORS配置允许前端域名访问
  - 配置NEXT_PUBLIC_API_BASE指向后端部署地址
  - 对比后端返回结构与Mock类型，修正不一致字段

**章节来源**
- [frontend/package.json:5-9](file://frontend/package.json#L5-L9)
- [backend/package.json:7-9](file://backend/package.json#L7-L9)
- [frontend/lib/api.ts:1-7](file://frontend/lib/api.ts#L1-L7)
- [backend/src/index.ts:12-13](file://backend/src/index.ts#L12-L13)