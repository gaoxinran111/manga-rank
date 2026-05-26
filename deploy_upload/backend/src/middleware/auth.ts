import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';

// 确保 .env 已加载
dotenv.config({ path: path.resolve(process.cwd(), '..', '.env') });
dotenv.config();

export interface AuthUser {
  role: 'super' | 'admin' | 'user';
  username: string;
}

// 扩展 Express Request 类型
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'fallback_secret';
}

// 白名单路径（不需要鉴权）
const WHITE_LIST = ['/api/auth/login', '/api/auth/register', '/api/health', '/api/img-proxy'];

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  // 白名单直接放行
  if (WHITE_LIST.some(p => req.path === p)) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未登录，请先登录' });
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthUser;
    req.user = { role: decoded.role, username: decoded.username };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'token 无效或已过期' });
  }
}

export function superOnly(req: Request, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'super') {
    return res.status(403).json({ error: '需要总管理员权限' });
  }
  next();
}

export function adminOrSuper(req: Request, res: Response, next: NextFunction) {
  if (!req.user || (req.user.role !== 'super' && req.user.role !== 'admin')) {
    return res.status(403).json({ error: '需要管理员权限' });
  }
  next();
}
