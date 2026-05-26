'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight, MoreHorizontal, Star } from 'lucide-react';
import { CAT_STYLE, type RankItem } from '@/lib/mock';

const headers = [
  '排名', '作品信息', '标签', '作者/来源', '分类', '内容概要',
  '连续上榜', '累计上榜', '升降变化', '发布时间', '最近上榜', '播放/热度', '日增长率',
  '每小时播放量', '综合分', '状态', '操作',
];

// 红果 CDN 的封面是 HEIC 格式，浏览器无法直接渲染，统一经后端 /api/img-proxy 转 JPEG。
// 非 fqnovelpic / byteimg 域名（含已经是 http(s) 普通图）原样返回。
function resolveCoverSrc(url: string): string {
  if (!url) return url;
  try {
    const u = new URL(url, typeof window !== 'undefined' ? window.location.href : 'http://localhost');
    if (/fqnovelpic\.com$|byteimg\.com$|novelfmpic\.com$/.test(u.hostname)) {
      return `/api/img-proxy?url=${encodeURIComponent(url)}`;
    }
    return url;
  } catch {
    return url;
  }
}

interface RankingTableProps {
  items: RankItem[];
  total: number;
  page: number;
  pageSize: number;
  loading?: boolean;
  followedIds: Set<number>;
  onPageChange: (page: number) => void;
  onTrend: (item: RankItem) => void;
  onFollow: (item: RankItem) => void;
  onInspect: (item: RankItem) => void;
}

