import { Activity, Clock3, DatabaseZap, ShieldCheck } from 'lucide-react';
import type { CrawlerStatus as CrawlerStatusData } from '@/lib/api';

export function CrawlerStatus({ status }: { status?: CrawlerStatusData | null }) {
  const flowText = status?.running
    ? `抓取中…（${status?.running_task?.trigger === 'cron' ? '定时' : '手动'}/${status?.running_task?.mode ?? ''}）`
    : status?.status === 'failed'
      ? '抓取失败'
      : '自动生成日榜';
  const statusItems = [
    { label: '数据源', value: status?.source ?? status?.platform ?? '红果短剧', icon: DatabaseZap },
    { label: '今日批次', value: status?.batch ?? status?.run_date ?? '等待同步', icon: Clock3 },
    { label: '入库作品', value: `${status?.item_count ?? 0} 部`, icon: Activity },
    { label: '流程状态', value: flowText, icon: ShieldCheck },
  ];

  return (
    <section className="border-b border-[var(--border-color)] bg-[var(--bg-card)] px-5 py-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="text-lg font-semibold text-[#ef3b2d] dark:text-[#f87171]">红果排行</span>
        <span className="text-xs text-[var(--text-secondary)]">后台每日自动爬取红果短剧，清洗后按热度、互动、增长和在榜稳定性生成日榜。</span>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {statusItems.map(item => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center gap-3 rounded border border-[var(--border-color)] bg-[var(--bg-card-alt)] px-4 py-3 dark:shadow-[0_0_8px_rgba(56,189,248,0.05)]">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-[var(--bg-card)] text-[var(--accent)] shadow-sm dark:shadow-[0_0_6px_rgba(56,189,248,0.15)]">
                <Icon className="h-4 w-4" strokeWidth={1.8} />
              </span>
              <div>
                <div className="text-[11px] text-[var(--text-muted)]">{item.label}</div>
                <div className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">{item.value}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
