import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { getPool } from '../db/pool';
import { superOnly } from '../middleware/auth';

const router = Router();
const pool = getPool();

function getJwtSecret() { return process.env.JWT_SECRET || 'fallback_secret'; }
function getAdminUser() { return process.env.ADMIN_USER || 'admin'; }
function getAdminPass() { return process.env.ADMIN_PASS || 'admin123'; }

// 密码哈希（sha256 + 固定盐）
const SALT = 'manga_rank_salt_2024';
function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password + SALT).digest('hex');
}

function signToken(payload: { role: string; username: string }): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '24h' });
}

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }

  // 1. 先匹配总管理员（.env）
  if (username === getAdminUser() && password === getAdminPass()) {
    const token = signToken({ role: 'super', username });
    return res.json({ token, role: 'super', username });
  }

  // 2. 查数据库用户（子管理员/普通用户）
  try {
    const [rows]: any = await pool.query(
      'SELECT id, username, password_hash, role FROM admins WHERE username = ?',
      [username]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    const admin = rows[0];
    if (admin.password_hash !== hashPassword(password)) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    const userRole = admin.role || 'user';
    const token = signToken({ role: userRole, username: admin.username });
    return res.json({ token, role: userRole, username: admin.username });
  } catch (err: any) {
    console.error('[auth/login]', err);
    return res.status(500).json({ error: '服务器内部错误' });
  }
});

// GET /api/auth/check
router.get('/check', (req: Request, res: Response) => {
  // authMiddleware 已经验证过 token，如果能到这里说明有效
  if (req.user) {
    return res.json({ valid: true, role: req.user.role, username: req.user.username });
  }
  return res.status(401).json({ valid: false });
});

// GET /api/auth/admins - 仅总管理员可列出用户
router.get('/admins', superOnly, async (_req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query(
      'SELECT id, username, role, material_access, created_at FROM admins ORDER BY created_at DESC'
    );
    return res.json({ admins: rows });
  } catch (err: any) {
    console.error('[auth/admins]', err);
    return res.status(500).json({ error: '查询失败' });
  }
});

// POST /api/auth/admins - 仅总管理员可添加子管理员
router.post('/admins', superOnly, async (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }
  if (username.length < 2 || username.length > 50) {
    return res.status(400).json({ error: '用户名长度 2-50 字符' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: '密码至少 4 个字符' });
  }
  // 不允许与总管理员同名
  if (username === getAdminUser()) {
    return res.status(400).json({ error: '该用户名已被占用' });
  }

  try {
    const passwordHash = hashPassword(password);
    await pool.query(
      'INSERT INTO admins (username, password_hash) VALUES (?, ?)',
      [username, passwordHash]
    );
    return res.json({ success: true, message: `子管理员 "${username}" 添加成功` });
  } catch (err: any) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: '该用户名已存在' });
    }
    console.error('[auth/admins POST]', err);
    return res.status(500).json({ error: '添加失败' });
  }
});

// DELETE /api/auth/admins/:id - 仅总管理员可删除用户
router.delete('/admins/:id', superOnly, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id || isNaN(id)) {
    return res.status(400).json({ error: '无效的 ID' });
  }
  try {
    const [result]: any = await pool.query('DELETE FROM admins WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    return res.json({ success: true, message: '删除成功' });
  } catch (err: any) {
    console.error('[auth/admins DELETE]', err);
    return res.status(500).json({ error: '删除失败' });
  }
});

