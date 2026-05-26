'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChartLine, ExternalLink, Play, Download, X } from 'lucide-react';
import { CAT_STYLE, type RankItem } from '@/lib/mock';
import { API_BASE, fetchWorkDetail, fetchWorkTrend, type TrendPoint } from '@/lib/api';
import { AdminShell } from '@/components/AdminShell';

// 红果 CDN HEIC 封面走代理转 JPEG
function resolveCoverSrc(url: string): string {
  if (!url) return url;
  try {
    const u = new URL(url, typeof window !== 'undefined' ? window.location.href : 'http://localhost');
    if (/fqnovelpic\.com$|byteimg\.com$/.test(u.hostname)) {
      return `/api/img-proxy?url=${encodeURIComponent(url)}`;
    }
    return url;
  } catch {
    return url;
  }
}

type WorkDetail = RankItem & { followed?: boolean };

export default function WorkDetailPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  // Next 14/15 兼容：params 可能是 Promise
  const resolved = typeof (params as any).then === 'function' ? use(params as Promise<{ id: string }>) : (params as { id: string });
  const workId = Number(resolved.id);

  const [work, setWork] = useState<WorkDetail | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [showPlayer, setShowPlayer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const detail = await fetchWorkDetail(workId);
        if (cancelled) return;
        setWork(detail.work);
        setTags(detail.tags.map(t => t.name));
        try {
          const t = await fetchWorkTrend(workId, 7);
          if (!cancelled) setTrend(t.items);
        } catch {
          if (!cancelled) setTrend([]);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [workId]);

  if (loading) {
    return <div className="mx-auto max-w-3xl px-6 py-12 text-center text-slate-500">加载中…（{API_BASE}/api/works/{workId}）</div>;
  }

  if (error || !work) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 text-center text-slate-500">
        <p className="mb-4">未找到该作品{error ? `：${error}` : ''}</p>
        <Link href="/" className="text-[#1677ff] hover:underline">返回榜单</Link>
      </div>
    );
  }

  const cat = CAT_STYLE[work.category];
  const max = Math.max(...trend.map(p => p.play_delta), 1);

  return (
    <AdminShell>
    <div className="mx-auto max-w-5xl px-6 py-8">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-[var(--text-muted)] hover:text-[var(--accent)]">
        <ArrowLeft className="h-4 w-4" /> 返回榜单
      </Link>

      <div className="mt-6 flex gap-6 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm">
        <div className="flex h-44 w-32 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card-alt)] text-xs text-[var(--text-muted)] overflow-hidden">
          {work.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resolveCoverSrc(work.cover_url)} alt={work.title} className="h-full w-full object-cover" />
          ) : '封面'}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            {cat ? <span className={`text-xs px-2 py-0.5 rounded border ${cat.chip}`}>{cat.label}</span> : null}
            <span className="text-xs text-[var(--text-muted)]">{work.update_status} · {work.episode_count} 集</span>
          </div>
          <h1 className="mb-2 text-2xl font-bold text-[var(--text-primary)]">{work.title}</h1>
          <p className="mb-4 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">{work.content || '（无简介）'}</p>
          <div className="flex flex-wrap items-baseline gap-4 text-sm text-[var(--text-muted)]">
            <span>当前排名 <span className="font-mono text-[var(--accent)]">#{work.rank ?? '-'}</span></span>
            <span>综合分 <span className="font-mono text-[var(--accent)]">{(work.score ?? 0).toFixed(1)}</span></span>
            <span>连续在榜 <span className="font-mono text-[var(--accent)]">{work.consecutive_days ?? 0}</span> 天</span>
            <span>播放 <span className="font-mono text-[var(--text-primary)]">{(work.play_count ?? 0).toLocaleString()}</span></span>
          </div>
          {tags.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.map(t => (
                <span key={t} className="rounded border border-[var(--border-color)] bg-[var(--bg-card-alt)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">{t}</span>
              ))}
            </div>
          ) : null}
          {/* 观看 & 下载按钮 */}
          <div className="mt-4 flex gap-3">
            <button
              onClick={() => setShowPlayer(!showPlayer)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90 transition"
            >
              <Play className="h-3.5 w-3.5" /> {showPlayer ? '收起播放' : '在线观看'}
            </button>
            <a
              href={`https://www.hongguoduanju.com/search?keyword=${encodeURIComponent(work.title)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card-alt)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition"
            >
              <Download className="h-3.5 w-3.5" /> 下载资源
            </a>
          </div>
        </div>
      </div>

      {/* iframe 内嵌播放器 */}
      {showPlayer && (
        <div className="mt-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-color)] bg-[var(--bg-card-alt)]">
            <span className="text-xs font-medium text-[var(--text-primary)]">正在播放：{work.title}</span>
            <button onClick={() => setShowPlayer(false)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition">
              <X className="h-4 w-4" />
            </button>
          </div>
          <iframe
            src={`https://www.hongguoduanju.com/search?keyword=${encodeURIComponent(work.title)}`}
            className="w-full border-0"
            style={{ height: '520px' }}
            allow="autoplay; fullscreen"
            sandbox="allow-scripts allow-same-origin allow-popups"
          />
        </div>
      )}

      <div className="mt-6 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <ChartLine className="h-4 w-4 text-[var(--accent)]" /> 近一周趋势（最近 {trend.length} 天）
        </h2>
        {trend.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">暂无趋势数据。</p>
        ) : (
          <div className="flex h-32 items-end gap-1.5">
            {trend.map(p => (
              <div key={p.snapshot_date} className="flex h-full flex-1 flex-col justify-end gap-1" title={`${p.snapshot_date}: +${p.play_delta}`}>
                <div className="w-full rounded-t bg-[var(--accent)]" style={{ height: `${Math.max(6, (p.play_delta / max) * 100)}%` }} />
                <span className="text-center text-[10px] text-[var(--text-muted)]">{p.snapshot_date.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
        <Link href="/" className="mt-4 inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline">
          <ExternalLink className="h-3.5 w-3.5" /> 回到榜单
        </Link>
      </div>
    </div>
    </AdminShell>
  );
}
