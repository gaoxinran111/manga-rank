/**
 * 一次性清理任务：删除历史 fallback 模式从 data/hongguo_import.csv 灌入数据库的假数据。
 * 这些记录的特征是 source_id 以 'HG' 开头（HG100928 / HG200408 等），与真实红果接口
 * 返回的纯数字 source_id（如 7638282979659238425）形成明显区分。
 *
 * 关联子表全部声明了 ON DELETE CASCADE：
 *   work_tags, daily_snapshots, rank_history, user_follows
 * 因此只需对 works 主表执行 DELETE 即可整图清理。
 *
 * 用法：在 backend 目录下执行
 *   npx ts-node --transpile-only src/jobs/cleanFakeImports.ts
 */
import { getPool } from '../db/pool';

async function main() {
  const pool = getPool();

  const [beforeRows] = await pool.query<any[]>(
    "SELECT id, source_id, title FROM works WHERE source_id LIKE 'HG%'",
  );
  console.log(`[clean] 检测到 ${beforeRows.length} 条 source_id LIKE 'HG%' 的假数据：`);
  for (const row of beforeRows) {
    console.log(`  id=${row.id}  source_id=${row.source_id}  title=${row.title}`);
  }

  if (beforeRows.length > 0) {
    const [delResult]: any = await pool.query(
      "DELETE FROM works WHERE source_id LIKE 'HG%'",
    );
    console.log(`[clean] DELETE FROM works 受影响行数：${delResult.affectedRows}`);
  } else {
    console.log('[clean] 未检测到 HG* 假数据，跳过 DELETE，仅执行后续重排。');
  }

  // 二次校验
  const [afterRows] = await pool.query<any[]>(
    "SELECT COUNT(*) AS c FROM works WHERE source_id LIKE 'HG%'",
  );
  const remain = (afterRows as any)[0]?.c ?? 0;
  console.log(`[clean] 清理后剩余 HG* 假数据条数：${remain}`);

  // === 重排今日 rank_history（删除假数据后排名出现空洞，按 score DESC 重新连续编号）===
  const [latestDateRows] = await pool.query<any[]>(
    'SELECT MAX(rank_date) AS d FROM rank_history',
  );
  const latestDate = (latestDateRows as any[])[0]?.d;
  if (latestDate) {
    for (const cat of ['all', 'ai', '2d', '3d'] as const) {
      const [rows] = await pool.query<any[]>(
        `SELECT id FROM rank_history
          WHERE rank_date = ? AND category = ?
          ORDER BY score DESC, id ASC`,
        [latestDate, cat],
      );
      const ids = (rows as any[]).map((r) => r.id);
      // 先把所有受影响行的 rank_position 置为负数避免唯一索引冲突
      if (ids.length > 0) {
        await pool.query(
          `UPDATE rank_history SET rank_position = -id WHERE id IN (${ids.map(() => '?').join(',')})`,
          ids,
        );
        for (let i = 0; i < ids.length; i += 1) {
          await pool.query(
            'UPDATE rank_history SET rank_position = ? WHERE id = ?',
            [i + 1, ids[i]],
          );
        }
      }
      console.log(`[clean] 重排 ${latestDate} category=${cat} 共 ${ids.length} 条`);
    }

    // 同步 works.current_rank 字段（基于 category=all 的最新排名）
    await pool.query(
      `UPDATE works w
         LEFT JOIN rank_history rh
           ON rh.work_id = w.id AND rh.rank_date = ? AND rh.category = 'all'
         SET w.current_rank = rh.rank_position`,
      [latestDate],
    );
    console.log('[clean] 已同步 works.current_rank');
  }

  // 同时报告今日榜单状况
  const [todayRows] = await pool.query<any[]>(
    `SELECT rank_date, category, COUNT(*) AS cnt
       FROM rank_history
      WHERE rank_date = (SELECT MAX(rank_date) FROM rank_history)
      GROUP BY rank_date, category
      ORDER BY category`,
  );
  console.log('[clean] 最新 rank_history 各分类条数：');
  for (const row of todayRows as any[]) {
    console.log(`  ${row.rank_date}  category=${row.category}  count=${row.cnt}`);
  }

  await pool.end();
}

main().catch((err) => {
  console.error('[clean] 失败：', err);
  process.exitCode = 1;
});
