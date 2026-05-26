'use client';

import { useEffect, useState, useRef } from 'react';
import { Bell, Info, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { API_BASE } from '@/lib/api';
import { getToken } from '@/lib/auth';

interface Notice {
  id: number;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'success' | 'error';
  created_at: string;
}

const typeIcon: Record<string, any> = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
  error: XCircle,
};

const typeColor: Record<string, string> = {
  info: 'text-blue-500',
  warning: 'text-amber-500',
  success: 'text-green-500',
  error: 'text-red-500',
};

export default function NotificationBell() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) return;

    fetch(`${API_BASE}/api/notices/active`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.notices) setNotices(data.notices);
      })
      .catch(() => {});
  }, []);

  // 点击外部关闭
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-card-alt)]"
      >
        <Bell className="h-4 w-4" />
        {notices.length > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
            {notices.length > 99 ? '99+' : notices.length}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-[360px] rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)]">
            <span className="text-sm font-semibold text-[var(--text-primary)]">系统公告</span>
            <span className="text-xs text-[var(--text-muted)]">{notices.length} 条</span>
          </div>

          {/* List */}
          <div className="max-h-[400px] overflow-y-auto">
            {notices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-[var(--text-muted)]">
                <Bell className="h-8 w-8 mb-2 opacity-30" />
                <span className="text-xs">暂无公告</span>
              </div>
            ) : (
              notices.map(notice => {
                const Icon = typeIcon[notice.type] || Info;
                const color = typeColor[notice.type] || 'text-blue-500';
                return (
                  <div
                    key={notice.id}
                    className="flex gap-3 px-4 py-3 border-b border-[var(--border-color)] last:border-b-0 hover:bg-[var(--bg-card-alt)] transition"
                  >
                    <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${color}`} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {notice.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                        {notice.content}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] mt-1 opacity-60">
                        {notice.created_at}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
