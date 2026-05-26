'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchTrends, fetchCrawlerStatus, fetchSettings } from '@/lib/api';

/* ---------- Types ---------- */
interface RankPoint { date: string; rank: number }
interface RankLine { work_id: number; title: string; points: RankPoint[] }
interface DailyBar { date: string; plays: number }
interface RankMovement { work_id: number; title: string; from_rank: number; to_rank: number }
interface TrendTableRow {
  id: number; title: string; author: string;
  first_rank: number | null; last_rank: number | null;
  change: number | null; days_on: number; period_days: number; total_plays: number;
}
interface Stats { period_days: number; tracked_count: number; late_rush_count: number; sustained_count: number }
interface TrendData {
  stats: Stats; dates: string[]; rank_lines: RankLine[]; daily_bars: DailyBar[];
  fastest_rise: RankMovement[]; fastest_fall: RankMovement[]; late_rush: RankMovement[];
  trend_table: TrendTableRow[];
}

/* ---------- Color palette (reference-matched) ---------- */
const LINE_COLORS = [
  '#22d3ee', '#f472b6', '#a78bfa', '#fbbf24', '#34d399',
  '#fb923c', '#60a5fa', '#e879f9', '#4ade80', '#f87171',
  '#818cf8', '#facc15',
];
const BAR_COLOR = '#2a3a4e'; // dark slate blue for bars (matching reference)

/* ---------- Helpers ---------- */
function compact(value: number) {
  if (value >= 100000000) return `${(value / 100000000).toFixed(1)}亿`;
  if (value >= 10000) return `${(value / 10000).toFixed(value >= 100000 ? 0 : 1)}w`;
  return String(value);
}

/* ---------- Main Component ---------- */
const DAY_OPTIONS = [3, 7, 14, 30] as const;

