import { Router } from 'express';
import { getPool } from '../db/pool';
import type { Category, RankingQuery } from '../mockData';

const router = Router();

const validCategories = ['all', 'ai', '2d', '3d'];
const validPeriods = ['day', 'week', 'month'] as const;
type Period = typeof validPeriods[number];

function parseQuery(query: any): RankingQuery {
  const rawPeriod = String(query.period ?? 'day');
  const period: Period = (validPeriods as readonly string[]).includes(rawPeriod) ? (rawPeriod as Period) : 'day';
  return {
    title: query.title ? String(query.title) : undefined,
    content: query.content ? String(query.content) : undefined,
    author: query.author ? String(query.author) : undefined,
    category: validCategories.includes(String(query.category ?? 'all'))
      ? String(query.category ?? 'all') as Category
      : 'all',
    tag: query.tag ? String(query.tag) : undefined,
    sort: query.sort ? String(query.sort) : 'score',
    limit: Math.min(Number(query.limit ?? 50), 500),
    offset: Math.max(Number(query.offset ?? 0), 0),
    period,
  };
}

function toCsv(rows: any[]) {
  const headers = ['排名', '标题', '分类', '标签', '作者', '来源ID', '播放', '点赞', '日增播放', '综合分', '连续在榜', '累计在榜'];
  const escape = (value: unknown) => {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = rows.map(row => [
    row.rank, row.title, row.category, (row.tags ?? []).join('|'), row.author, row.source_id,
    row.play_count, row.like_count, row.play_delta, row.score, row.consecutive_days, row.total_days,
  ].map(escape).join(','));

  return `\uFEFF${headers.join(',')}\n${lines.join('\n')}`;
}

async function queryRankingsFromDb(parsed: RankingQuery, date?: string | null) {
  const category = parsed.category ?? 'all';
  const period: Period = (parsed.period ?? 'day') as Period;
  const pool = getPool();

  // 窗口结束日期：传入 date 则用之，否则取该平台/分类下 rank_history 最新一天
  let targetDate: string | null = null;
  if (date) {
    const [dr] = await pool.query<any[]>(
      "SELECT DATE_FORMAT(DATE(?), '%Y-%m-%d') AS d",
      [date],
    );
    targetDate = dr?.[0]?.d ? String(dr[0].d).slice(0, 10) : null;
  } else if (parsed.author) {
    // 按平台过滤时，取该 source_platform 在 rank_history 中最新日期
    const [dr] = await pool.query<any[]>(
      `SELECT DATE_FORMAT(MAX(rh.rank_date), '%Y-%m-%d') AS d
       FROM rank_history rh
       JOIN works w ON w.id = rh.work_id
       WHERE rh.category = ?
         AND (w.source_id LIKE ? OR w.source_platform LIKE ?)`,
      [category, `%${parsed.author}%`, `%${parsed.author}%`],
    );
    targetDate = dr?.[0]?.d ? String(dr[0].d).slice(0, 10) : null;
  } else {
    const [dr] = await pool.query<any[]>(
      "SELECT DATE_FORMAT(MAX(rank_date), '%Y-%m-%d') AS d FROM rank_history WHERE category=?",
      [category],
    );
    targetDate = dr?.[0]?.d ? String(dr[0].d).slice(0, 10) : null;
  }

  if (!targetDate) {
    return { date: null, category, period, total: 0, items: [] };
  }

  // ===== 日榜：保持原逻辑不动 =====
  if (period === 'day') {
    return queryDayRankings(parsed, targetDate, category);
  }

  // ===== 周榜 / 月榜：按时间窗口聚合 rank_history.score =====
  const windowDays = period === 'week' ? 7 : 30;
  return queryAggregatedRankings(parsed, targetDate, category, windowDays, period);
}

async function queryDayRankings(parsed: RankingQuery, targetDate: string, category: string) {
  const pool = getPool();
  const conditions = ['rh.rank_date = ?', 'rh.category = ?'];
  const params: any[] = [targetDate, category];

  if (parsed.title) {
    conditions.push('w.title LIKE ?');
    params.push(`%${parsed.title}%`);
  }
  if (parsed.category && parsed.category !== 'all') {
    conditions.push('w.category = ?');
    params.push(parsed.category);
  }
  if (parsed.author) {
    conditions.push('(w.source_id LIKE ? OR w.source_platform LIKE ?)');
    params.push(`%${parsed.author}%`, `%${parsed.author}%`);
  }
  if (parsed.tag) {
    // 支持逗号分隔的多标签，逻辑为 OR（精准匹配，work_tags 已通过 /normalize 接口归一化）
    const tagNames = String(parsed.tag).split(',').map(s => s.trim()).filter(Boolean);
    if (tagNames.length === 1) {
      conditions.push(`EXISTS (
        SELECT 1 FROM work_tags wt2
        JOIN tags t2 ON t2.id = wt2.tag_id
        WHERE wt2.work_id = w.id AND t2.name = ?
      )`);
      params.push(tagNames[0]);
    } else if (tagNames.length > 1) {
      const placeholders = tagNames.map(() => '?').join(',');
      conditions.push(`EXISTS (
        SELECT 1 FROM work_tags wt2
        JOIN tags t2 ON t2.id = wt2.tag_id
        WHERE wt2.work_id = w.id AND t2.name IN (${placeholders})
      )`);
      params.push(...tagNames);
    }
  }

  const where = conditions.join(' AND ');
  const orderBy = parsed.sort === 'consecutive_days'
    ? 'w.consecutive_days DESC'
    : parsed.sort === 'play_delta'
      ? 's.play_delta DESC'
      : 'rh.score DESC';

  const [countRows] = await pool.query<any[]>(
    `SELECT COUNT(DISTINCT w.id) AS total
     FROM rank_history rh
     JOIN works w ON w.id = rh.work_id
     LEFT JOIN daily_snapshots s ON s.work_id = w.id AND s.snapshot_date = rh.rank_date
     WHERE ${where}`,
    params,
  );

  const [rows] = await pool.query<any[]>(
    `SELECT rh.rank_position AS item_rank, rh.score,
            w.id, w.title, w.cover_url, w.category, w.source_id,
            w.source_platform AS author,
            '' AS content,
            w.episode_count, w.update_status,
            w.consecutive_days, w.total_days,
            DATE_FORMAT(w.first_on_list, '%Y-%m-%d') AS first_on_list,
            DATE_FORMAT(w.last_on_list, '%Y-%m-%d') AS last_on_list,
            COALESCE(DATE_FORMAT(w.published_at, '%Y-%m-%d %H:%i'), DATE_FORMAT(w.first_on_list, '%Y-%m-%d')) AS published_at,
            rh_prev.rank_position AS prev_rank,
            COALESCE(s.play_count, 0) AS play_count,
            COALESCE(s.like_count, 0) AS like_count,
            COALESCE(s.play_delta, 0) AS play_delta,
            0 AS collect_count,
            0 AS comment_count,
            GROUP_CONCAT(DISTINCT t.name ORDER BY t.name SEPARATOR ',') AS tag_names
     FROM rank_history rh
     JOIN works w ON w.id = rh.work_id
     LEFT JOIN daily_snapshots s ON s.work_id = w.id AND s.snapshot_date = rh.rank_date
     LEFT JOIN rank_history rh_prev ON rh_prev.work_id = rh.work_id
       AND rh_prev.rank_date = DATE_SUB(rh.rank_date, INTERVAL 1 DAY)
       AND rh_prev.category = rh.category
     LEFT JOIN work_tags wt ON wt.work_id = w.id
     LEFT JOIN tags t ON t.id = wt.tag_id
     WHERE ${where}
     GROUP BY rh.rank_position, rh.score, w.id, s.play_count, s.like_count, s.play_delta, rh_prev.rank_position
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [...params, parsed.limit, parsed.offset],
  );

  return {
    date: targetDate,
    category,
    period: 'day' as Period,
    total: Number(countRows?.[0]?.total ?? 0),
    items: rows.map((row, idx) => ({
      ...row,
      // rank 列始终跟随当前排序连续生成（默认 score 排序时与 rank_position 一致）
      // 避免 sort=play_delta / consecutive_days 时出现 37、38、1、2... 跳变的反直觉顺序
      rank: (parsed.offset ?? 0) + idx + 1,
      // 保留 score 总榜位次供需要时展示
      score_rank: Number(row.item_rank ?? 0),
      // 升降变化：前一天排名 - 当天排名（正值=上升，负值=下降，null=新上榜）
      rank_change: row.prev_rank != null
        ? Number(row.prev_rank) - Number(row.item_rank)
        : null,
      tags: row.tag_names ? String(row.tag_names).split(',') : [],
      score: Number(row.score ?? 0),
      followed: false,
    })),
  };
}

/**
 * 周/月榜：以 targetDate 为窗口右端，向前取 windowDays 天（含 targetDate）
 * 聚合同一作品在这个区间内的 rank_history.score，按 AVG(score) 降序得出榜单。
 * 同时产出 days_in_window（窗口内上榜天数）作为作品稳定性指标。
 */
async function queryAggregatedRankings(
  parsed: RankingQuery,
  targetDate: string,
  category: string,
  windowDays: number,
  period: Period,
) {
  const pool = getPool();

  const conditions = [
    'rh.rank_date <= ?',
    'rh.rank_date > DATE_SUB(?, INTERVAL ? DAY)',
    'rh.category = ?',
  ];
  const params: any[] = [targetDate, targetDate, windowDays, category];

  if (parsed.title) {
    conditions.push('w.title LIKE ?');
    params.push(`%${parsed.title}%`);
  }
  if (parsed.category && parsed.category !== 'all') {
    conditions.push('w.category = ?');
    params.push(parsed.category);
  }
  if (parsed.author) {
    conditions.push('(w.source_id LIKE ? OR w.source_platform LIKE ?)');
    params.push(`%${parsed.author}%`, `%${parsed.author}%`);
  }
  if (parsed.tag) {
    // 支持逗号分隔的多标签，逻辑为 OR（精准匹配，work_tags 已通过 /normalize 接口归一化）
    const tagNames = String(parsed.tag).split(',').map(s => s.trim()).filter(Boolean);
    if (tagNames.length === 1) {
      conditions.push(`EXISTS (
        SELECT 1 FROM work_tags wt2
        JOIN tags t2 ON t2.id = wt2.tag_id
        WHERE wt2.work_id = w.id AND t2.name = ?
      )`);
      params.push(tagNames[0]);
    } else if (tagNames.length > 1) {
      const placeholders = tagNames.map(() => '?').join(',');
      conditions.push(`EXISTS (
        SELECT 1 FROM work_tags wt2
        JOIN tags t2 ON t2.id = wt2.tag_id
        WHERE wt2.work_id = w.id AND t2.name IN (${placeholders})
      )`);
      params.push(...tagNames);
    }
  }

  const where = conditions.join(' AND ');

  // 总数：窗口内出现过的不重复作品数
  const [countRows] = await pool.query<any[]>(
    `SELECT COUNT(DISTINCT w.id) AS total
       FROM rank_history rh
       JOIN works w ON w.id = rh.work_id
      WHERE ${where}`,
    params,
  );

  // 窗口内实际有数据的天数（用来判断「数据积累中」状态）
  // 当 actual_days_span < windowDays 时，周/月榜的差异会被数据稀疏抹平 —— 前端可据此提示
  const [spanRows] = await pool.query<any[]>(
    `SELECT COUNT(DISTINCT rh.rank_date) AS span
       FROM rank_history rh
      WHERE rh.rank_date <= ?
        AND rh.rank_date > DATE_SUB(?, INTERVAL ? DAY)
        AND rh.category = ?`,
    [targetDate, targetDate, windowDays, category],
  );
  const actualDaysSpan = Number(spanRows?.[0]?.span ?? 0);

  // 排序优先级：
  //   - score（默认）： avg_score 乘以「上榜天数开方」作为权重，避免仅出现 1 天的剧与持续在榜的剧同分
  //     这样周/月榜才能真正体现「长期表现」，而不是跟日榜看起来一样
  //   - consecutive_days：以窗口内上榜天数 days_in_window DESC 作为近似
  //   - play_delta：窗口内 SUM(daily_snapshots.play_delta) DESC
  const orderBy = parsed.sort === 'consecutive_days'
    ? 'days_in_window DESC, avg_score DESC'
    : parsed.sort === 'play_delta'
      ? 'window_play_delta DESC, avg_score DESC'
      : '(avg_score * SQRT(days_in_window)) DESC, days_in_window DESC, avg_score DESC';

  const [rows] = await pool.query<any[]>(
    `SELECT w.id, w.title, w.cover_url, w.category, w.source_id,
            w.source_platform AS author,
            '' AS content,
            w.episode_count, w.update_status,
            w.consecutive_days, w.total_days,
            DATE_FORMAT(w.last_on_list, '%Y-%m-%d') AS last_on_list,
            ROUND(AVG(rh.score), 2) AS avg_score,
            COUNT(DISTINCT rh.rank_date) AS days_in_window,
            MIN(rh.rank_position) AS best_rank_in_window,
            COALESCE(SUM(s.play_delta), 0) AS window_play_delta,
            COALESCE(MAX(s.play_count), 0) AS play_count,
            COALESCE(MAX(s.like_count), 0) AS like_count,
            0 AS collect_count,
            0 AS comment_count,
            DATE_FORMAT(MAX(w.first_on_list), '%Y-%m-%d') AS first_on_list,
            DATE_FORMAT(MAX(w.last_on_list), '%Y-%m-%d') AS last_on_list,
            COALESCE(DATE_FORMAT(MAX(w.published_at), '%Y-%m-%d %H:%i'), DATE_FORMAT(MAX(w.first_on_list), '%Y-%m-%d')) AS published_at,
            GROUP_CONCAT(DISTINCT t.name ORDER BY t.name SEPARATOR ',') AS tag_names
       FROM rank_history rh
       JOIN works w ON w.id = rh.work_id
       LEFT JOIN daily_snapshots s ON s.work_id = w.id AND s.snapshot_date = rh.rank_date
       LEFT JOIN work_tags wt ON wt.work_id = w.id
       LEFT JOIN tags t ON t.id = wt.tag_id
      WHERE ${where}
      GROUP BY w.id
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?`,
    [...params, parsed.limit, parsed.offset],
  );

  return {
    date: targetDate,
    category,
    period,
    window_days: windowDays,
    actual_days_span: actualDaysSpan,
    total: Number(countRows?.[0]?.total ?? 0),
    items: rows.map((row, idx) => ({
      ...row,
      // 聚合榜的排名以当前 ORDER BY 顺序重新生成（窗口内没有多天统一名次的概念）
      rank: (parsed.offset ?? 0) + idx + 1,
      score: Number(row.avg_score ?? 0),
      best_rank_in_window: Number(row.best_rank_in_window ?? 0),
      days_in_window: Number(row.days_in_window ?? 0),
      play_delta: Number(row.window_play_delta ?? 0),
      tags: row.tag_names ? String(row.tag_names).split(',') : [],
      followed: false,
    })),
  };
}

/**
 * GET /api/rankings?category=all|ai|2d|3d&limit=50&offset=0&date=YYYY-MM-DD
 * 默认返回最新一日的总榜 Top 50。
 * 数据库不可用时返回空集合 + fallback=true，不再混入任何 mock 假数据。
 */
router.get('/', async (req, res, next) => {
  try {
    const parsed = parseQuery(req.query);
    const date = req.query.date ? String(req.query.date) : null;

    if (!validCategories.includes(parsed.category ?? 'all')) {
      return res.status(400).json({ error: 'invalid category' });
    }

    try {
      res.json(await queryRankingsFromDb(parsed, date));
    } catch (dbError) {
      res.json({
        date: null,
        category: parsed.category ?? 'all',
        total: 0,
        items: [],
        fallback: true,
        message: `数据库不可用：${dbError instanceof Error ? dbError.message : 'database unavailable'}`,
      });
    }
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/rankings/dates?category=all
 * 返回该分类下所有有榜单记录的历史日期（DESC），用于长期榜单的日期选择。
 */
router.get('/dates', async (req, res, next) => {
  try {
    const category = validCategories.includes(String(req.query.category ?? 'all'))
      ? String(req.query.category ?? 'all')
      : 'all';
    try {
      const pool = getPool();
      const [rows] = await pool.query<any[]>(
        `SELECT DATE_FORMAT(rank_date, '%Y-%m-%d') AS date,
                COUNT(DISTINCT work_id) AS work_count
         FROM rank_history
         WHERE category = ?
         GROUP BY rank_date
         ORDER BY rank_date DESC
         LIMIT 365`,
        [category],
      );
      res.json({ category, items: rows });
    } catch (dbError) {
      res.json({
        category,
        items: [],
        fallback: true,
        message: `数据库不可用：${dbError instanceof Error ? dbError.message : 'database unavailable'}`,
      });
    }
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/rankings/stats?date=YYYY-MM-DD
 * 顶部统计卡片用：今日入榜总数 / 新上榜数量 / 平均集数 / 总播放增量等。
 * 所有数字均来自 MySQL；DB 不可用时返回 null 占位。
 */
router.get('/stats', async (req, res, next) => {
  try {
    const date = req.query.date ? String(req.query.date) : null;
    const period = req.query.period ? String(req.query.period) : 'day';
    const windowDays = period === 'month' ? 30 : period === 'week' ? 7 : 1;
    try {
      const pool = getPool();

      // 1. 目标日期 = 入参 or 最新有榜单的一天
      const [dateRow] = await pool.query<any[]>(
        date
          ? "SELECT DATE_FORMAT(DATE(?), '%Y-%m-%d') AS d"
          : "SELECT DATE_FORMAT(MAX(rank_date), '%Y-%m-%d') AS d FROM rank_history WHERE category='all'",
        date ? [date] : [],
      );
      const targetDate: string | null = dateRow?.[0]?.d ? String(dateRow[0].d).slice(0, 10) : null;
      if (!targetDate) {
        return res.json({ date: null, total_works: 0, new_works: 0, avg_episodes: 0, total_play_delta: 0, update_time: null });
      }

      // 周/月榜计算窗口起始日
      let startDate = targetDate;
      if (windowDays > 1) {
        const [startRow] = await pool.query<any[]>(
          `SELECT DATE_FORMAT(DATE_SUB(DATE(?), INTERVAL ? DAY), '%Y-%m-%d') AS d`,
          [targetDate, windowDays - 1],
        );
        startDate = startRow?.[0]?.d ? String(startRow[0].d) : targetDate;
      }

      // 2. 入榜作品总数
      const [totalRow] = await pool.query<any[]>(
        `SELECT COUNT(DISTINCT work_id) AS c FROM rank_history WHERE rank_date BETWEEN ? AND ? AND category='all'`,
        [startDate, targetDate],
      );

      // 3. 新上榜：窗口内首次出现
      const [newRow] = await pool.query<any[]>(
        `SELECT COUNT(DISTINCT rh.work_id) AS c
         FROM rank_history rh
         WHERE rh.rank_date BETWEEN ? AND ? AND rh.category='all'
           AND NOT EXISTS (
             SELECT 1 FROM rank_history rh2
             WHERE rh2.work_id=rh.work_id AND rh2.rank_date < ?
           )`,
        [startDate, targetDate, startDate],
      );

      // 4. 平均集数
      const [avgRow] = await pool.query<any[]>(
        `SELECT ROUND(AVG(w.episode_count), 0) AS a
         FROM (SELECT DISTINCT rh.work_id FROM rank_history rh WHERE rh.rank_date BETWEEN ? AND ? AND rh.category='all') AS u
         JOIN works w ON w.id = u.work_id
         WHERE w.episode_count > 0`,
        [startDate, targetDate],
      );

      // 5. 窗口内总播放增量
      const [playRow] = await pool.query<any[]>(
        `SELECT COALESCE(SUM(s.play_delta), 0) AS p
         FROM daily_snapshots s
         WHERE s.snapshot_date BETWEEN ? AND ?
           AND EXISTS (
             SELECT 1 FROM rank_history rh
             WHERE rh.work_id=s.work_id AND rh.rank_date BETWEEN ? AND ? AND rh.category='all'
           )`,
        [startDate, targetDate, startDate, targetDate],
      );

      // 6. 最近一次抓取完成时间
      const [logRow] = await pool.query<any[]>(
        `SELECT DATE_FORMAT(MAX(created_at), '%Y-%m-%d %H:%i') AS t
         FROM crawl_logs WHERE DATE(created_at) BETWEEN ? AND ?`,
        [startDate, targetDate],
      );

      res.json({
        date: targetDate,
        start_date: windowDays > 1 ? startDate : undefined,
        period,
        total_works: Number(totalRow?.[0]?.c ?? 0),
        new_works: Number(newRow?.[0]?.c ?? 0),
        avg_episodes: Number(avgRow?.[0]?.a ?? 0),
        total_play_delta: Number(playRow?.[0]?.p ?? 0),
        update_time: logRow?.[0]?.t ?? null,
      });
    } catch (dbError) {
      res.json({
        date: null,
        total_works: 0,
        new_works: 0,
        avg_episodes: 0,
        total_play_delta: 0,
        update_time: null,
        fallback: true,
        message: `数据库不可用：${dbError instanceof Error ? dbError.message : 'database unavailable'}`,
      });
    }
  } catch (e) {
    next(e);
  }
});

/** GET /api/rankings/export  导出当前筛选结果 CSV */
router.get('/export', async (req, res, next) => {
  try {
    const parsed = { ...parseQuery(req.query), limit: 500, offset: 0 };
    let rows: any[] = [];

    try {
      rows = (await queryRankingsFromDb(parsed, req.query.date ? String(req.query.date) : null)).items;
    } catch {
      rows = [];
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hongguo-rank.csv"');
    res.send(toCsv(rows));
  } catch (e) {
    next(e);
  }
});

export default router;
