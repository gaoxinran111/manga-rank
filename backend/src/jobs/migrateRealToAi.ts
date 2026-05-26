/**
 * 一次性迁移：将分类体系从 (real, 2d, 3d) 改造为 (ai, 2d, 3d)。
 *
 * 步骤：
 *   1) 临时把 ENUM 扩成 (real, ai, 2d, 3d) / (all, real, ai, 2d, 3d) 以允许后续操作
 *   2) DELETE 所有 works.category='real'（关联子表 CASCADE 自动清理）
 *   3) 防御性 DELETE rank_history.category='real' 残留
 *   4) ALTER 收回为 (ai, 2d, 3d) / (all, ai, 2d, 3d) 的最终 ENUM
 *
 * 用法（在 backend 目录下执行）：
 *   npx ts-node --transpile-only src/jobs/migrateRealToAi.ts
 */
import { getPool } from '../db/pool';

async function main() {
  const pool = getPool();

  // 0. 现状统计
  const [beforeWorks] = await pool.query<any[]>(
    `SELECT category, COUNT(*) AS c FROM works GROUP BY category ORDER BY category`,
  );
  console.log('[migrate] works 当前分类分布：');
  for (const r of beforeWorks as any[]) console.log(`  category=${r.category}  count=${r.c}`);

  const [beforeRh] = await pool.query<any[]>(
    `SELECT category, COUNT(*) AS c FROM rank_history GROUP BY category ORDER BY category`,
  );
  console.log('[migrate] rank_history 当前分类分布：');
  for (const r of beforeRh as any[]) console.log(`  category=${r.category}  count=${r.c}`);

  // 1. 扩 ENUM 到临时态，允许 ai 同时保留 real
  console.log('[migrate] STEP 1 扩 ENUM 到 (real, ai, 2d, 3d) / (all, real, ai, 2d, 3d) ...');
  await pool.query(
    `ALTER TABLE works MODIFY category ENUM('real','ai','2d','3d') NOT NULL DEFAULT '2d'`,
  );
  await pool.query(
    `ALTER TABLE rank_history MODIFY category ENUM('all','real','ai','2d','3d') NOT NULL`,
  );

  // 2. DELETE 真人剧（works 主表）—— CASCADE 自动清理 work_tags / daily_snapshots / rank_history / user_follows
  const [delWorks]: any = await pool.query(
    `DELETE FROM works WHERE category='real'`,
  );
  console.log(`[migrate] STEP 2 DELETE works WHERE category='real'，受影响 ${delWorks.affectedRows} 行（级联子表已自动清理）`);

  // 3. 防御性删 rank_history 残留（理论上 STEP 2 的 CASCADE 已清干净）
  const [delRh]: any = await pool.query(
    `DELETE FROM rank_history WHERE category='real'`,
  );
  console.log(`[migrate] STEP 3 DELETE rank_history WHERE category='real'，受影响 ${delRh.affectedRows} 行`);

  // 4. 收回最终 ENUM
  console.log('[migrate] STEP 4 收回 ENUM 到 (ai, 2d, 3d) / (all, ai, 2d, 3d) ...');
  await pool.query(
    `ALTER TABLE works MODIFY category ENUM('ai','2d','3d') NOT NULL DEFAULT '2d'`,
  );
  await pool.query(
    `ALTER TABLE rank_history MODIFY category ENUM('all','ai','2d','3d') NOT NULL`,
  );

  // 5. 收尾统计
  const [afterWorks] = await pool.query<any[]>(
    `SELECT category, COUNT(*) AS c FROM works GROUP BY category ORDER BY category`,
  );
  console.log('[migrate] DONE works 分类分布：');
  for (const r of afterWorks as any[]) console.log(`  category=${r.category}  count=${r.c}`);

  const [afterRh] = await pool.query<any[]>(
    `SELECT category, COUNT(*) AS c FROM rank_history GROUP BY category ORDER BY category`,
  );
  console.log('[migrate] DONE rank_history 分类分布：');
  for (const r of afterRh as any[]) console.log(`  category=${r.category}  count=${r.c}`);

  await pool.end();
}

main().catch((err) => {
  console.error('[migrate] 失败：', err);
  process.exitCode = 1;
});
