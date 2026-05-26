'use client';

import { Calendar, Flame, TrendingUp, Film, Play } from 'lucide-react';
import type { RankingStats } from '@/lib/api';

interface StatsCardsProps {
  stats?: RankingStats | null;
  period?: 'day' | 'week' | 'month';
}

const PLACEHOLDER = '-';

function formatPlayCount(value: number | null | undefined): string {
  if (!value || !Number.isFinite(value)) return PLACEHOLDER;
  if (value >= 1_0000_0000) return `${(value / 1_0000_0000).toFixed(2)} 亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)} 万`;
  return String(value);
}

/**
 * 顶部统计卡片：所有数字来自后端 /api/rankings/stats。
 * 当后端无数据或不可用时全部显示 "-"，绝不展示伪造数据。
 */
export function StatsCards({ stats, period = 'day' }: StatsCardsProps) {
  const date = stats?.date ?? null;
  const startDate = stats?.start_date ?? null;

  // 日期/范围文案
  const dateValue = period === 'day'
    ? (date ?? PLACEHOLDER)
    : startDate && date
      ? `${startDate} ~ ${date}`
      : date ?? PLACEHOLDER;

  const dateSub = stats?.update_time ? `最近抓取 ${stats.update_time}` : '暂无抓取记录';

  const periodLabel = period === 'week' ? '近7天' : period === 'month' ? '近30天' : '当日';

  const cards = [
    {
      icon: Calendar,
      iconBg: 'bg-blue-500',
      label: period === 'day' ? '榜单日期' : '统计周期',
      value: dateValue,
      sub: dateSub,
    },
    {
      icon: Flame,
      iconBg: 'bg-orange-500',
      label: '入榜作品',
      value: stats?.total_works ? `${stats.total_works} 部` : PLACEHOLDER,
      sub: `${periodLabel}上榜作品去重总数`,
    },
    {
      icon: TrendingUp,
      iconBg: 'bg-blue-600',
      label: '新上榜',
      value: stats?.new_works != null ? `${stats.new_works} 部` : PLACEHOLDER,
      sub: period === 'day' ? '首次出现在榜单的作品' : `${periodLabel}内首次入榜的作品`,
    },
    {
      icon: Film,
      iconBg: 'bg-emerald-500',
      label: '平均集数',
      value: stats?.avg_episodes ? `${stats.avg_episodes} 集` : PLACEHOLDER,
      sub: '入榜作品的平均集数',
    },
    {
      icon: Play,
      iconBg: 'bg-red-500',
      label: `${periodLabel}播放增量`,
      value: formatPlayCount(stats?.total_play_delta),
      sub: `${periodLabel}所有上榜作品播放量增量之和`,
    },
  ];

  return (
    <div className="grid grid-cols-5 gap-3 px-5 py-4">
      {cards.map(card => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="glow-border flex items-center gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] p-4"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.iconBg} text-white`}>
              <Icon className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[var(--text-muted)]">{card.label}</div>
              <div className="mt-0.5 text-base font-bold text-[var(--text-primary)]">{card.value}</div>
              <div className="text-[10px] text-[var(--text-muted)] truncate">{card.sub}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
