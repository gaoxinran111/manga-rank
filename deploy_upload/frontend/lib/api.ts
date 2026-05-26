import type { Category, RankItem } from './mock';
import { getToken, clearToken } from './auth';

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE
  ? process.env.NEXT_PUBLIC_API_BASE   // 生产/部署时用绝对 URL
  : '';                                 // 本地开发时用相对路径，由 next.config.js rewrites 代理到后端

export interface RankingFilters {
  title: string;
  content: string;
  author: string;
  category: Category;
  tag: string;
  sort: 'score' | 'play_delta' | 'consecutive_days';
  date: string;
  limit: number;
  offset: number;
  /** 榜单周期：day=日榜，week=近 7 日周榜，month=近 30 日月榜 */
  period: 'day' | 'week' | 'month';
}

export interface RankingResponse {
  date: string | null;
  category: Category;
  total: number;
  items: RankItem[];
  fallback?: boolean;
  message?: string;
  /** 周/月榜窗口实际使用的天数（90 或 30） */
  window_days?: number;
  /** 窗口内实际有 rank_history 记录的天数，小于 window_days 表示「数据积累中」 */
  actual_days_span?: number;
  /** day | week | month */
  period?: 'day' | 'week' | 'month';
}

export interface TrendPoint {
  snapshot_date: string;
  rank_position: number;
  score: number;
  play_count: number;
  like_count: number;
  play_delta: number;
}

export interface CrawlerStatus {
  source?: string;
  batch?: string;
  item_count?: number;
  status?: string;
  message?: string;
  updated_at?: string;
  run_date?: string;
  platform?: string;
  duration_ms?: number;
  created_at?: string;
  running?: boolean;
  running_task?: { mode: string; trigger: string; started_at: string } | null;
  last_finish?: { finishedAt: number; mode: string; status: string; message?: string; durationMs: number } | null;
}

function buildSearchParams(filters: Partial<RankingFilters>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '' || value === '全部') continue;
    params.set(key, String(value));
  }
  return params;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> ?? {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    clearToken();
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error('未登录或登录已过期');
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export async function fetchRankings(filters: Partial<RankingFilters>): Promise<RankingResponse> {
  const params = buildSearchParams(filters);
  return requestJson<RankingResponse>(`/api/rankings?${params.toString()}`);
}

export async function exportRankings(filters: Partial<RankingFilters>) {
  const params = buildSearchParams(filters);
  const res = await fetch(`${API_BASE}/api/rankings/export?${params.toString()}`);
  if (!res.ok) throw new Error(await res.text());
  return res.blob();
}

export interface RankingDateItem {
  date: string;
  work_count: number;
}

export interface RankingStats {
  date: string | null;
  start_date?: string;
  period?: string;
  total_works: number;
  new_works: number;
  avg_episodes: number;
  total_play_delta: number;
  update_time: string | null;
  fallback?: boolean;
  message?: string;
}

export async function fetchRankingDates(category: Category = 'all') {
  return requestJson<{ category: Category; items: RankingDateItem[]; fallback?: boolean; message?: string }>(
    `/api/rankings/dates?category=${encodeURIComponent(category)}`,
  );
}

export async function fetchRankingStats(date?: string, period?: string) {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (period && period !== 'day') params.set('period', period);
  const qs = params.toString() ? `?${params.toString()}` : '';
  return requestJson<RankingStats>(`/api/rankings/stats${qs}`);
}

export async function runCrawler(mode: 'real' | 'auto' | 'file' = 'auto') {
  return requestJson<{
    status: string;
    mode: string;
    item_count?: number;
    message?: string;
    duration_ms?: number;
    started_at?: string;
    async?: boolean;
    busy?: boolean;
  }>(
    '/api/crawler/run',
    { method: 'POST', body: JSON.stringify({ mode }) },
  );
}

export async function fetchCrawlerStatus() {
  return requestJson<{ item: CrawlerStatus; fallback?: boolean; message?: string }>('/api/crawler/status');
}

export async function fetchWorkTrend(id: number, days?: number) {
  const q = days ? `?days=${days}` : '';
  return requestJson<{ items: TrendPoint[]; fallback?: boolean }>(`/api/works/${id}/trend${q}`);
}

export async function fetchWorkDetail(id: number) {
  return requestJson<{ work: RankItem & { followed?: boolean }; tags: { id: number; name: string }[]; trend: TrendPoint[] }>(
    `/api/works/${id}`,
  );
}

export async function setFollow(id: number, followed: boolean) {
  return requestJson<{ id: number; followed: boolean }>(`/api/works/${id}/follow`, {
    method: followed ? 'POST' : 'DELETE',
  });
}

export interface TagItem {
  id: number;
  name: string;
  work_count: number;
}

/** GET /api/tags?limit=80  按使用频次返回热门标签 */
export async function fetchTags(limit = 80) {
  return requestJson<{ items: TagItem[]; fallback?: boolean }>(`/api/tags?limit=${limit}`);
}

/** 趋势聚合数据类型 */
export interface TrendingItem {
  id: number;
  title: string;
  category: string;
  cover_url: string;
  play_delta: number;
  growth_pct: number | null;
}
export interface LongestItem {
  id: number;
  title: string;
  category: string;
  consecutive_days: number;
}
export interface SeriesPoint {
  date: string;
  plays: number;
}
export interface RankPoint { date: string; rank: number }
export interface RankLine { work_id: number; title: string; points: RankPoint[] }
export interface DailyBar { date: string; plays: number }
export interface RankMovement { work_id: number; title: string; from_rank: number; to_rank: number }
export interface TrendTableRow {
  id: number; title: string; author: string;
  first_rank: number | null; last_rank: number | null;
  change: number | null; days_on: number; period_days: number; total_plays: number;
}
export interface TrendStats { period_days: number; tracked_count: number; late_rush_count: number; sustained_count: number }
export interface TrendsResponse {
  stats: TrendStats;
  dates: string[];
  rank_lines: RankLine[];
  daily_bars: DailyBar[];
  fastest_rise: RankMovement[];
  fastest_fall: RankMovement[];
  late_rush: RankMovement[];
  trend_table: TrendTableRow[];
  // 兼容旧字段
  trending: TrendingItem[];
  longest: LongestItem[];
  series: SeriesPoint[];
  fallback?: boolean;
  message?: string;
}

/** GET /api/trends  趋势总览数据 */
export async function fetchTrends(days?: number) {
  const params = days ? `?days=${days}` : '';
  return requestJson<TrendsResponse>(`/api/trends${params}`);
}

/** GET /api/settings  获取系统设置 */
export interface SystemSettings {
  crawler_cron: string;
  crawler_mode: string;
  kline_refresh_interval: number;
  ranking_refresh_interval: number;
  hongguo_url: string;
  api_key_masked: string;
  db_host: string;
  db_name: string;
}
export async function fetchSettings() {
  return requestJson<SystemSettings>('/api/settings');
}