export function RankingTable({
  items, total, page, pageSize, loading = false, followedIds,
  onPageChange, onTrend, onFollow, onInspect,
}: RankingTableProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="bg-[var(--bg-card)] px-4 pb-4 pt-2">
      {/* Table info row */}
      <div className="mb-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span className="flex items-center gap-1">
          每小时播放量
          <span className="rounded bg-[var(--bg-card-alt)] px-1.5 py-0.5 text-[10px] border border-[var(--border-color)]">
            更新 1小时 / 6小时
          </span>
        </span>
        {loading && <span className="text-[var(--accent)]">加载中...</span>}
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-[var(--border-color)] glow-border">
        <table className="min-w-[1800px] w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-[var(--bg-table-head)]">
              {headers.map(h => (
                <th key={h} className="whitespace-nowrap border-b border-[var(--border-color)] px-3 py-3 text-[11px] font-semibold text-[var(--text-secondary)]">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <RankingRow
                key={item.id}
                item={item}
                followed={followedIds.has(item.id)}
                onTrend={() => onTrend(item)}
                onFollow={() => onFollow(item)}
                onInspect={() => onInspect(item)}
              />
            ))}
            {!items.length && (
              <tr>
                <td className="px-4 py-12 text-center text-[var(--text-muted)]" colSpan={headers.length}>
                  暂无匹配作品
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="text-[var(--text-muted)]">共 <span className="font-semibold text-[var(--text-primary)]">{total}</span> 条</span>
        <div className="flex items-center gap-1.5">
          <select className="control w-20 h-7 text-[11px]">
            <option>10条/页</option>
            <option>20条/页</option>
            <option>50条/页</option>
          </select>
          <button
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={page <= 1}
            className="inline-flex h-7 items-center gap-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-card)] px-2 text-[var(--text-secondary)] disabled:opacity-40"
          >
            <ChevronLeft className="h-3 w-3" /> 上一页
          </button>
          {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(n => (
            <button
              key={n}
              onClick={() => onPageChange(n)}
              className={`h-7 min-w-7 rounded px-2 text-center ${
                n === page
                  ? 'bg-[var(--accent)] text-white font-medium'
                  : 'border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              {n}
            </button>
          ))}
          {totalPages > 5 && <span className="px-1 text-[var(--text-muted)]">...</span>}
          {totalPages > 5 && (
            <button
              onClick={() => onPageChange(totalPages)}
              className="h-7 min-w-7 rounded border border-[var(--border-color)] bg-[var(--bg-card)] px-2 text-[var(--text-secondary)]"
            >
              {totalPages}
            </button>
          )}
          <button
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
            className="inline-flex h-7 items-center gap-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-card)] px-2 text-[var(--text-secondary)] disabled:opacity-40"
          >
            下一页 <ChevronRight className="h-3 w-3" />
          </button>
          <span className="ml-2 text-[var(--text-muted)]">前往</span>
          <input className="control w-10 h-7 text-center text-[11px]" defaultValue="1" />
          <span className="text-[var(--text-muted)]">页</span>
        </div>
      </div>
    </section>
  );
}

/* ────── Row ────── */
function RankingRow({
  item, followed, onTrend, onFollow, onInspect,
}: { item: RankItem; followed: boolean; onTrend: () => void; onFollow: () => void; onInspect: () => void }) {
  const cat = CAT_STYLE[item.category] ?? { label: item.category ?? '未知', chip: 'bg-slate-500/20 text-slate-400 border-slate-500/30' };
  const rank = Number(item.rank) || 0;
  const score = Number(item.score) || 0;
  const playCount = Number(item.play_count) || 0;
  const likeCount = Number(item.like_count) || 0;
  const playDelta = Number(item.play_delta) || 0;
  const consecutiveDays = Number(item.consecutive_days) || 0;
  const totalDays = Number(item.total_days) || 0;
  // 作者来源：优先使用 API 返回的真实 author，不再写死
  const authorLabel = item.author === 'hongguo' ? '红果短剧' : (item.author || '—');

  return (
    <tr className="border-b border-[var(--border-color)] text-[var(--text-primary)] odd:bg-[var(--bg-card)] even:bg-[var(--bg-card-alt)] hover:bg-[var(--bg-hover)] transition-colors">
      {/* 排名 */}
      <td className="px-3 py-3">
        <RankBadge rank={rank} />
      </td>
      {/* 作品信息 */}
      <td className="min-w-[180px] px-3 py-3">
        <div className="flex items-center gap-2">
          <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-[var(--bg-card-alt)] border border-[var(--border-color)]">
            {item.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolveCoverSrc(item.cover_url)}
                alt={item.title}
                loading="lazy"
                className="h-full w-full object-cover"
                onError={(e) => {
                  // 封面 URL 失效时隐藏图片，恢复为占位背景
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : null}
          </div>
          <div>
            <Link href={`/work/${item.id}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)]">
              {item.title}
            </Link>
            {/* 展示完整作品 ID（红果的 book_id），方便运营在后台检索 */}
            {item.source_id ? (
              <div className="mt-0.5 break-all text-[10px] font-mono text-[var(--text-muted)]" title={String(item.source_id)}>
                ID:{item.source_id}
              </div>
            ) : null}
          </div>
        </div>
      </td>
      {/* 标签 */}
      <td className="max-w-[180px] px-3 py-3">
        <div className="flex flex-wrap gap-1">
          {item.tags.slice(0, 3).map(tag => (
            <span key={tag} className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${tagColor(tag)}`}>
              {tag}
            </span>
          ))}
        </div>
      </td>
      {/* 作者/来源 */}
      <td className="min-w-[120px] px-3 py-3 text-[11px]">
        <div className="text-[var(--text-primary)]">{authorLabel}</div>
        {/* 完整 source_id 已在「作品信息」列展示，这里不再重复截短。需要时 hover 周边列即可查看 */}
      </td>
      {/* 分类 */}
      <td className="px-3 py-3">
        <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold border ${cat.chip}`}>{cat.label}</span>
      </td>
      {/* 内容概要 */}
      <td className="max-w-[200px] px-3 py-3">
        <span className="line-clamp-2 text-[11px] text-[var(--text-secondary)]">{item.content}</span>
      </td>
      {/* 连续上榜（API: consecutive_days） */}
      <td className="whitespace-nowrap px-3 py-3 text-center font-mono text-[11px]">{consecutiveDays}天</td>
      {/* 累计上榜（API: total_days） */}
      <td className="whitespace-nowrap px-3 py-3 text-center font-mono text-[11px]">{totalDays}天</td>
      {/* 升降变化（API: rank_change） */}
      <td className="whitespace-nowrap px-3 py-3">
        <RankChange value={item.rank_change} />
      </td>
      {/* 发布时间（API: published_at，没有则显示—） */}
      <td className="min-w-[100px] whitespace-nowrap px-3 py-3 text-[11px] text-[var(--text-secondary)]">
        {item.published_at || '—'}
      </td>
      {/* 最近上榜（API: last_on_list） */}
      <td className="min-w-[130px] whitespace-nowrap px-3 py-3 text-[11px] text-[var(--text-secondary)]">
        {item.last_on_list || '—'}
      </td>
      {/* 播放/热度 */}
      <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px]">
        {compact(playCount)} / {compact(likeCount)}
      </td>
      {/* 日增长率 */}
      <td className="whitespace-nowrap px-3 py-3">
        <span className="font-mono text-[11px] font-semibold text-[var(--success)]">
          +{Math.round(playDelta / Math.max(playCount - playDelta, 1) * 100)}%
        </span>
      </td>
      {/* 每小时播放量 */}
      <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px]">
        {(playDelta / 24 / 10000).toFixed(1)}w/小时
      </td>
      {/* 综合分 */}
      <td className="px-3 py-3">
        <span className="font-mono text-base font-bold text-[var(--accent-text)]">{score.toFixed(1)}</span>
      </td>
      {/* 状态 */}
      <td className="whitespace-nowrap px-3 py-3">
        <span className="text-[11px] text-[var(--accent)]">{item.update_status === '连载中' ? '在更' : '完结'}</span>
      </td>
      {/* 操作 */}
      <td className="px-3 py-3">
        <div className="flex items-center gap-2">
          <button onClick={onFollow} title={followed ? '已关注' : '关注'}>
            <Star className={`h-4 w-4 ${followed ? 'fill-[var(--warning)] text-[var(--warning)]' : 'text-[var(--text-muted)]'}`} />
          </button>
          <button onClick={onInspect}>
            <MoreHorizontal className="h-4 w-4 text-[var(--text-muted)]" />
          </button>
        </div>
      </td>
    </tr>
  );
}

/* ────── Helpers ────── */
function RankBadge({ rank }: { rank: number }) {
  if (rank <= 3) {
    const colors = [
      'from-yellow-400 to-orange-500',  // 1st
      'from-blue-400 to-blue-600',       // 2nd
      'from-orange-300 to-amber-500',    // 3rd
    ];
    return (
      <div className={`inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${colors[rank - 1]} text-xs font-bold text-white shadow`}>
        {rank}
      </div>
    );
  }
  return (
    <div className="inline-flex h-7 w-7 items-center justify-center rounded text-sm font-semibold text-[var(--text-muted)]">
      {rank}
    </div>
  );
}

function tagColor(tag: string): string {
  const map: Record<string, string> = {
    '大女': 'bg-pink-500/20 text-pink-400 border border-pink-500/20',
    '逆袭': 'bg-green-500/20 text-green-400 border border-green-500/20',
    '热血': 'bg-red-500/20 text-red-400 border border-red-500/20',
    '重生': 'bg-purple-500/20 text-purple-400 border border-purple-500/20',
    '豪门': 'bg-amber-500/20 text-amber-400 border border-amber-500/20',
    '玄幻': 'bg-orange-500/20 text-orange-400 border border-orange-500/20',
    '修仙': 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/20',
    '都市': 'bg-blue-500/20 text-blue-400 border border-blue-500/20',
    '情感': 'bg-rose-500/20 text-rose-400 border border-rose-500/20',
    '古风': 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/20',
    '权谋': 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/20',
    '虐恋': 'bg-fuchsia-500/20 text-fuchsia-400 border border-fuchsia-500/20',
    '甜宠': 'bg-pink-500/20 text-pink-300 border border-pink-500/20',
    '穿越': 'bg-violet-500/20 text-violet-400 border border-violet-500/20',
    '年代': 'bg-teal-500/20 text-teal-400 border border-teal-500/20',
    '搞笑': 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/20',
    '商战': 'bg-slate-500/20 text-slate-400 border border-slate-500/20',
    '复仇': 'bg-red-600/20 text-red-400 border border-red-600/20',
    '自由': 'bg-sky-500/20 text-sky-400 border border-sky-500/20',
  };
  return map[tag] ?? 'bg-slate-500/15 text-[var(--text-secondary)] border border-[var(--border-color)]';
}

function compact(value: number) {
  if (value >= 100000000) return `${(value / 100000000).toFixed(1)}亿`;
  if (value >= 10000) return `${(value / 10000).toFixed(value >= 100000 ? 0 : 1)}w`;
  return String(value);
}

/** 排名升降变化标记 */
function RankChange({ value }: { value?: number | null }) {
  if (value == null) {
    // null/undefined 表示新上榜（前一天不在榜）
    return <span className="rounded bg-[var(--accent)]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">NEW</span>;
  }
  if (value === 0) {
    return <span className="text-[11px] text-[var(--text-muted)]">—</span>;
  }
  if (value > 0) {
    return <span className="font-mono text-[11px] font-semibold text-[var(--success)]">↑{value}</span>;
  }
  return <span className="font-mono text-[11px] font-semibold text-[var(--danger)]">↓{Math.abs(value)}</span>;
}