export function TrendOverview() {
  const [data, setData] = useState<TrendData | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<number>(7);
  const daysRef = useRef(days);
  daysRef.current = days;

  useEffect(() => { load(days); }, [days]);

  async function load(d: number) {
    setLoading(true);
    try {
      const res = await fetchTrends(d);
      setData(res as any);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  // 轮询爬虫状态，完成后自动刷新K线图
  const pollRef = useRef<{ wasRunning: boolean; lastFinishedAt?: number }>({ wasRunning: false });
  const intervalRef = useRef<number>(30); // 默认 30 秒
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    // 从设置获取刷新间隔
    fetchSettings().then(s => {
      if (s?.kline_refresh_interval) intervalRef.current = s.kline_refresh_interval;
    }).catch(() => {});

    const tick = async () => {
      try {
        const res = await fetchCrawlerStatus();
        const item = res?.item;
        const isRunning = !!item?.running;
        const finishedAt = item?.last_finish?.finishedAt;
        const prev = pollRef.current;

        const becameIdle = prev.wasRunning && !isRunning;
        const finishedChanged = !!finishedAt && prev.lastFinishedAt !== undefined && finishedAt !== prev.lastFinishedAt;

        if (becameIdle || finishedChanged) {
          // 爬虫完成，刷新K线数据
          load(daysRef.current);
        }

        pollRef.current = { wasRunning: isRunning, lastFinishedAt: finishedAt ?? prev.lastFinishedAt };

        if (!stopped) {
          timer = setTimeout(tick, isRunning ? 5_000 : intervalRef.current * 1000);
        }
      } catch {
        if (!stopped) timer = setTimeout(tick, intervalRef.current * 1000);
      }
    };

    tick();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, []);

  // 仅首次加载（data 为 null）时显示全屏 loading，后续刷新保持已有图表不动
  if (!data && loading) {
    return <div className="flex h-96 items-center justify-center text-sm text-[var(--text-muted)]">加载趋势数据...</div>;
  }
  if (!data || !data.dates?.length) {
    return <div className="flex h-96 items-center justify-center text-sm text-[var(--text-muted)]">暂无趋势数据</div>;
  }

  const { stats, dates, rank_lines, daily_bars, fastest_rise, fastest_fall, late_rush, trend_table } = data;

  return (
    <div className="space-y-4">
      {/* Header - no card wrapper, directly on page like reference */}
      <header className="flex items-start justify-between px-1">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-cyan-500/70">SEVEN DAY SIGNAL BOARD</p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">AI短剧变化趋势榜</h1>
        </div>
        <button onClick={() => load(days)} disabled={loading}
          className={`rounded-md border border-[var(--border-color)] px-4 py-1.5 text-xs text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}>
          {loading ? '刷新中...' : '刷新K线图'}
        </button>
      </header>

      {/* Main Grid: Chart + Sidebar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[5fr_2fr] lg:items-stretch">
        {/* Left: K-line chart — fill available space */}
        <section className="flex flex-col rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 min-h-0">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">排名 K 线趋势</h2>
            <div className="flex items-center gap-2">
              <p className="mr-2 text-[10px] text-[var(--text-muted)]">柱形是每日新增播放总量，彩线越靠上代表排名越高</p>
              {/* Time span selector */}
              <div className="flex rounded-md border border-[var(--border-color)] text-[11px]">
                {DAY_OPTIONS.map(d => (
                  <button key={d} onClick={() => setDays(d)}
                    className={`px-2.5 py-1 transition ${
                      days === d
                        ? 'bg-[var(--accent)] text-white font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--accent)]/10'
                    } ${d === DAY_OPTIONS[0] ? 'rounded-l-md' : ''} ${d === DAY_OPTIONS[DAY_OPTIONS.length - 1] ? 'rounded-r-md' : ''}`}>
                    {d}天
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex-1 min-h-0 w-full">
            <RankKLineChart dates={dates} rankLines={rank_lines} dailyBars={daily_bars} />
          </div>
        </section>

        {/* Right: Stats + Rise/Fall lists */}
        <aside className="space-y-3">
          {/* Stats cards - 2x2 */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="统计区间" value={`${stats.period_days}天`} />
            <StatCard label="跟踪作品" value={String(stats.tracked_count)} />
            <StatCard label="后程冲榜" value={String(stats.late_rush_count)} />
            <StatCard label="持续在榜" value={String(stats.sustained_count)} />
          </div>
          {/* 涨幅最快 */}
          <MovementList title="涨幅最快" items={fastest_rise} type="rise" />
          {/* 回落最快 */}
          <MovementList title="回落最快" items={fastest_fall} type="fall" />
          {/* 后程冲榜 */}
          {late_rush.length > 0 && <MovementList title="后程冲榜" items={late_rush} type="late" />}
        </aside>
      </div>

      {/* Trend Table */}
      <section className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">综合趋势榜单</h2>
          <p className="text-[10px] text-[var(--text-muted)]">按在榜天数、末日排名、播放增量综合排序</p>
        </div>
        <TrendTable rows={trend_table} />
      </section>
    </div>
  );
}

/* ---------- Sub Components ---------- */

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-4 text-center">
      <div className="text-[10px] text-[var(--text-muted)]">{label}</div>
      <div className="mt-1.5 text-3xl font-bold text-[var(--text-primary)]">{value}</div>
    </div>
  );
}

function MovementList({ title, items, type }: { title: string; items: RankMovement[]; type: 'rise' | 'fall' | 'late' }) {
  return (
    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-3">
      <h3 className="mb-2.5 text-sm font-bold text-[var(--text-primary)]">{title}</h3>
      <div className="space-y-1.5">
        {items.slice(0, 10).map((item, idx) => (
          <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
            <span className="min-w-0 flex-1 truncate text-[var(--text-secondary)]">{item.title}</span>
            <span className="shrink-0 font-mono text-[var(--text-muted)]">
              #{item.from_rank} → #{item.to_rank}
            </span>
          </div>
        ))}
        {items.length === 0 && <div className="py-2 text-center text-[10px] text-[var(--text-muted)]">暂无数据</div>}
      </div>
    </div>
  );
}

function TrendTable({ rows }: { rows: TrendTableRow[] }) {
  if (rows.length === 0) return <div className="py-8 text-center text-xs text-[var(--text-muted)]">暂无数据</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12px]">
        <thead>
          <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)]">
            <th className="px-3 py-2.5 font-medium">#</th>
            <th className="px-3 py-2.5 font-medium">作品</th>
            <th className="px-3 py-2.5 font-medium text-center">首日</th>
            <th className="px-3 py-2.5 font-medium text-center">末日</th>
            <th className="px-3 py-2.5 font-medium text-center">变化</th>
            <th className="px-3 py-2.5 font-medium text-center">在榜</th>
            <th className="px-3 py-2.5 font-medium text-right">累计新增</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => {
            const changeEl = row.change == null
              ? <span className="rounded bg-[var(--accent)]/20 px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">NEW</span>
              : row.change > 0
                ? <span className="font-semibold text-[var(--success)]">上升 {row.change}</span>
                : row.change < 0
                  ? <span className="font-semibold text-[var(--danger)]">下降 {Math.abs(row.change)}</span>
                  : <span className="text-[var(--text-muted)]">持平</span>;
            return (
              <tr key={row.id} className="border-b border-[var(--border-color)]/30 transition hover:bg-white/[0.02]">
                <td className="px-3 py-3 text-base font-bold text-[var(--accent)]">{idx + 1}</td>
                <td className="px-3 py-3">
                  <div className="text-[13px] font-medium text-[var(--text-primary)]">{row.title}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">{row.author}</div>
                </td>
                <td className="px-3 py-3 text-center font-mono text-[var(--text-secondary)]">
                  {row.first_rank != null ? `#${row.first_rank}` : '—'}
                </td>
                <td className="px-3 py-3 text-center font-mono text-[var(--text-secondary)]">
                  {row.last_rank != null ? `#${row.last_rank}` : '—'}
                </td>
                <td className="px-3 py-3 text-center">{changeEl}</td>
                <td className="px-3 py-3 text-center text-[var(--text-secondary)]">{row.days_on}/{row.period_days}</td>
                <td className="px-3 py-3 text-right font-mono text-[var(--text-secondary)]">{compact(row.total_plays)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- K-Line Chart (SVG) - Category Axis Layout v4 ---------- */
function RankKLineChart({ dates: apiDates, rankLines, dailyBars }: { dates: string[]; rankLines: RankLine[]; dailyBars: DailyBar[] }) {
  // --- Build UNIFIED X-axis from all data sources (fixes date mismatch bug) ---
  const allDateSet = new Set<string>();
  apiDates.forEach(d => allDateSet.add(d.slice(0, 10)));
  dailyBars.forEach(b => allDateSet.add(b.date.slice(0, 10)));
  rankLines.forEach(l => l.points.forEach(p => allDateSet.add(p.date.slice(0, 10))));
  const dates = Array.from(allDateSet).sort(); // sorted chronologically

  // --- Dimensions ---
  const chartW = 880;
  const chartH = 420;
  const pad = { top: 24, bottom: 40, left: 36, right: 140 };
  const innerW = chartW - pad.left - pad.right;
  const innerH = chartH - pad.top - pad.bottom;

  // --- Category X-axis: each date = 1 equal-width slot ---
  const numSlots = dates.length;
  const slotW = innerW / Math.max(numSlots, 1);

  // Lookup: date string -> slot index
  const dateIndexMap = new Map<string, number>();
  dates.forEach((d, i) => { dateIndexMap.set(d, i); });

  // Single shared X function for bars AND lines
  function getSlotCenterX(dateStr: string): number {
    const nd = dateStr.slice(0, 10);
    const idx = dateIndexMap.get(nd);
    if (idx === undefined) {
      // Fallback: try substring match
      for (const [key, val] of dateIndexMap.entries()) {
        if (nd.endsWith(key.slice(5)) || key.endsWith(nd.slice(5))) {
          return pad.left + slotW * val + slotW / 2;
        }
      }
      return pad.left + slotW / 2; // absolute fallback: first slot
    }
    return pad.left + slotW * idx + slotW / 2;
  }

  // --- Shared Y-axis: rank 1 at top, rank 30 at bottom ---
  const maxRank = 30;
  function rankToY(rank: number): number {
    return pad.top + ((rank - 1) / (maxRank - 1)) * innerH;
  }

  // --- Bars: grow from bottom of SAME innerH area, max 85% height ---
  const maxPlays = Math.max(...dailyBars.map(b => b.plays), 1);
  const barMaxH = innerH * 0.85; // bars reach into rank #3-#5 zone
  const barW = slotW * 0.6; // 60% of slot width
  const barBottom = pad.top + innerH; // same bottom as rank #30 line

  // Smooth curve (Catmull-Rom spline)
  function smoothPath(pts: { x: number; y: number }[]): string {
    if (pts.length < 2) return '';
    if (pts.length === 2) return `M${pts[0].x},${pts[0].y} L${pts[1].x},${pts[1].y}`;
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(i - 1, 0)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(i + 2, pts.length - 1)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    return d;
  }

  // --- Right-side label anti-overlap (min 14px gap, bidirectional push) ---
  const labelEntries: { lineIdx: number; naturalY: number; y: number; title: string; color: string }[] = [];
  rankLines.forEach((line, lineIdx) => {
    const sorted = [...line.points].sort((a, b) => {
      const ai = dateIndexMap.get(a.date.slice(0, 10)) ?? -1;
      const bi = dateIndexMap.get(b.date.slice(0, 10)) ?? -1;
      return ai - bi;
    });
    const lastPt = sorted[sorted.length - 1];
    if (lastPt) {
      const ny = rankToY(lastPt.rank);
      labelEntries.push({ lineIdx, naturalY: ny, y: ny, title: line.title, color: LINE_COLORS[lineIdx % LINE_COLORS.length] });
    }
  });
  labelEntries.sort((a, b) => a.naturalY - b.naturalY);
  const minGap = 14;
  for (let i = 1; i < labelEntries.length; i++) {
    if (labelEntries[i].y - labelEntries[i - 1].y < minGap) {
      labelEntries[i].y = labelEntries[i - 1].y + minGap;
    }
  }
  // Clamp bottom overflow back up
  const maxLabelY = pad.top + innerH + 10;
  if (labelEntries.length && labelEntries[labelEntries.length - 1].y > maxLabelY) {
    labelEntries[labelEntries.length - 1].y = maxLabelY;
    for (let i = labelEntries.length - 2; i >= 0; i--) {
      if (labelEntries[i].y > labelEntries[i + 1].y - minGap) {
        labelEntries[i].y = labelEntries[i + 1].y - minGap;
      }
    }
  }
  const labelYMap = new Map(labelEntries.map(l => [l.lineIdx, l.y]));
  const labelAreaX = pad.left + innerW;

  return (
    <div className="w-full h-full">
      <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        {/* === LAYER 1: Bars (background, one per date slot, sharing innerH with lines) === */}
        {dailyBars.map((bar, i) => {
          const x = getSlotCenterX(bar.date);
          const h = Math.max((bar.plays / maxPlays) * barMaxH, 6);
          return (
            <g key={`bar-${i}`}>
              <rect x={x - barW / 2} y={barBottom - h} width={barW} height={h}
                fill={BAR_COLOR} rx="4" />
              <text x={x} y={barBottom - h - 8}
                textAnchor="middle" fontSize="10" fill="var(--text-muted)" fontWeight="500">
                {compact(bar.plays)}
              </text>
            </g>
          );
        })}

        {/* === LAYER 2: Horizontal grid lines + Y-axis rank labels === */}
        {[1, 5, 10, 20, 30].map(rank => {
          const y = rankToY(rank);
          return (
            <g key={`grid-${rank}`}>
              <line x1={pad.left} x2={labelAreaX} y1={y} y2={y}
                stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <text x={pad.left - 6} y={y + 4} textAnchor="end"
                fontSize="10" fill="var(--text-muted)" fontWeight="500">
                #{rank}
              </text>
            </g>
          );
        })}

        {/* === LAYER 3: Rank lines (sharing same X slots and Y range) === */}
        {rankLines.map((line, lineIdx) => {
          const color = LINE_COLORS[lineIdx % LINE_COLORS.length];
          const sorted = [...line.points].sort((a, b) => {
            const ai = dateIndexMap.get(a.date.slice(0, 10)) ?? -1;
            const bi = dateIndexMap.get(b.date.slice(0, 10)) ?? -1;
            return ai - bi;
          });
          if (sorted.length === 0) return null;

          // Use SAME getSlotCenterX for line data points
          const pts = sorted.map(p => ({ x: getSlotCenterX(p.date), y: rankToY(p.rank) }));
          const pathD = sorted.length >= 2 ? smoothPath(pts) : '';

          const lastPt = sorted[sorted.length - 1];
          const lx = getSlotCenterX(lastPt.date);
          const lastNaturalY = rankToY(lastPt.rank);
          const labelY = labelYMap.get(lineIdx) ?? lastNaturalY;

          return (
            <g key={line.work_id}>
              {pathD && <path d={pathD} fill="none" stroke={color} strokeWidth="2.2"
                strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />}
              {!pathD && sorted.length === 1 && (
                <circle cx={pts[0].x} cy={pts[0].y} r="4" fill={color} opacity="0.9" />
              )}
              {sorted.map((p, pi) => {
                const cx = getSlotCenterX(p.date);
                const cy = rankToY(p.rank);
                return <circle key={pi} cx={cx} cy={cy} r="3.5"
                  fill="var(--bg-card)" stroke={color} strokeWidth="2" />;
              })}
              {/* Dashed connector to right-side label */}
              <line x1={lx + 6} y1={lastNaturalY} x2={labelAreaX + 6} y2={labelY}
                stroke={color} strokeWidth="1" strokeDasharray="4 3" opacity="0.5" />
              <text x={labelAreaX + 10} y={labelY + 4}
                fontSize="10" fill={color} fontWeight="600">
                {line.title.length > 10 ? line.title.slice(0, 10) + '…' : line.title}
              </text>
            </g>
          );
        })}

        {/* === X-axis date labels (centered under each bar slot) === */}
        {dates.map((d, i) => {
          const x = pad.left + slotW * i + slotW / 2;
          return (
            <text key={i} x={x} y={chartH - 12} textAnchor="middle"
              fontSize="11" fill="var(--text-muted)" fontWeight="500">
              {d.slice(5)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
