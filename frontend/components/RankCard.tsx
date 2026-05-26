import Link from 'next/link';
import { CAT_STYLE, type RankItem } from '@/lib/mock';

export function RankCard({ item }: { item: RankItem }) {
  const cat = CAT_STYLE[item.category];
  const rankColor =
    item.rank === 1 ? 'text-yellow-400' :
    item.rank === 2 ? 'text-gray-300' :
    item.rank === 3 ? 'text-orange-400' : 'text-gray-500';

  return (
    <Link
      href={`/work/${item.id}`}
      className="group flex items-center gap-4 rounded-xl bg-gray-900/50 border border-white/5
                 p-4 hover:border-white/20 hover:bg-gray-900/80 transition-all"
    >
      <span className={`w-8 text-2xl font-bold tabular-nums ${rankColor}`}>{item.rank}</span>

      <div className="flex h-20 w-14 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs text-slate-400">
        {item.cover_url ? (
          <img src={item.cover_url} alt={item.title} className="w-full h-full object-cover rounded-md" />
        ) : (
          '封面'
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-[10px] px-1.5 py-0.5 rounded border ${cat.chip}`}>{cat.label}</span>
          <span className="text-xs text-gray-500">{item.update_status} · {item.episode_count}集</span>
        </div>
        <h3 className="text-sm font-medium text-gray-100 truncate group-hover:text-white">
          {item.title}
        </h3>
        <div className="mt-1 text-xs text-gray-500">
          连续在榜 <span className="text-blue-400 font-mono">{item.consecutive_days}</span> 天
        </div>
      </div>

      <div className="text-right">
        <div className="text-lg font-bold text-blue-400 font-mono">{item.score.toFixed(1)}</div>
        <div className="text-[10px] text-gray-500">综合分</div>
      </div>
    </Link>
  );
}