// PUT /api/auth/admins/:id/role - 总管理员修改用户角色
router.put('/admins/:id/role', superOnly, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { role } = req.body;
  if (!id || isNaN(id)) {
    return res.status(400).json({ error: '无效的 ID' });
  }
  if (!role || !['admin', 'user'].includes(role)) {
    return res.status(400).json({ error: '角色只能是 admin 或 user' });
  }
  try {
    const [result]: any = await pool.query('UPDATE admins SET role = ? WHERE id = ?', [role, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    return res.json({ success: true, message: `已将用户角色设为 ${role === 'admin' ? '管理员' : '普通用户'}` });
  } catch (err: any) {
    console.error('[auth/admins PUT role]', err);
    return res.status(500).json({ error: '修改失败' });
  }
});

// PUT /api/auth/admins/:id/material-access - 总管理员切换用户素材权限
router.put('/admins/:id/material-access', superOnly, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { material_access } = req.body;
  if (!id || isNaN(id)) {
    return res.status(400).json({ error: '无效的 ID' });
  }
  const val = material_access ? 1 : 0;
  try {
    const [result]: any = await pool.query('UPDATE admins SET material_access = ? WHERE id = ?', [val, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    return res.json({ success: true, message: val ? '已授予素材查看权限' : '已取消素材查看权限' });
  } catch (err: any) {
    console.error('[auth/admins PUT material-access]', err);
    return res.status(500).json({ error: '修改失败' });
  }
});

// ================== 邀请码管理 ==================

// 生成随机邀请码
function generateInviteCode(): string {
  return crypto.randomBytes(8).toString('hex').toUpperCase();
}

// POST /api/auth/invite-codes - 仅总管理员生成邀请码
router.post('/invite-codes', superOnly, async (req: Request, res: Response) => {
  const count = Math.min(Math.max(Number(req.body.count) || 1, 1), 20);
  try {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = generateInviteCode();
      await pool.query('INSERT INTO invite_codes (code) VALUES (?)', [code]);
      codes.push(code);
    }
    return res.json({ success: true, codes });
  } catch (err: any) {
    console.error('[auth/invite-codes POST]', err);
    return res.status(500).json({ error: '生成邀请码失败' });
  }
});

// GET /api/auth/invite-codes - 仅总管理员查看邀请码列表
router.get('/invite-codes', superOnly, async (_req: Request, res: Response) => {
  try {
    const [rows]: any = await pool.query(
      'SELECT id, code, used_by, used_at, created_at FROM invite_codes ORDER BY created_at DESC LIMIT 100'
    );
    return res.json({ codes: rows });
  } catch (err: any) {
    console.error('[auth/invite-codes GET]', err);
    return res.status(500).json({ error: '查询失败' });
  }
});

// DELETE /api/auth/invite-codes/:id - 仅总管理员删除邀请码
router.delete('/invite-codes/:id', superOnly, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!id || isNaN(id)) return res.status(400).json({ error: '无效 ID' });
  try {
    await pool.query('DELETE FROM invite_codes WHERE id = ?', [id]);
    return res.json({ success: true });
  } catch (err: any) {
    console.error('[auth/invite-codes DELETE]', err);
    return res.status(500).json({ error: '删除失败' });
  }
});

// ================== 注册 ==================

// POST /api/auth/register - 邀请码 + 邮箱 + 密码注册（无需登录）
router.post('/register', async (req: Request, res: Response) => {
  const { invite_code, email, password } = req.body;
  if (!invite_code || !email || !password) {
    return res.status(400).json({ error: '邀请码、邮箱和密码不能为空' });
  }
  // 邮箱格式校验
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: '邮箱格式不正确' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: '密码至少 4 个字符' });
  }
  // 不能与总管理员同名
  if (email === getAdminUser()) {
    return res.status(400).json({ error: '该邮箱已被占用' });
  }

  try {
    // 验证邀请码
    const [codeRows]: any = await pool.query(
      'SELECT id, used_by FROM invite_codes WHERE code = ?',
      [invite_code]
    );
    if (codeRows.length === 0) {
      return res.status(400).json({ error: '邀请码无效' });
    }
    if (codeRows[0].used_by) {
      return res.status(400).json({ error: '邀请码已被使用' });
    }

    // 写入 admins 表（角色为普通用户）
    const passwordHash = hashPassword(password);
    await pool.query(
      'INSERT INTO admins (username, password_hash, role) VALUES (?, ?, ?)',
      [email, passwordHash, 'user']
    );

    // 标记邀请码已使用
    await pool.query(
      'UPDATE invite_codes SET used_by = ?, used_at = NOW() WHERE id = ?',
      [email, codeRows[0].id]
    );

    // 注册成功直接签发 token（角色为普通用户）
    const token = signToken({ role: 'user', username: email });
    return res.json({ success: true, token, role: 'user', username: email });
  } catch (err: any) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: '该邮箱已注册' });
    }
    console.error('[auth/register]', err);
    return res.status(500).json({ error: '注册失败，请稍后重试' });
  }
});

export default router;
