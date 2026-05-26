import { Router, Request, Response } from 'express';
import { getPool } from '../db/pool';
import { superOnly } from '../middleware/auth';

const router = Router();
const pool = getPool();

// GET /api/copyright - 获取版权内容列表（所有登录用户可查看）
router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, category, keyword } = req.query;
    let sql = 'SELECT * FROM copyright_books WHERE 1=1';
    const params: any[] = [];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (keyword) {
      sql += ' AND (title LIKE ? OR author LIKE ? OR description LIKE ?)';
      const kw = `%${keyword}%`;
      params.push(kw, kw, kw);
    }

    sql += ' ORDER BY created_at DESC';

    const [rows] = await pool.query(sql, params);
    return res.json({ books: rows });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/copyright/:id - 获取单本详情
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query('SELECT * FROM copyright_books WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: '资源不存在' });
    return res.json({ book: rows[0] });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/copyright - 新增版权内容（仅管理员）
router.post('/', superOnly, async (req: Request, res: Response) => {
  try {
    const { title, author, description, cover_url, price, category, file_url, status } = req.body;
    if (!title) return res.status(400).json({ error: '标题不能为空' });

    const username = (req as any).user?.username ?? 'unknown';
    const [result]: any = await pool.query(
      `INSERT INTO copyright_books (title, author, description, cover_url, price, category, file_url, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, author || null, description || null, cover_url || null, price ?? 0, category || '通用', file_url || null, status || 'active', username]
    );

    return res.json({ id: result.insertId, message: '添加成功' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/copyright/:id - 编辑版权内容（仅管理员）
router.put('/:id', superOnly, async (req: Request, res: Response) => {
  try {
    const { title, author, description, cover_url, price, category, file_url, status } = req.body;
    const fields: string[] = [];
    const params: any[] = [];

    if (title !== undefined) { fields.push('title = ?'); params.push(title); }
    if (author !== undefined) { fields.push('author = ?'); params.push(author); }
    if (description !== undefined) { fields.push('description = ?'); params.push(description); }
    if (cover_url !== undefined) { fields.push('cover_url = ?'); params.push(cover_url); }
    if (price !== undefined) { fields.push('price = ?'); params.push(price); }
    if (category !== undefined) { fields.push('category = ?'); params.push(category); }
    if (file_url !== undefined) { fields.push('file_url = ?'); params.push(file_url); }
    if (status !== undefined) { fields.push('status = ?'); params.push(status); }

    if (fields.length === 0) return res.status(400).json({ error: '无更新字段' });

    params.push(req.params.id);
    await pool.query(`UPDATE copyright_books SET ${fields.join(', ')} WHERE id = ?`, params);
    return res.json({ message: '更新成功' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/copyright/:id - 删除版权内容（仅管理员）
router.delete('/:id', superOnly, async (req: Request, res: Response) => {
  try {
    await pool.query('DELETE FROM copyright_books WHERE id = ?', [req.params.id]);
    return res.json({ message: '删除成功' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/copyright/categories/list - 获取所有分类
router.get('/categories/list', async (_req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query('SELECT DISTINCT category FROM copyright_books ORDER BY category');
    return res.json({ categories: rows.map((r: any) => r.category) });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
