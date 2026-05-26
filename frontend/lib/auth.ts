'use client';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('manga_rank_token');
}

export function setToken(token: string) {
  localStorage.setItem('manga_rank_token', token);
}

export function clearToken() {
  localStorage.removeItem('manga_rank_token');
}

export interface UserInfo {
  role: 'super' | 'admin' | 'user';
  username: string;
}

/** 从 JWT token 中解析 payload（不验签，仅客户端使用） */
export function getUser(): UserInfo | null {
  const token = getToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    // 检查是否过期
    if (payload.exp && payload.exp * 1000 < Date.now()) {
      clearToken();
      return null;
    }
    return { role: payload.role, username: payload.username };
  } catch {
    return null;
  }
}

export function isSuper(): boolean {
  const user = getUser();
  return user?.role === 'super';
}

export function isLoggedIn(): boolean {
  return getUser() !== null;
}
