'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { API_BASE } from '@/lib/api';
import { Bot, RefreshCw, CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react';

interface CrawlLog {
  id: number;
  run_date: string;
  source: string;
  mode: string;
  trigger: string;
  status: string;
  item_count: number;
  duration_ms: number;
  message: string;
  created_at: string;
}

export default function CrawlerLogsPage() {
  const [logs, setLogs] = useState<CrawlLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/crawler/logs`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLogs(data.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '获取日志失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, []);

  const statusIcon = (status: string) => {
    switch (status) {
      case 'success': return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'failed': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'running': return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      default: return <Clock className="h-4 w-4 text-slate-400" />;
    }
  };

  return (
    <AdminShell>
      <main className="p-4">
        <div className="border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-[#1677ff]" />
              <h1 className="text-lg font-semibold text-slate-800">爬虫日志</h1>
              <span className="text-xs text-slate-500">查看历史爬虫执行记录</span>
            </div>
            <button
              onClick={fetchLogs}
              disabled={loading}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-200 bg-white px-3 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 刷新
            </button>
          </div>

          {error && (
            <div className="mx-5 mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="overflow-x-auto px-5 py-4">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#f2f4f7] text-slate-700">
                <tr>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">时间</th>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">状态</th>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">模式</th>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">触发方式</th>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">入库数</th>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">耗时</th>
                  <th className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-semibold">备注</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, idx) => (
                  <tr key={log.id ?? idx} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap">{log.created_at ?? log.run_date}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1">
                        {statusIcon(log.status)}
                        <span className={log.status === 'success' ? 'text-green-700' : log.status === 'failed' ? 'text-red-700' : 'text-slate-600'}>
                          {log.status}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3">{log.mode}</td>
                    <td className="px-4 py-3">{log.trigger === 'cron' ? '定时' : '手动'}</td>
                    <td className="px-4 py-3 font-mono">{log.item_count ?? '-'}</td>
                    <td className="px-4 py-3 font-mono">{log.duration_ms ? `${(log.duration_ms / 1000).toFixed(1)}s` : '-'}</td>
                    <td className="px-4 py-3 max-w-xs truncate text-slate-500">{log.message}</td>
                  </tr>
                ))}
                {!loading && logs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      暂无爬虫执行记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </AdminShell>
  );
}
