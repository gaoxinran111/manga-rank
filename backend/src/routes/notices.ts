import { Router, Request, Response } from 'express';
import { getPool } from '../db/pool';
import { superOnly } from '../middleware/auth';

const router = Router();
const pool = getPool();

// GET /api/notices/active - 获取当前活动公告（所有已登录用户可见）
router.get('/active', async (_req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query(
      'SELECT id, title, content, type, created_at FROM notices WHERE active = 1 ORDER BY created_at DESC LIMIT 5'
    );
    return res.json({ notices: rows });
  } catch (err: any) {
    console.error('[notices/active]', err);
    return res.status(500).json({ error: '获取公告失败' });
  }
});

// GET /api/notices - 总管理员查看所有公告
router.get('/', superOnly, async (_req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query(
      'SELECT id, title, content, type, active, created_at, updated_at FROM notices ORDER BY created_at DESC LIMIT 50'
    );
    return res.json({ notices: rows });
  } catch (err: any) {
    console.error('[notices GET]', err);
    return res.status(500).json({ error: '查询失败' });
  }
});

// POST /api/notices - 总管理员发布公告
router.post('/', superOnly, async (req: Request, res: Response) => {
  const { title, content, type } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: '标题和内容不能为空' });
  }
  const noticeType = ['info', 'warning', 'success', 'error'].includes(type) ? type : 'info';
  try {
    const [result]: any = await pool.query(
      'INSERT INTO notices (title, content, type) VALUES (?, ?, ?)',
      [title.slice(0, 100), content, noticeType]
    );
    return res.json({ success: true, id: result.insertId });
  } catch (err: any) {
    console.error('[notices POST]', err);
    return res.status(500).json({ error: '发布失败' });
  }
});

// PUT /api/notices/:id - 总管理员编辑公告
router.put('/:id', superOnly, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id || isNaN(id)) return res.status(400).json({ error: '无效 ID' });

  const { title, content, type, active } = req.body;
  const fields: string[] = [];
  const values: any[] = [];

  if (title !== undefined) { fields.push('title = ?'); values.push(title.slice(0, 100)); }
  if (content !== undefined) { fields.push('content = ?'); values.push(content); }
  if (type !== undefined && ['info', 'warning', 'success', 'error'].includes(type)) {
    fields.push('type = ?'); values.push(type);
  }
  if (active !== undefined) { fields.push('active = ?'); values.push(active ? 1 : 0); }

  if (fields.length === 0) return res.status(400).json({ error: '无更新内容' });

  values.push(id);
  try {
    await pool.query(`UPDATE notices SET ${fields.join(', ')} WHERE id = ?`, values);
    return res.json({ success: true });
  } catch (err: any) {
    console.error('[notices PUT]', err);
    return res.status(500).json({ error: '更新失败' });
  }
});

// DELETE /api/notices/:id - 总管理员删除公告
router.delete('/:id', superOnly, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id || isNaN(id)) return res.status(400).json({ error: '无效 ID' });
  try {
    await pool.query('DELETE FROM notices WHERE id = ?', [id]);
    return res.json({ success: true });
  } catch (err: any) {
    console.error('[notices DELETE]', err);
    return res.status(500).json({ error: '删除失败' });
  }
});

export default router;
