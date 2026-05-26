import { Router, Request, Response } from 'express';
import { getPool } from '../db/pool';
import { adminOrSuper } from '../middleware/auth';

const router = Router();
const pool = getPool();

/**
 * 素材访问权限检查中间件
 * - super / admin 角色始终放行
 * - user 角色需要 material_access = 1
 */
async function materialAccess(req: Request, res: Response, next: Function) {
  const user = req.user;
  if (!user) return res.status(401).json({ error: '未登录' });

  // 管理员直接放行
  if (user.role === 'super' || user.role === 'admin') return next();

  // 普通用户查询 material_access
  try {
    const [rows]: any = await pool.query(
      'SELECT material_access FROM admins WHERE username = ?',
      [user.username]
    );
    if (rows.length > 0 && rows[0].material_access === 1) {
      return next();
    }
    return res.status(403).json({ error: '无权访问素材内容' });
  } catch {
    return res.status(500).json({ error: '权限检查失败' });
  }
}

// GET /api/material - 获取素材列表（需要素材权限）
router.get('/', materialAccess, async (_req: Request, res: Response) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM materials ORDER BY created_at DESC'
    );
    return res.json({ items: rows });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/material/check-access - 检查当前用户是否有素材访问权限
router.get('/check-access', async (req: Request, res: Response) => {
  const user = req.user;
  if (!user) return res.json({ hasAccess: false });
  if (user.role === 'super' || user.role === 'admin') {
    return res.json({ hasAccess: true, canEdit: true });
  }
  try {
    const [rows]: any = await pool.query(
      'SELECT material_access FROM admins WHERE username = ?',
      [user.username]
    );
    const hasAccess = rows.length > 0 && rows[0].material_access === 1;
    return res.json({ hasAccess, canEdit: false });
  } catch {
    return res.json({ hasAccess: false, canEdit: false });
  }
});

// POST /api/material - 新增素材（管理员/总管理员）
router.post('/', adminOrSuper, async (req: Request, res: Response) => {
  try {
    const { content, image_url } = req.body;
    if (!content && !image_url) {
      return res.status(400).json({ error: '内容和图片至少填写一项' });
    }
    const username = req.user?.username ?? 'unknown';
    const [result]: any = await pool.query(
      'INSERT INTO materials (content, image_url, created_by) VALUES (?, ?, ?)',
      [content || null, image_url || null, username]
    );
    return res.json({ id: result.insertId, message: '发布成功' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/material/:id - 编辑素材（管理员/总管理员）
router.put('/:id', adminOrSuper, async (req: Request, res: Response) => {
  try {
    const { content, image_url } = req.body;
    const fields: string[] = [];
    const params: any[] = [];
    if (content !== undefined) { fields.push('content = ?'); params.push(content); }
    if (image_url !== undefined) { fields.push('image_url = ?'); params.push(image_url); }
    if (fields.length === 0) return res.status(400).json({ error: '无更新字段' });
    params.push(req.params.id);
    await pool.query(`UPDATE materials SET ${fields.join(', ')} WHERE id = ?`, params);
    return res.json({ message: '更新成功' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/material/:id - 删除素材（管理员/总管理员）
router.delete('/:id', adminOrSuper, async (req: Request, res: Response) => {
  try {
    await pool.query('DELETE FROM materials WHERE id = ?', [req.params.id]);
    return res.json({ message: '删除成功' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
