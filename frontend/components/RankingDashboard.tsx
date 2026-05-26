'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { RankItem } from '@/lib/mock';
import {
  exportRankings, fetchCrawlerStatus, fetchRankings, fetchRankingDates, fetchRankingStats,
  fetchSettings, fetchTags, fetchWorkDetail, fetchWorkTrend,
  runCrawler, setFollow, type CrawlerStatus as CrawlerStatusData,
  type RankingDateItem, type RankingFilters as RankingFilterState, type RankingStats, type TagItem, type TrendPoint,
} from '@/lib/api';
import { RankingFilters } from './RankingFilters';
import { RankingTable } from './RankingTable';
import { StatsCards } from './StatsCards';

const initialFilters: RankingFilterState = {
  title: '',
  content: '',
  author: '',
  category: 'all',
  tag: '',
  sort: 'score',
  // 留空 → 后端自动返回最新一日的榜单；用户手动选日期时再覆盖
  date: '',
  limit: 50,
  offset: 0,
  period: 'day',
};

export function RankingDashboard({ initialTitle = '', initialPlatform = '' }: { initialTitle?: string; initialPlatform?: string }) {
  const startFilters: RankingFilterState = {
    ...initialFilters,
    ...(initialTitle ? { title: initialTitle } : {}),
    ...(initialPlatform ? { author: initialPlatform } : {}),
  };

  const [filters, setFilters] = useState<RankingFilterState>(startFilters);
  const [items, setItems] = useState<RankItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [crawler, setCrawler] = useState<CrawlerStatusData | null>(null);
  const [followedIds, setFollowedIds] = useState<Set<number>>(new Set());
  const [trend, setTrend] = useState<{ work: RankItem; points: TrendPoint[] } | null>(null);
  const [detail, setDetail] = useState<{ work: RankItem; tags: string[] } | null>(null);
  const [stats, setStats] = useState<RankingStats | null>(null);
  const [dates, setDates] = useState<RankingDateItem[]>([]);
  const [allTags, setAllTags] = useState<TagItem[]>([]);
  // 周/月榜的「数据积累」状态：当后端返回 window_days > actual_days_span 时提示用户
  const [windowInfo, setWindowInfo] = useState<{ window_days?: number; actual_days_span?: number; period?: string } | null>(null);

  const page = useMemo(() => Math.floor(filters.offset / filters.limit) + 1, [filters.offset, filters.limit]);

  const loadRankings = async (nextFilters = filters) => {
    setLoading(true);
    try {
      const data = await fetchRankings(nextFilters);
      setItems(data.items);
      setTotal(data.total ?? data.items.length);
      setWindowInfo({
        window_days: data.window_days,
        actual_days_span: data.actual_days_span,
        period: data.period ?? nextFilters.period,
      });
      // 把后端实际命中的日期回填到 filters.date，避免下次轮询/刷新仍查旧日期
      if (data.date) {
        setFilters(prev => (prev.date === data.date ? prev : { ...prev, date: data.date as string }));
      }
      if (data.fallback) {
        setNotice(`后端数据库不可用，当前为空：${data.message ?? ''}`);
      } else if (data.items.length === 0) {
        setNotice(`后端无榜单数据（${data.date ?? '最新'}），请先执行抓取`);
      } else {
        const _now = new Date();
        const _ts = `${_now.getFullYear()}-${String(_now.getMonth()+1).padStart(2,'0')}-${String(_now.getDate()).padStart(2,'0')} ${String(_now.getHours()).padStart(2,'0')}:${String(_now.getMinutes()).padStart(2,'0')}`;
        setNotice(`榜单已加载（${_ts}，共 ${data.total} 部）`);
      }
      // 同步刷新顶部统计卡片
      try {
        const s = await fetchRankingStats(data.date ?? undefined, nextFilters.period ?? 'day');
        setStats(s);
      } catch {
        setStats(null);
      }
    } catch (error) {
      setItems([]);
      setTotal(0);
      setStats(null);
      setNotice(`后端请求失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const loadDates = async (category = filters.category) => {
    try {
      const data = await fetchRankingDates(category);
      setDates(data.items);
    } catch {
      setDates([]);
    }
  };

  const loadTags = async () => {
    try {
      const data = await fetchTags(200);
      setAllTags(data.items ?? []);
    } catch {
      setAllTags([]);
    }
  };

  const loadCrawler = async () => {
    try {
      const data = await fetchCrawlerStatus();
      setCrawler(data.item);
      return data.item;
    } catch {
      setCrawler(null);
      return null;
    }
  };

  // 刷新节奏控制：
  // - 默认每 30s 轮询一次爬虫状态（可在系统设置中自定义）
  // - running=true 时加快到每 5s，状态从 running 变为空闲后自动刷新一次榜单
  // - updated_at 变化也会触发榜单刷新
  const pollState = useRef<{ updatedAt?: string; wasRunning: boolean; lastFinishedAt?: number }>({ wasRunning: false });
  const intervalRef = useRef<number>(1); // 默认 1 小时，启动时从设置读取
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  // 供 handleCrawl 主动触发一次快速轮询，避免 30s tick 错过 running 窗口
  const triggerTickRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    // 从系统设置获取轮询间隔
    fetchSettings().then(s => {
      if (s?.ranking_refresh_interval) intervalRef.current = s.ranking_refresh_interval;
    }).catch(() => {});

    const tick = async () => {
      const item = await loadCrawler();
      const isRunning = !!item?.running;
      const updatedAt = item?.updated_at;
      const finishedAt = item?.last_finish?.finishedAt;
      const prev = pollState.current;

      const becameIdle = prev.wasRunning && !isRunning;
      const updatedChanged = !!updatedAt && updatedAt !== prev.updatedAt;
      // 新增：检测 last_finish.finishedAt 变化，兑底 wasRunning 错过场景
      const finishedChanged = !!finishedAt && prev.lastFinishedAt !== undefined && finishedAt !== prev.lastFinishedAt;
      if (becameIdle || updatedChanged || finishedChanged) {
        // 自动刷新强制清空 date，确保拿到爬虫最新生成日期的数据（之后会被回填）
        loadRankings({ ...filtersRef.current, date: '', offset: 0 });
        loadDates(filtersRef.current.category);
        if (becameIdle || finishedChanged) setNotice('后台爬虫已完成，榜单已自动刷新');
      }

      pollState.current = { updatedAt, wasRunning: isRunning, lastFinishedAt: finishedAt ?? prev.lastFinishedAt };

      if (!stopped) {
        const interval = isRunning ? 5_000 : intervalRef.current * 3600_000;
        timer = setTimeout(tick, interval);
      }
    };

    triggerTickRef.current = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      tick();
    };

    tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadRankings(startFilters);
    loadDates('all');
    loadTags();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patchFilters = (patch: Partial<RankingFilterState>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    if ('category' in patch || 'tag' in patch || 'sort' in patch || 'date' in patch || 'period' in patch) {
      loadRankings(next);
    }
    if ('category' in patch) {
      loadDates(next.category);
    }
  };

  const handleSearch = () => loadRankings({ ...filters, offset: 0 });

  const handleReset = () => {
    setFilters(startFilters);
    setTrend(null);
    setDetail(null);
    loadRankings(startFilters);
  };

  const handleExport = async () => {
    setLoading(true);
    try {
      const blob = await exportRankings(filters);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'hongguo-rank.csv';
      link.click();
      URL.revokeObjectURL(url);
      setNotice('已从后端导出当前筛选结果');
    } catch (error) {
      setNotice(`导出失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCrawl = async () => {
    setLoading(true);
    try {
      const result = await runCrawler('auto');
      if (result.busy) {
        setNotice(result.message ?? '已有爬虫任务在执行中，请稍候');
      } else if (result.status === 'running') {
        setNotice(result.message ?? '爬虫已在后台启动，完成后榜单会自动刷新');
        // 关键修复：显式标记为 running，并立即触发一次快速轮询，避免 30s tick 错过 running 窗口导致 notice 卡住
        pollState.current.wasRunning = true;
        setTimeout(() => triggerTickRef.current?.(), 2_000);
      } else {
        setNotice(result.message ?? `抓取完成${result.duration_ms ? `，耗时 ${result.duration_ms}ms` : ''}`);
      }
      await loadCrawler();
      if (result.status !== 'running') {
        // 抓取完成后强制清空 date，确保拿到爬虫今日生成的最新数据
        await loadRankings({ ...filters, date: '', offset: 0 });
        await loadDates(filters.category);
      }
    } catch (error) {
      setNotice(`抓取失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (nextPage: number) => {
    const next = { ...filters, offset: (nextPage - 1) * filters.limit };
    setFilters(next);
    loadRankings(next);
  };

  const handleTrend = async (work: RankItem) => {
    setLoading(true);
    try {
      const data = await fetchWorkTrend(work.id);
      setTrend({ work, points: data.items });
      setDetail(null);
      setNotice(`已读取《${work.title}》趋势数据`);
    } catch (error) {
      setNotice(`趋势读取失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleFollow = async (work: RankItem) => {
    const nextFollowed = !followedIds.has(work.id);
    try {
      const data = await setFollow(work.id, nextFollowed);
      setFollowedIds(prev => {
        const next = new Set(prev);
        if (data.followed) next.add(work.id);
        else next.delete(work.id);
        return next;
      });
      setNotice(data.followed ? `已关注《${work.title}》` : `已取消关注《${work.title}》`);
    } catch (error) {
      setNotice(`关注操作失败：${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const handleInspect = async (work: RankItem) => {
    setLoading(true);
    try {
      const data = await fetchWorkDetail(work.id);
      setDetail({ work: data.work, tags: data.tags.map(tag => tag.name) });
      setTrend(null);
      setNotice(`已读取《${work.title}》后端详情`);
    } catch (error) {
      setNotice(`详情读取失败：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <StatsCards stats={stats} period={filters.period ?? 'day'} />
      <RankingFilters
        filters={filters}
        loading={loading}
        dates={dates}
        availableTags={allTags}
        onChange={patchFilters}
        onSearch={handleSearch}
        onReset={handleReset}
        onExport={handleExport}
        onRefresh={() => loadRankings({ ...filters, date: '', offset: 0 })}
      />
      {notice ? (
        <div className="border-b border-[var(--border-color)] bg-[var(--bg-card-alt)] px-5 py-2 text-xs text-[var(--text-secondary)]">
          {notice}
        </div>
      ) : null}
      {windowInfo && windowInfo.period && windowInfo.period !== 'day'
        && typeof windowInfo.window_days === 'number'
        && typeof windowInfo.actual_days_span === 'number'
        && windowInfo.actual_days_span < windowInfo.window_days ? (
        <div className="border-b border-[var(--border-color)] bg-amber-500/10 px-5 py-2 text-xs text-amber-300">
          数据积累中：{windowInfo.period === 'week' ? '周' : '月'}榜窗口 {windowInfo.window_days} 天，目前 rank_history 仅有 {windowInfo.actual_days_span} 天数据。
          在满 {windowInfo.window_days} 天之前，周/月榜与同窗口内的其他榜可能顺序相同——这不是 bug，是数据量不足的必然结果。
        </div>
      ) : null}
      {trend ? <TrendDrawer work={trend.work} points={trend.points} onClose={() => setTrend(null)} /> : null}
      {detail ? <DetailDrawer work={detail.work} tags={detail.tags} onClose={() => setDetail(null)} /> : null}
      <RankingTable
        items={items}
        total={total}
        page={page}
        pageSize={filters.limit}
        loading={loading}
        followedIds={followedIds}
        onPageChange={handlePageChange}
        onTrend={handleTrend}
        onFollow={handleFollow}
        onInspect={handleInspect}
      />
    </>
  );
}

function TrendDrawer({ work, points, onClose }: { work: RankItem; points: TrendPoint[]; onClose: () => void }) {
  const max = Math.max(...points.map(point => point.play_delta), 1);

  return (
    <section className="border-b border-[var(--border-color)] bg-[var(--bg-card)] px-5 py-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">《{work.title}》播放日增趋势</div>
          <div className="text-xs text-[var(--text-muted)]">数据来自后端 /api/works/{work.id}/trend</div>
        </div>
        <button onClick={onClose} className="rounded border border-[var(--border-color)] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex h-28 items-end gap-2">
        {points.map(point => (
          <div key={point.snapshot_date} className="flex h-full flex-1 flex-col justify-end gap-1">
            <div
              className="w-full rounded-t bg-[var(--accent)]"
              style={{ height: `${Math.max(8, point.play_delta / max * 100)}%` }}
              title={`${point.snapshot_date}: +${point.play_delta}`}
            />
            <span className="text-center text-[10px] text-[var(--text-muted)]">{point.snapshot_date.slice(5)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DetailDrawer({ work, tags, onClose }: { work: RankItem; tags: string[]; onClose: () => void }) {
  return (
    <section className="border-b border-[var(--border-color)] bg-[var(--bg-card)] px-5 py-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-[var(--text-primary)]">后端详情：{work.title}</div>
          <div className="text-xs text-[var(--text-muted)]">来源 ID：{work.source_id}</div>
        </div>
        <button onClick={onClose} className="rounded border border-[var(--border-color)] p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 text-xs text-[var(--text-secondary)] md:grid-cols-4">
        <Info label="分类" value={work.category} />
        <Info label="播放" value={String(work.play_count ?? 0)} />
        <Info label="点赞" value={String(work.like_count ?? 0)} />
        <Info label="标签" value={tags.join(' / ') || '-'} />
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-[var(--border-color)] bg-[var(--bg-card-alt)] px-3 py-2">
      <div className="text-[11px] text-[var(--text-muted)]">{label}</div>
      <div className="mt-1 font-semibold text-[var(--text-primary)]">{value}</div>
    </div>
  );
}
