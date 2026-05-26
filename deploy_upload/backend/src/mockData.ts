/**
 * 类型定义模块。
 * 历史上这里曾经放置 mock 假数据用于本地预览，现在已全部清除。
 * 系统的数据唯一来源是 MySQL（rank_history / daily_snapshots / works 等表）。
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
  last_on_list: string;
}

export interface RankingQuery {
  title?: string;
  content?: string;
  author?: string;
  category?: Category;
  tag?: string;
  sort?: string;
  limit?: number;
  offset?: number;
  /** 榜单周期：day=日榜（默认），week=近 7 日聚合周榜，month=近 30 日聚合月榜 */
  period?: 'day' | 'week' | 'month';
}

/**
 * 当 MySQL 不可用时，向调用方返回空的榜单结构而不是假数据。
 * 前端会根据 fallback=true 显示明确的"数据库不可用"提示。
 */
export function emptyRankings(query: RankingQuery) {
  return { total: 0, items: [] as RankItem[] };
}

/** 关注集合：仅在内存中维护，重启即清空。不属于 mock。 */
export const followedIds = new Set<number>();
