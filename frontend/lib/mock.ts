/**
 * 类型 & 静态 UI 配置。历史 mock 假数据已全部删除：
 * 系统的唯一数据来源是后端 API（最终落地于 MySQL）。
 */
export type Category = 'all' | 'ai' | '2d' | '3d';

export interface RankItem {
  id: number;
  rank: number;
  title: string;
  cover_url: string;
  category: Exclude<Category, 'all'>;
  tags: string[];
  author: string;
  source_id: string;
  content: string;
  score: number;
  play_count: number;
  like_count: number;
  collect_count: number;
  comment_count: number;
  play_delta: number;
  episode_count: number;
  update_status: string;
  consecutive_days: number;
  total_days: number;
  /** 首次上榜日期 */
  first_on_list?: string;
  /** 最近上榜日期 */
  last_on_list: string;
  /** 作品发布日期（来自源平台，可能为空） */
  published_at?: string;
  /** 排名升降变化（正=上升，负=下降，null/undefined=新上榜或无数据） */
  rank_change?: number | null;
}

export interface TrendItem {
  id: number;
  rank: number;
  title: string;
  category: Exclude<Category, 'all'>;
  growth_pct: number;
}

export interface LongestItem {
  id: number;
  title: string;
  category: Exclude<Category, 'all'>;
  consecutive_days: number;
}

/** 推荐标签：作为 UI 默认呈现的静态推荐项，不属于业务数据。 */
export const POPULAR_TAGS = ['豪门', '逆袭', '重生', '甜宠', '古风', '都市', '悬疑', '女频'];

/** 分类 → 颜色映射。属于 UI 主题配置，不是数据。 */
export const CAT_STYLE: Record<Exclude<Category, 'all'>, { label: string; chip: string }> = {
  ai:   { label: 'AI仿真', chip: 'bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30' },
  '2d': { label: '2D漫剧', chip: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  '3d': { label: '3D漫剧', chip: 'bg-cyan-500/20 text-cyan-600 border-cyan-500/30' },
};

export const CATEGORIES: { key: Category; label: string; chip: string }[] = [
  { key: 'all',  label: '全部',   chip: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  { key: 'ai',   label: 'AI仿真', chip: 'bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30' },
  { key: '2d',   label: '2D漫剧', chip: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  { key: '3d',   label: '3D漫剧', chip: 'bg-cyan-500/20 text-cyan-600 border-cyan-500/30' },
];
