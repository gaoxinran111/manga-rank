'use client';

import { useEffect, useState } from 'react';
import { API_BASE } from '@/lib/api';
import { getToken } from '@/lib/auth';
import { X, Info, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

interface Notice {
  id: number;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'success' | 'error';
  created_at: string;
}

const typeConfig = {
  info: {
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-blue-800',
    icon: Info,
    iconColor: 'text-blue-500',
  },
  warning: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-800',
    icon: AlertTriangle,
    iconColor: 'text-amber-500',
  },
  success: {
    bg: 'bg-green-50 border-green-200',
    text: 'text-green-800',
    icon: CheckCircle2,
    iconColor: 'text-green-500',
  },
  error: {
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-800',
    icon: XCircle,
    iconColor: 'text-red-500',
  },
};

export default function NoticeBanner() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());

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

  const visibleNotices = notices.filter(n => !dismissed.has(n.id));
  if (visibleNotices.length === 0) return null;

  return (
    <div className="space-y-2 px-5 pt-3">
      {visibleNotices.map(notice => {
        const cfg = typeConfig[notice.type] || typeConfig.info;
        const Icon = cfg.icon;
        return (
          <div
            key={notice.id}
            className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${cfg.bg} animate-in slide-in-from-top-2`}
          >
            <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${cfg.iconColor}`} />
            <div className="flex-1 min-w-0">
              <div className={`text-sm font-medium ${cfg.text}`}>{notice.title}</div>
              {notice.content && (
                <div className={`mt-0.5 text-xs ${cfg.text} opacity-80 line-clamp-2`}>{notice.content}</div>
              )}
            </div>
            <button
              onClick={() => setDismissed(prev => new Set([...prev, notice.id]))}
              className={`flex-shrink-0 rounded p-1 ${cfg.text} opacity-60 hover:opacity-100 transition`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
