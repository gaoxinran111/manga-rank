import { Router } from 'express';
import { getPool } from '../db/pool';
import { followedIds } from '../mockData';

const router = Router();

async function ensureFollowTable() {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_follows (
      work_id INT NOT NULL PRIMARY KEY,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `);
}

/**
 * GET /api/works/:id  作品详情
 * 数据均来自 MySQL；DB 不可用或作品不存在时返回 404 / 503，不再使用假数据。
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'invalid id' });

    try {
      const pool = getPool();
      const [works] = await pool.query<any[]>('SELECT * FROM works WHERE id=?', [id]);
      if (!works.length) {
        return res.status(404).json({ error: 'not found' });
      }

      const [tags] = await pool.query<any[]>(
        `SELECT t.id, t.name FROM work_tags wt
         JOIN tags t ON t.id = wt.tag_id WHERE wt.work_id=?`,
        [id],
      );

      const [trend] = await pool.query<any[]>(
        `SELECT snapshot_date, play_count, like_count, play_delta, score, rank_position
         FROM daily_snapshots WHERE work_id=?
         ORDER BY snapshot_date DESC LIMIT 30`,
        [id],
      );

      let followed = false;
      try {
        await ensureFollowTable();
        const [followRows] = await pool.query<any[]>('SELECT work_id FROM user_follows WHERE work_id=?', [id]);
        followed = followRows.length > 0;
      } catch {
        followed = false;
      }

      res.json({ work: { ...works[0], followed }, tags, trend });
    } catch (dbError) {
      res.status(503).json({
        error: 'database unavailable',
        message: dbError instanceof Error ? dbError.message : 'database unavailable',
      });
    }
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/works/:id/trend  单作品趋势（按日）
 * 历史趋势直接来自 daily_snapshots，可记录任意长度的历史。
 */
router.get('/:id/trend', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'invalid id' });
    const days = Math.min(Math.max(Number(req.query.days ?? 30), 1), 365);

    try {
      const pool = getPool();
      const [rows] = await pool.query<any[]>(
        `SELECT DATE_FORMAT(snapshot_date, '%Y-%m-%d') AS snapshot_date,
                play_count, like_count, play_delta, score, rank_position
         FROM daily_snapshots WHERE work_id=?
         ORDER BY snapshot_date DESC LIMIT ?`,
        [id, days],
      );
      res.json({ items: rows.reverse() });
    } catch (dbError) {
      res.status(503).json({
        error: 'database unavailable',
        message: dbError instanceof Error ? dbError.message : 'database unavailable',
      });
    }
  } catch (e) {
    next(e);
  }
});

/** POST /api/works/:id/follow  关注作品 */
router.post('/:id/follow', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'invalid id' });

    try {
      await ensureFollowTable();
      const pool = getPool();
      await pool.query('INSERT IGNORE INTO user_follows (work_id) VALUES (?)', [id]);
    } catch {
      followedIds.add(id);
    }

    followedIds.add(id);
    res.json({ id, followed: true });
  } catch (e) {
    next(e);
  }
});

/** DELETE /api/works/:id/follow  取消关注 */
router.delete('/:id/follow', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'invalid id' });

    try {
      await ensureFollowTable();
      const pool = getPool();
      await pool.query('DELETE FROM user_follows WHERE work_id=?', [id]);
    } catch {
      followedIds.delete(id);
    }

    followedIds.delete(id);
    res.json({ id, followed: false });
  } catch (e) {
    next(e);
  }
});

export default router;
