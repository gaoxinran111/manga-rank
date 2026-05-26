/**
 * 趋势总览 API — 排名K线 + 统计卡片 + 涨跌榜 + 综合趋势表
 */
import { Router } from 'express';
import { getPool } from '../db/pool';

const router = Router();

/** GET /api/trends?days=7 */
router.get('/', async (_req, res, next) => {
  try {
    try {
      const pool = getPool();
      const days = Math.min(Math.max(Number(_req.query.days) || 7, 1), 90); // 1-90 days

      // 确定数据窗口日期（用 DATE_FORMAT 避免 JS 时区偏移）
      const [maxDateRows] = await pool.query<any[]>(
        `SELECT DATE_FORMAT(MAX(rank_date), '%Y-%m-%d') AS md FROM rank_history WHERE category='all'`,
      );
      const maxDate: string = maxDateRows?.[0]?.md
        ? String(maxDateRows[0].md)
        : new Date().toISOString().slice(0, 10);

      // 窗口内所有日期
      const [dateRows] = await pool.query<any[]>(
        `SELECT DISTINCT DATE_FORMAT(rank_date, '%Y-%m-%d') AS d FROM rank_history
         WHERE category='all' AND rank_date > DATE_SUB(?, INTERVAL ? DAY) AND rank_date <= ?
         ORDER BY d ASC`,
        [maxDate, days, maxDate],
      );
      const dates: string[] = dateRows.map((r: any) => String(r.d));
      const periodDays = dates.length;
      const firstDate = dates[0] ?? maxDate;
      const lastDate = dates[dates.length - 1] ?? maxDate;

      // 窗口内出现过的作品（Top 30 内）的排名轨迹
      const [lineRows] = await pool.query<any[]>(
        `SELECT DATE_FORMAT(rh.rank_date, '%Y-%m-%d') AS rd, rh.rank_position, rh.work_id, w.title
         FROM rank_history rh
         JOIN works w ON w.id = rh.work_id
         WHERE rh.category='all'
           AND rh.rank_date > DATE_SUB(?, INTERVAL ? DAY)
           AND rh.rank_date <= ?
           AND rh.rank_position <= 30
         ORDER BY rh.rank_date, rh.rank_position`,
        [maxDate, days, maxDate],
      );

      // 构建 rank_lines（每个作品的排名轨迹）
      const workMap = new Map<number, { work_id: number; title: string; points: { date: string; rank: number }[] }>();
      for (const row of lineRows) {
        const wid = Number(row.work_id);
        if (!workMap.has(wid)) {
          workMap.set(wid, { work_id: wid, title: row.title, points: [] });
        }
        workMap.get(wid)!.points.push({
          date: String(row.rd),
          rank: Number(row.rank_position),
        });
      }
      // 只展示末日在 top15 或曾进入 top10 的作品（避免过密）
      const allLines = Array.from(workMap.values());
      const lastDaySet = new Set(
        allLines.filter(l => l.points.some(p => p.date === lastDate && p.rank <= 15)).map(l => l.work_id),
      );
      const everTop10 = new Set(
        allLines.filter(l => l.points.some(p => p.rank <= 10)).map(l => l.work_id),
      );
      const rankLines = allLines.filter(l => lastDaySet.has(l.work_id) || everTop10.has(l.work_id)).slice(0, 12);

      // 每日播放量柱状图
      const [barRows] = await pool.query<any[]>(
        `SELECT DATE_FORMAT(snapshot_date, '%Y-%m-%d') AS date, SUM(play_count) AS plays
         FROM daily_snapshots
         WHERE snapshot_date > DATE_SUB(?, INTERVAL ? DAY) AND snapshot_date <= ?
         GROUP BY snapshot_date ORDER BY snapshot_date`,
        [maxDate, days, maxDate],
      );
      const dailyBars = barRows.map((r: any) => ({ date: r.date, plays: Number(r.plays) }));

      // 统计卡片
      const trackedCount = workMap.size; // 窗口内跟踪到的作品数
      // 持续在榜 = 所有日期都出现
      const sustainedCount = allLines.filter(l => l.points.length >= periodDays).length;
      // 后程冲榜 = 首次出现不在第一天
      const lateRushCount = allLines.filter(l => {
        const firstAppear = l.points[0]?.date;
        return firstAppear && firstAppear > firstDate;
      }).length;

      // 涨幅最快（末日排名 - 首日排名，值越大越好，即 first - last > 0）
      type RankMovement = { work_id: number; title: string; from_rank: number; to_rank: number };
      const movements: RankMovement[] = [];
      for (const line of allLines) {
        const first = line.points.find(p => p.date === firstDate);
        const last = line.points.find(p => p.date === lastDate);
        if (first && last) {
          movements.push({ work_id: line.work_id, title: line.title, from_rank: first.rank, to_rank: last.rank });
        } else if (!first && last) {
          // 新进榜，用 31 代替首日排名
          movements.push({ work_id: line.work_id, title: line.title, from_rank: 31, to_rank: last.rank });
        }
      }
      const fastestRise = [...movements].sort((a, b) => (b.from_rank - b.to_rank) - (a.from_rank - a.to_rank)).slice(0, 10);
      const fastestFall = [...movements].sort((a, b) => (a.from_rank - a.to_rank) - (b.from_rank - b.to_rank)).slice(0, 10);
      // 后程冲榜：首日不在榜，末日在榜
      const lateRush = allLines
        .filter(l => !l.points.find(p => p.date === firstDate) && l.points.find(p => p.date === lastDate))
        .map(l => {
          const last = l.points.find(p => p.date === lastDate)!;
          const firstApp = l.points[0];
          return { work_id: l.work_id, title: l.title, from_rank: firstApp?.rank ?? 31, to_rank: last.rank };
        })
        .sort((a, b) => a.to_rank - b.to_rank)
        .slice(0, 10);

      // 综合趋势榜单表
      const [tableRows] = await pool.query<any[]>(
        `SELECT w.id, w.title, w.source_platform AS author,
                MIN(rh.rank_position) AS best_rank,
                w.total_days,
                COALESCE((SELECT SUM(ds.play_count) FROM daily_snapshots ds WHERE ds.work_id = w.id), 0) AS total_plays
         FROM rank_history rh
         JOIN works w ON w.id = rh.work_id
         WHERE rh.category='all'
           AND rh.rank_date > DATE_SUB(?, INTERVAL ? DAY)
           AND rh.rank_date <= ?
         GROUP BY w.id
         ORDER BY best_rank ASC
         LIMIT 30`,
        [maxDate, days, maxDate],
      );
      // 附加首末日排名
      const trendTable = tableRows.map((row: any) => {
        const line = workMap.get(Number(row.id));
        const firstP = line?.points.find(p => p.date === firstDate);
        const lastP = line?.points.find(p => p.date === lastDate);
        const daysOn = line?.points.length ?? 0;
        const change = firstP && lastP ? firstP.rank - lastP.rank : (lastP ? null : 0);
        return {
          id: row.id,
          title: row.title,
          author: row.author,
          first_rank: firstP?.rank ?? null,
          last_rank: lastP?.rank ?? null,
          change,
          days_on: daysOn,
          period_days: periodDays,
          total_plays: Number(row.total_plays),
        };
      });

      res.json({
        stats: { period_days: periodDays, tracked_count: trackedCount, late_rush_count: lateRushCount, sustained_count: sustainedCount },
        dates,
        rank_lines: rankLines,
        daily_bars: dailyBars,
        fastest_rise: fastestRise,
        fastest_fall: fastestFall,
        late_rush: lateRush,
        trend_table: trendTable,
        // 兼容旧接口
        trending: [], longest: [], series: dailyBars.map(b => ({ date: b.date, plays: b.plays })),
      });
    } catch (dbError) {
      res.json({
        stats: { period_days: 0, tracked_count: 0, late_rush_count: 0, sustained_count: 0 },
        dates: [], rank_lines: [], daily_bars: [],
        fastest_rise: [], fastest_fall: [], late_rush: [], trend_table: [],
        trending: [], longest: [], series: [],
        fallback: true,
        message: `数据库不可用：${dbError instanceof Error ? dbError.message : 'database unavailable'}`,
      });
    }
  } catch (e) {
    next(e);
  }
});

export default router;
