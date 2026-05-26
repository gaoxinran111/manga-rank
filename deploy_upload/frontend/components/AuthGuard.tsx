'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { isLoggedIn, getToken } from '@/lib/auth';
import { API_BASE } from '@/lib/api';

/** 不需要登录保护的路径 */
const PUBLIC_PATHS = ['/login', '/register'];

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    // 公开页面直接放行
    if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
      setChecked(true);
      return;
    }

    // 检查本地 token
    if (!isLoggedIn()) {
      router.replace('/login');
      return;
    }

    // 向后端验证 token 有效性
    const token = getToken();
    fetch(`${API_BASE}/api/auth/check`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(res => {
        if (res.ok) {
          setChecked(true);
        } else {
          router.replace('/login');
        }
      })
      .catch(() => {
        // 网络错误时仍放行（离线容错）
        setChecked(true);
      });
  }, [pathname, router]);

  // 公开页面直接渲染
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return <>{children}</>;
  }

  // 等待验证完成
  if (!checked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-slate-400 text-sm">验证登录中...</div>
      </div>
    );
  }

  return <>{children}</>;
}
