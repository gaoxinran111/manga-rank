# FilterBar 筛选栏组件

<cite>
**本文档引用的文件**
- [FilterBar.tsx](file://frontend/components/FilterBar.tsx)
- [mock.ts](file://frontend/lib/mock.ts)
- [api.ts](file://frontend/lib/api.ts)
- [page.tsx](file://frontend/app/page.tsx)
- [RankList.tsx](file://frontend/components/RankList.tsx)
- [RankCard.tsx](file://frontend/components/RankCard.tsx)
- [TrendPanel.tsx](file://frontend/components/TrendPanel.tsx)
- [rankings.ts](file://backend/src/routes/rankings.ts)
- [index.ts](file://backend/src/index.ts)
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

FilterBar 是漫剧排行榜前端应用中的核心筛选组件，负责为用户提供多维度的筛选功能。该组件实现了分类筛选、标签筛选等核心功能，为后续扩展时间范围筛选和关键词搜索提供了清晰的架构基础。

组件采用 React Hooks 实现状态管理，结合 Tailwind CSS 提供现代化的视觉效果。当前版本主要支持分类和标签筛选，为后续集成后端 API 和扩展更多筛选类型奠定了坚实基础。

## 项目结构

漫剧排行榜项目采用前后端分离的架构设计，前端使用 Next.js 构建，后端基于 Express.js 提供 RESTful API。

```mermaid
graph TB
subgraph "前端应用 (Next.js)"
FB[FilterBar 组件]
RL[RankList 组件]
RC[RankCard 组件]
TP[TrendPanel 组件]
AP[API 客户端]
MK[Mock 数据]
end
subgraph "后端服务 (Express.js)"
IDX[主入口]
RANK[排名路由]
WORK[作品路由]
TAG[标签路由]
TREND[趋势路由]
end
subgraph "数据库"
DB[(MySQL 数据库)]
end
FB --> AP
RL --> AP
AP --> IDX
IDX --> RANK
RANK --> DB
WORK --> DB
TAG --> DB
TREND --> DB
```

**图表来源**
- [FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [index.ts:1-37](file://backend/src/index.ts#L1-L37)

**章节来源**
- [FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)

## 核心组件

FilterBar 组件是整个筛选系统的核心，负责管理用户的筛选状态并提供直观的交互界面。

### 组件状态管理

组件使用 React 的 useState Hook 管理两个核心状态：

- **activeCategory**: 当前激活的分类筛选状态
- **activeTags**: 当前激活的标签集合状态

```mermaid
stateDiagram-v2
[*] --> 初始化
初始化 --> 分类筛选模式
分类筛选模式 --> 标签筛选模式
标签筛选模式 --> 分类筛选模式
分类筛选模式 --> 多标签筛选模式
多标签筛选模式 --> 分类筛选模式
多标签筛选模式 --> 清空状态
清空状态 --> 分类筛选模式
```

**图表来源**
- [FilterBar.tsx:5-10](file://frontend/components/FilterBar.tsx#L5-L10)

### 筛选类型支持

组件当前支持两种主要的筛选类型：

1. **分类筛选**: 支持全部、真人、2D、3D 四种分类
2. **标签筛选**: 支持多个标签的多选功能

**章节来源**
- [FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [mock.ts:59-73](file://frontend/lib/mock.ts#L59-L73)

## 架构概览

FilterBar 组件在整个应用架构中扮演着关键角色，连接用户界面与数据层。

```mermaid
sequenceDiagram
participant U as 用户
participant FB as FilterBar
participant AP as API客户端
participant BE as 后端服务
participant DB as 数据库
U->>FB : 点击分类按钮
FB->>FB : 更新 activeCategory 状态
FB->>AP : 触发数据请求
AP->>BE : 发送筛选请求
BE->>DB : 查询筛选数据
DB-->>BE : 返回筛选结果
BE-->>AP : 返回 JSON 数据
AP-->>FB : 更新组件状态
FB-->>U : 重新渲染筛选结果
U->>FB : 点击标签按钮
FB->>FB : 切换标签状态
FB->>AP : 触发数据请求
AP->>BE : 发送筛选请求
BE->>DB : 查询筛选数据
DB-->>BE : 返回筛选结果
BE-->>AP : 返回 JSON 数据
AP-->>FB : 更新组件状态
FB-->>U : 重新渲染筛选结果
```

**图表来源**
- [FilterBar.tsx:5-10](file://frontend/components/FilterBar.tsx#L5-L10)
- [api.ts:15-29](file://frontend/lib/api.ts#L15-L29)
- [rankings.ts:10-53](file://backend/src/routes/rankings.ts#L10-L53)

## 详细组件分析

### FilterBar 组件实现

FilterBar 组件采用函数式组件设计，使用 React Hooks 实现状态管理。

#### 状态定义与初始化

组件定义了两个核心状态变量：

- **activeCategory**: 使用 'all' 作为默认值，表示不进行分类筛选
- **activeTags**: 使用空数组作为默认值，表示不进行标签筛选

#### 交互逻辑

组件提供了两种主要的交互方式：

1. **分类切换**: 通过点击分类按钮切换 activeCategory 状态
2. **标签切换**: 通过点击标签按钮动态添加或移除标签

```mermaid
flowchart TD
Start([组件渲染]) --> InitState["初始化状态<br/>activeCategory='all'<br/>activeTags=[]"]
InitState --> RenderUI["渲染分类按钮组"]
RenderUI --> WaitAction["等待用户交互"]
WaitAction --> CatClick{"点击分类按钮?"}
CatClick --> |是| UpdateCat["更新 activeCategory"]
CatClick --> |否| TagClick{"点击标签按钮?"}
UpdateCat --> TriggerFetch["触发数据请求"]
TriggerFetch --> RenderUI
TagClick --> |是| ToggleTag["切换标签状态"]
TagClick --> |否| WaitAction
ToggleTag --> UpdateTags["更新 activeTags 数组"]
UpdateTags --> TriggerFetch
TriggerFetch --> RenderUI
```

**图表来源**
- [FilterBar.tsx:5-10](file://frontend/components/FilterBar.tsx#L5-L10)

#### 样式系统

组件使用 Tailwind CSS 实现响应式设计，支持多种状态下的视觉反馈：

- **激活状态**: 使用分类对应的色彩方案
- **悬停状态**: 提供渐变过渡效果
- **禁用状态**: 使用半透明样式

**章节来源**
- [FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [mock.ts:62-73](file://frontend/lib/mock.ts#L62-L73)

### 数据模型与类型定义

组件依赖于 mock.ts 中定义的数据结构：

#### 分类类型定义

```typescript
export type Category = 'all' | 'real' | '2d' | '3d';
```

#### 分类配置

```typescript
export const CATEGORIES: { key: Category; label: string; chip: string }[] = [
  { key: 'all',  label: '全部', chip: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  { key: 'real', label: '真人', chip: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  { key: '2d',   label: '2D',   chip: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  { key: '3d',   label: '3D',   chip: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
];
```

#### 标签配置

```typescript
export const POPULAR_TAGS = ['搞笑', '恋爱', '热血', '悬疑', '逆袭', '都市', '古风', '科幻'];
```

**章节来源**
- [mock.ts:5-73](file://frontend/lib/mock.ts#L5-L73)

### API 集成架构

组件目前使用 mock 数据进行演示，但已为后端集成预留了完整的接口。

#### API 客户端设计

```mermaid
classDiagram
class APIClient {
+API_BASE : string
+fetchRankings(category) : Promise~RankItem[]~
+fetchTrending() : Promise~TrendItem[]~
+fetchLongest() : Promise~LongestItem[]~
+fetchSeries() : Promise~number[]~
}
class MockData {
+MOCK_RANK : RankItem[]
+MOCK_TRENDING : TrendItem[]
+MOCK_LONGEST : LongestItem[]
+MOCK_SERIES : number[]
}
class FilterBar {
+activeCategory : Category
+activeTags : string[]
+toggleTag(tag) : void
+render() : JSX.Element
}
APIClient --> MockData : "使用"
FilterBar --> APIClient : "调用"
```

**图表来源**
- [api.ts:8-29](file://frontend/lib/api.ts#L8-L29)
- [FilterBar.tsx:1-3](file://frontend/components/FilterBar.tsx#L1-L3)

#### 后端 API 接口

后端提供标准的 RESTful 接口：

- **GET /api/rankings**: 获取排名数据
- **GET /api/trends**: 获取趋势数据  
- **GET /api/works**: 获取作品信息
- **GET /api/tags**: 获取标签信息

**章节来源**
- [api.ts:15-29](file://frontend/lib/api.ts#L15-L29)
- [rankings.ts:6-53](file://backend/src/routes/rankings.ts#L6-L53)

## 依赖关系分析

FilterBar 组件的依赖关系相对简单，主要依赖于 mock 数据和样式系统。

```mermaid
graph LR
FB[FilterBar.tsx] --> MT[mock.ts]
FB --> CSS[Tailwind CSS]
FB --> RC[React]
MT --> MC[Category 类型]
MT --> PC[POPULAR_TAGS]
MT --> CC[CATEGORIES]
FB -.-> RL[RankList.tsx]
FB -.-> AP[api.ts]
FB -.-> PA[page.tsx]
```

**图表来源**
- [FilterBar.tsx:1-3](file://frontend/components/FilterBar.tsx#L1-L3)
- [mock.ts:5-73](file://frontend/lib/mock.ts#L5-L73)

### 组件间耦合度分析

- **低耦合**: FilterBar 与页面布局解耦，可独立复用
- **单向依赖**: 页面组件依赖 FilterBar，但 FilterBar 不依赖页面
- **数据流清晰**: 状态从 FilterBar 向下传递到数据展示组件

**章节来源**
- [FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)

## 性能考虑

### 渲染优化

- **状态局部化**: 筛选状态仅在 FilterBar 内部维护，避免不必要的全局状态更新
- **条件渲染**: 根据激活状态动态渲染不同的样式，减少 DOM 元素数量
- **事件防抖**: 对于高频交互（如标签切换）可以考虑添加防抖机制

### 数据加载策略

- **懒加载**: 可以考虑实现虚拟滚动以处理大量筛选项
- **缓存机制**: 对于热门筛选组合可以实现本地缓存
- **并发控制**: 避免同时发起多个相似的 API 请求

## 故障排除指南

### 常见问题及解决方案

#### 筛选状态不同步

**问题描述**: 点击筛选按钮后，页面数据没有更新

**可能原因**:
- API 调用失败
- 状态更新逻辑错误
- 组件未正确接收新状态

**解决步骤**:
1. 检查网络请求是否成功
2. 验证状态更新逻辑
3. 确认组件重新渲染

#### 样式显示异常

**问题描述**: 筛选按钮样式不符合预期

**可能原因**:
- Tailwind CSS 配置问题
- 动态类名拼接错误
- 浏览器缓存问题

**解决步骤**:
1. 检查分类配置中的颜色映射
2. 验证条件渲染逻辑
3. 清除浏览器缓存

**章节来源**
- [FilterBar.tsx:15-28](file://frontend/components/FilterBar.tsx#L15-L28)
- [mock.ts:62-73](file://frontend/lib/mock.ts#L62-L73)

## 结论

FilterBar 筛选栏组件是一个设计精良的 React 组件，具有以下特点：

1. **清晰的架构**: 采用函数式组件和 Hooks，代码简洁易懂
2. **良好的扩展性**: 为后续添加时间范围筛选和关键词搜索预留了接口
3. **优秀的用户体验**: 提供直观的视觉反馈和流畅的交互体验
4. **完善的测试基础**: 已有 mock 数据和 API 客户端作为测试支撑

组件当前实现了分类和标签筛选的核心功能，为后续集成完整的后端 API 和扩展更多筛选类型奠定了坚实基础。建议优先实现后端 API 集成，然后逐步添加时间范围筛选和关键词搜索功能。

## 附录

### API 接口规范

#### 获取排名数据

**请求地址**: `GET /api/rankings`

**查询参数**:
- `category`: 分类类型 (all|real|2d|3d)
- `limit`: 返回数量限制 (默认 50, 最大 200)
- `offset`: 偏移量 (默认 0)
- `date`: 指定日期 (可选)

**响应格式**:
```json
{
  "date": "2024-01-01",
  "category": "all",
  "items": [
    {
      "id": 1,
      "rank": 1,
      "title": "作品名称",
      "cover_url": "",
      "category": "real",
      "score": 92.4,
      "episode_count": 80,
      "update_status": "连载中",
      "consecutive_days": 12
    }
  ]
}
```

**章节来源**
- [rankings.ts:6-53](file://backend/src/routes/rankings.ts#L6-L53)
- [api.ts:15-17](file://frontend/lib/api.ts#L15-L17)