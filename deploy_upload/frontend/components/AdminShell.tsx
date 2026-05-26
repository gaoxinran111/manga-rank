'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3, BookOpenText, ChevronRight,
  FileText, Home, LogOut, Moon, Search, Settings, Sun, TrendingUp,
} from 'lucide-react';
import { useTheme } from './ThemeProvider';
import { clearToken, getToken, getUser } from '@/lib/auth';
import { API_BASE } from '@/lib/api';
import NoticeBanner from './NoticeBanner';
import NotificationBell from './NotificationBell';

const navItems = [
  { label: '首页', icon: Home, href: '/' },
  { label: '红果榜单', icon: BarChart3, href: '/rankings' },
  { label: '抖音榜单', icon: TrendingUp, href: '/douyin' },
  { label: '版权内容', icon: BookOpenText, href: '/copyright' },
  { label: '素材/文案', icon: FileText, href: '/material', materialOnly: true },
  { label: '系统设置', icon: Settings, href: '/settings', adminOnly: true },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const user = getUser();
  const [materialAccess, setMaterialAccess] = useState<boolean | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');

  // 检查素材访问权限
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    fetch(`${API_BASE}/api/material/check-access`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => setMaterialAccess(d.hasAccess ?? false))
      .catch(() => setMaterialAccess(false));
  }, []);

  function handleLogout() {
    clearToken();
    window.location.href = '/login';
  }

  function isActive(item: typeof navItems[number]) {
    if (item.href === '/') return pathname === '/';
    return pathname.startsWith(item.href);
  }

  const isAdminOrSuper = user?.role === 'super' || user?.role === 'admin';

  function getRoleLabel(role?: string) {
    switch (role) {
      case 'super': return '总管理员';
      case 'admin': return '管理员';
      default: return '普通用户';
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Sidebar */}
      <aside className="sidebar-pattern fixed inset-y-0 left-0 z-40 flex w-[180px] flex-col bg-[var(--bg-sidebar)] text-[var(--text-sidebar)]">
        {/* Logo */}
        <div className="flex h-14 items-center gap-2.5 border-b border-white/5 px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)]">
            <svg viewBox="0 0 24 24" fill="white" className="h-4 w-4"><polygon points="9,6 9,18 18,12" /></svg>
          </div>
          <span className="text-sm font-bold text-white">红果短剧</span>
          <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[9px] font-bold text-white">DB</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-0.5 px-2 py-4">
          {navItems.map(item => {
            // 普通用户隐藏管理员专属入口
            if ((item as any).adminOnly && !isAdminOrSuper) return null;
            // 素材权限检查
            if ((item as any).materialOnly && !isAdminOrSuper && !materialAccess) return null;
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] transition ${
                  active
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] font-medium'
                    : 'text-[var(--text-sidebar)] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>


      </aside>

      {/* Main content */}
      <div className="min-h-screen pl-[180px]">
        {/* Header */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-color)] bg-[var(--bg-header)] backdrop-blur">
          <div className="flex h-12 items-center justify-between px-5">
            {/* Left: breadcrumb */}
            <div className="flex items-center gap-2 text-sm">
              <button className="mr-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  <path d="M3 12h18M3 6h18M3 18h18"/>
                </svg>
              </button>
              <Link href="/" className="text-[var(--text-secondary)] hover:text-[var(--accent)]">首页</Link>
              <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span className="font-medium text-[var(--text-primary)]">
                {navItems.find(item => isActive(item) && item.href !== '/')?.label ?? '首页'}
              </span>
            </div>

            {/* Right: search + actions */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  className="h-9 w-[280px] rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] pl-9 pr-3 text-xs text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
                  placeholder="搜索作品/榜单、作者、ID、关键词..."
                  value={globalSearch}
                  onChange={e => setGlobalSearch(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && globalSearch.trim()) {
                      router.push(`/rankings?title=${encodeURIComponent(globalSearch.trim())}`);
                    }
                  }}
                />
              </div>
              {/* Theme toggle */}
              <button
                onClick={toggle}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-card-alt)]"
                title={theme === 'dark' ? '切换到白昼模式' : '切换到暗夜模式'}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              {/* Notification bell */}
              <NotificationBell />
              {/* User info + logout */}
              <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-color)]">
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-center text-xs font-bold leading-8 text-white">
                  {user?.username?.charAt(0).toUpperCase() ?? 'A'}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-medium text-[var(--text-primary)] leading-tight">{user?.username ?? '用户'}</span>
                  <span className="text-[10px] text-[var(--text-muted)] leading-tight">{getRoleLabel(user?.role)}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-card-alt)] hover:text-red-500 transition"
                  title="退出登录"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </header>
        <NoticeBanner />
        {children}
      </div>
    </div>
  );
}
