# Next.js 应用架构

<cite>
**本文引用的文件**
- [frontend/app/layout.tsx](file://frontend/app/layout.tsx)
- [frontend/app/page.tsx](file://frontend/app/page.tsx)
- [frontend/app/globals.css](file://frontend/app/globals.css)
- [frontend/components/FilterBar.tsx](file://frontend/components/FilterBar.tsx)
- [frontend/components/RankList.tsx](file://frontend/components/RankList.tsx)
- [frontend/components/RankCard.tsx](file://frontend/components/RankCard.tsx)
- [frontend/components/TrendPanel.tsx](file://frontend/components/TrendPanel.tsx)
- [frontend/lib/api.ts](file://frontend/lib/api.ts)
- [frontend/lib/mock.ts](file://frontend/lib/mock.ts)
- [frontend/next.config.js](file://frontend/next.config.js)
- [frontend/tsconfig.json](file://frontend/tsconfig.json)
- [frontend/tailwind.config.ts](file://frontend/tailwind.config.ts)
- [frontend/postcss.config.js](file://frontend/postcss.config.js)
- [frontend/package.json](file://frontend/package.json)
- [frontend/next-env.d.ts](file://frontend/next-env.d.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本项目是一个基于 Next.js App Router 的前端应用，目标是展示“漫剧排行榜”数据，包含主榜单、趋势与在榜时长等模块，并通过 Mock 数据进行本地开发与预览。应用采用根布局组件统一注入元数据与全局样式，页面采用静态导出（export）模式以适配静态托管环境。组件层通过客户端状态管理实现筛选器交互，数据层通过 API 客户端抽象，便于后续接入真实后端。

## 项目结构
前端目录采用 Next.js App Router 推荐的 app 目录结构，页面按路由约定组织；组件与工具库分别位于 components 与 lib 目录；样式通过 Tailwind CSS 配置与 PostCSS 插件链集成；TypeScript 与 Next.js 构建配置集中于 tsconfig.json 与 next.config.js。

```mermaid
graph TB
subgraph "前端应用"
A["app/layout.tsx<br/>根布局与元数据"]
B["app/page.tsx<br/>首页页面"]
C["app/globals.css<br/>全局样式入口"]
D["components/*<br/>页面级组件"]
E["lib/*<br/>API与Mock数据"]
F["next.config.js<br/>构建配置"]
G["tsconfig.json<br/>TypeScript配置"]
H["tailwind.config.ts<br/>Tailwind配置"]
I["postcss.config.js<br/>PostCSS插件"]
J["package.json<br/>依赖与脚本"]
K["next-env.d.ts<br/>类型声明"]
end
A --> B
A --> C
B --> D
D --> E
F --> B
G --> B
H --> C
I --> C
J --> B
K --> B
```

图表来源
- [frontend/app/layout.tsx:1-16](file://frontend/app/layout.tsx#L1-L16)
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [frontend/app/globals.css:1-6](file://frontend/app/globals.css#L1-L6)
- [frontend/next.config.js:1-8](file://frontend/next.config.js#L1-L8)
- [frontend/tsconfig.json:1-22](file://frontend/tsconfig.json#L1-L22)
- [frontend/tailwind.config.ts:1-19](file://frontend/tailwind.config.ts#L1-L19)
- [frontend/postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [frontend/package.json:1-26](file://frontend/package.json#L1-L26)
- [frontend/next-env.d.ts:1-3](file://frontend/next-env.d.ts#L1-L3)

章节来源
- [frontend/app/layout.tsx:1-16](file://frontend/app/layout.tsx#L1-L16)
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [frontend/app/globals.css:1-6](file://frontend/app/globals.css#L1-L6)
- [frontend/next.config.js:1-8](file://frontend/next.config.js#L1-L8)
- [frontend/tsconfig.json:1-22](file://frontend/tsconfig.json#L1-L22)
- [frontend/tailwind.config.ts:1-19](file://frontend/tailwind.config.ts#L1-L19)
- [frontend/postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [frontend/package.json:1-26](file://frontend/package.json#L1-L26)
- [frontend/next-env.d.ts:1-3](file://frontend/next-env.d.ts#L1-L3)

## 核心组件
- 根布局与元数据：定义站点标题、描述与全局背景色，作为所有页面的容器。
- 首页页面：组织头部搜索、筛选栏、主榜单列表与趋势侧边栏的整体布局。
- 组件体系：FilterBar（分类与标签筛选）、RankList（榜单条目列表）、RankCard（单条榜单项）、TrendPanel（趋势与在榜时长面板）。
- 数据与API：API 客户端封装 fetch 请求占位，当前返回 Mock 数据；Mock 数据定义了榜单、趋势、最长在榜与系列数据及分类样式映射。
- 样式系统：通过 Tailwind CSS 与 PostCSS 插件链生成，全局样式入口引入基础、组件与工具类，Tailwind safelist 避免动态颜色类被裁剪。

章节来源
- [frontend/app/layout.tsx:1-16](file://frontend/app/layout.tsx#L1-L16)
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)
- [frontend/app/globals.css:1-6](file://frontend/app/globals.css#L1-L6)
- [frontend/tailwind.config.ts:1-19](file://frontend/tailwind.config.ts#L1-L19)
- [frontend/postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)

## 架构总览
应用采用“页面即组件”的 App Router 设计，根布局负责注入全局样式与元信息，页面组件组合业务组件完成视图渲染。数据访问通过 API 客户端抽象，当前由 Mock 数据驱动，便于前后端并行开发与测试。构建阶段通过 next.config.js 将输出模式设为静态导出，适配 CDN 部署；TypeScript 与路径别名在 tsconfig.json 中集中配置，Tailwind 与 PostCSS 提供样式能力。

```mermaid
graph TB
R["RootLayout<br/>根布局"] --> P["HomePage<br/>首页页面"]
P --> FB["FilterBar<br/>筛选栏"]
P --> RL["RankList<br/>榜单列表"]
P --> TP["TrendPanel<br/>趋势面板"]
RL --> RC["RankCard<br/>榜单卡片"]
FB --> API["API 客户端"]
TP --> API
API --> M["Mock 数据"]
R --> CSS["全局样式"]
CSS --> TW["Tailwind 配置"]
TW --> PC["PostCSS 插件"]
P --> NC["Next 构建配置"]
NC --> EXP["静态导出模式"]
```

图表来源
- [frontend/app/layout.tsx:1-16](file://frontend/app/layout.tsx#L1-L16)
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)
- [frontend/app/globals.css:1-6](file://frontend/app/globals.css#L1-L6)
- [frontend/tailwind.config.ts:1-19](file://frontend/tailwind.config.ts#L1-L19)
- [frontend/postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [frontend/next.config.js:1-8](file://frontend/next.config.js#L1-L8)

## 详细组件分析

### 根布局与全局样式
- 元数据：站点标题与描述在根布局中集中定义，确保所有页面一致。
- 全局样式：通过全局 CSS 引入 Tailwind 基础、组件与工具类，并设置 html/body 的背景与文字颜色。
- 根节点：根布局包裹 <html lang="zh-CN"> 与 <body>，提供最小高度与抗锯齿文本渲染。

章节来源
- [frontend/app/layout.tsx:1-16](file://frontend/app/layout.tsx#L1-L16)
- [frontend/app/globals.css:1-6](file://frontend/app/globals.css#L1-L6)

### 首页页面与页面组织
- 页面结构：包含头部搜索框、筛选栏、主榜单区域与趋势侧边栏，使用栅格布局自适应大屏。
- 组件组合：页面直接导入并渲染 FilterBar、RankList、TrendPanel，体现页面即组件的组织方式。
- 渲染策略：当前为客户端渲染，后续可结合 App Router 的服务端渲染或静态生成能力扩展。

章节来源
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)

### 筛选栏组件（FilterBar）
- 客户端状态：使用 useState 维护活动分类与选中标签集合，实现交互式筛选。
- 交互逻辑：点击分类切换活动状态，点击标签切换加入/移除集合；样式根据状态动态变化。
- 依赖：从 Mock 数据中读取分类与热门标签，便于快速演示。

章节来源
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/lib/mock.ts:59-74](file://frontend/lib/mock.ts#L59-L74)

### 榜单列表与卡片组件
- 列表组件：遍历 Mock 榜单数据，逐条渲染卡片。
- 卡片组件：展示排名、封面占位、标题、类别标签、更新状态、连续在榜天数与综合分；支持跳转到作品详情页链接。
- 样式映射：根据类别映射到不同颜色风格，排名前 3 使用不同高亮色。

章节来源
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)
- [frontend/lib/mock.ts:62-66](file://frontend/lib/mock.ts#L62-L66)

### 趋势面板组件（TrendPanel）
- 结构化区块：包含飙升榜、7 日趋势柱状图、在榜最久三个子面板。
- 交互与展示：飙升榜以列表形式呈现增长幅度；7 日趋势以柱状图展示近七日趋势；在榜最久以列表展示持续天数。
- 样式与图标：每个区块使用图标与颜色区分主题，提升可读性。

章节来源
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/lib/mock.ts:57-57](file://frontend/lib/mock.ts#L57-L57)

### API 客户端与 Mock 数据
- API 客户端：定义基础地址与若干数据获取函数，当前返回 Mock 数据；注释提示后续替换为 fetch 调用。
- Mock 数据：包含榜单、趋势、最长在榜、系列数据与分类样式映射，支撑前端本地预览与交互演示。

章节来源
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)

### 类组件关系图（代码级）
```mermaid
classDiagram
class RootLayout {
+metadata
+render(children)
}
class HomePage {
+render()
}
class FilterBar {
+state : activeCategory, activeTags
+toggleTag(tag)
}
class RankList {
+render()
}
class RankCard {
+props : item
+render()
}
class TrendPanel {
+render()
}
class APIClient {
+fetchRankings(category)
+fetchTrending()
+fetchLongest()
+fetchSeries()
}
class MockData {
+MOCK_RANK
+MOCK_TRENDING
+MOCK_LONGEST
+MOCK_SERIES
+CAT_STYLE
+CATEGORIES
+POPULAR_TAGS
}
RootLayout --> HomePage : "包裹"
HomePage --> FilterBar : "组合"
HomePage --> RankList : "组合"
HomePage --> TrendPanel : "组合"
RankList --> RankCard : "组合"
FilterBar --> MockData : "使用"
TrendPanel --> MockData : "使用"
APIClient --> MockData : "当前返回"
```

图表来源
- [frontend/app/layout.tsx:1-16](file://frontend/app/layout.tsx#L1-L16)
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)
- [frontend/components/TrendPanel.tsx:1-76](file://frontend/components/TrendPanel.tsx#L1-L76)
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)
- [frontend/lib/mock.ts:1-74](file://frontend/lib/mock.ts#L1-L74)

### 页面渲染流程（序列图）
```mermaid
sequenceDiagram
participant U as "用户"
participant L as "RootLayout"
participant H as "HomePage"
participant F as "FilterBar"
participant R as "RankList"
participant C as "RankCard"
U->>L : 访问根布局
L->>H : 渲染页面内容
H->>F : 渲染筛选栏
H->>R : 渲染榜单列表
R->>C : 渲染单个卡片
U->>F : 点击分类/标签
F->>F : 更新状态(activeCategory/activeTags)
F-->>H : 触发重渲染
H-->>U : 展示筛选后的结果
```

图表来源
- [frontend/app/layout.tsx:1-16](file://frontend/app/layout.tsx#L1-L16)
- [frontend/app/page.tsx:1-44](file://frontend/app/page.tsx#L1-L44)
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)
- [frontend/components/RankList.tsx:1-13](file://frontend/components/RankList.tsx#L1-L13)
- [frontend/components/RankCard.tsx:1-48](file://frontend/components/RankCard.tsx#L1-L48)

### 筛选逻辑流程（流程图）
```mermaid
flowchart TD
Start(["进入筛选栏"]) --> Init["初始化状态<br/>activeCategory='all'<br/>activeTags=[]"]
Init --> ClickCat["点击分类按钮"]
ClickCat --> SetCat["更新 activeCategory"]
SetCat --> Render["触发页面重渲染"]
Init --> ClickTag["点击标签按钮"]
ClickTag --> CheckPrev{"是否已在选中集合?"}
CheckPrev --> |是| Remove["从集合移除该标签"]
CheckPrev --> |否| Add["添加到集合"]
Remove --> Render
Add --> Render
Render --> End(["结束"])
```

图表来源
- [frontend/components/FilterBar.tsx:1-50](file://frontend/components/FilterBar.tsx#L1-L50)

## 依赖分析
- 构建配置：next.config.js 设置静态导出模式、尾随斜杠与图片优化关闭，适配 CDN 部署与静态托管。
- TypeScript 配置：启用严格模式、Bundler 解析、JSX 保留、路径别名 @/* 指向根目录，便于统一导入。
- 样式链路：Tailwind 配置扫描 app 与 components 目录，PostCSS 通过 Tailwind 与 Autoprefixer 插件处理，全局 CSS 引入基础与工具类。
- 依赖管理：package.json 定义 Next.js 与 React 生态依赖，以及 Tailwind、PostCSS、TypeScript 开发依赖。

```mermaid
graph LR
NC["next.config.js"] --> OUT["静态导出输出"]
TS["tsconfig.json"] --> PATH["@/* 别名"]
TS --> JSX["JSX 保留"]
TW["tailwind.config.ts"] --> SCAN["扫描 app & components"]
PC["postcss.config.js"] --> PLG["Tailwind/Autoprefixer"]
GC["globals.css"] --> BASE["Tailwind 基础/组件/工具"]
PKG["package.json"] --> DEPS["Next.js/React 生态"]
```

图表来源
- [frontend/next.config.js:1-8](file://frontend/next.config.js#L1-L8)
- [frontend/tsconfig.json:1-22](file://frontend/tsconfig.json#L1-L22)
- [frontend/tailwind.config.ts:1-19](file://frontend/tailwind.config.ts#L1-L19)
- [frontend/postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [frontend/app/globals.css:1-6](file://frontend/app/globals.css#L1-L6)
- [frontend/package.json:1-26](file://frontend/package.json#L1-L26)

章节来源
- [frontend/next.config.js:1-8](file://frontend/next.config.js#L1-L8)
- [frontend/tsconfig.json:1-22](file://frontend/tsconfig.json#L1-L22)
- [frontend/tailwind.config.ts:1-19](file://frontend/tailwind.config.ts#L1-L19)
- [frontend/postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [frontend/app/globals.css:1-6](file://frontend/app/globals.css#L1-L6)
- [frontend/package.json:1-26](file://frontend/package.json#L1-L26)

## 性能考虑
- 代码分割：利用 App Router 的路由层级与组件拆分，天然支持按需加载与代码分割。
- 静态导出：next.config.js 启用静态导出，减少运行时开销，利于 CDN 加速与首屏性能。
- 样式体积控制：Tailwind safelist 避免动态颜色类被裁剪，同时建议仅引入必要类，降低 CSS 体积。
- 图片优化：当前关闭图片优化，若后续接入图片服务，建议开启优化与格式转换以减小体积。
- 交互组件：筛选栏使用客户端状态，建议在数据量增大时考虑服务端筛选或缓存策略，避免不必要的重渲染。

## 故障排查指南
- 样式未生效：检查 Tailwind 配置的 content 扫描范围与 safelist 是否覆盖动态类名；确认 PostCSS 插件链正确加载。
- 路由异常：确认页面文件命名与路径符合 App Router 约定；如使用动态路由，确保参数命名与页面文件一致。
- 构建失败：核对 next.config.js 的静态导出配置与 images 设置；检查 TypeScript 编译选项与路径别名。
- API 无法访问：当前 API 客户端返回 Mock 数据，如需对接后端，请替换 fetch 调用并确保 NEXT_PUBLIC_API_BASE 环境变量可用。

章节来源
- [frontend/tailwind.config.ts:1-19](file://frontend/tailwind.config.ts#L1-L19)
- [frontend/postcss.config.js:1-7](file://frontend/postcss.config.js#L1-L7)
- [frontend/next.config.js:1-8](file://frontend/next.config.js#L1-L8)
- [frontend/tsconfig.json:1-22](file://frontend/tsconfig.json#L1-L22)
- [frontend/lib/api.ts:1-30](file://frontend/lib/api.ts#L1-L30)

## 结论
本项目以 Next.js App Router 为基础，采用根布局统一注入与页面组件化组织，结合 Tailwind CSS 与 PostCSS 实现高效样式开发。当前通过 Mock 数据完成前端交互与视觉验证，后续可平滑替换为真实 API 调用。构建配置采用静态导出模式，便于在 CDN 环境下稳定部署。整体架构清晰、职责分离明确，具备良好的扩展性与维护性。

## 附录
- 动态路由页面：存在 work[id] 页面文件，可用于作品详情页的路由组织与数据加载策略设计。
- 类型声明：next-env.d.ts 引入 Next.js 与图片类型声明，确保类型安全。

章节来源
- [frontend/app/work[id]/page.tsx](file://frontend/app/work%5Bid%5D/page.tsx)
- [frontend/next-env.d.ts:1-3](file://frontend/next-env.d.ts#L1-L3)