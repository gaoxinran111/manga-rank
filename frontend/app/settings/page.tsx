'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { API_BASE } from '@/lib/api';
import { isSuper, getToken } from '@/lib/auth';
import { Settings, Save, RefreshCw, Bot, CheckCircle2, XCircle, Clock, Loader2, Users, Trash2, UserPlus, Ticket, Copy, Check, Megaphone, Plus, Pencil, ToggleLeft, ToggleRight, Zap } from 'lucide-react';

interface SystemConfig {
  crawler_cron: string;
  douyin_cron: string;
  crawler_mode: string;
  kline_refresh_interval: number;
  ranking_refresh_interval: number;
  api_key_masked: string;
  db_host: string;
  db_name: string;
  hongguo_url: string;
}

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

interface AdminAccount {
  id: number;
  username: string;
  role: 'admin' | 'user';
  material_access: number;
  created_at: string;
}

type TabKey = 'config' | 'logs' | 'accounts' | 'invites' | 'notices';

/** 带认证头的 fetch 封装 */
function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const h: Record<string, string> = { ...extra };
  const token = getToken();
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

export default function SettingsPage() {
  const [tab, setTab] = useState<TabKey>('config');
  const isSuperAdmin = isSuper();

  const tabs: { key: TabKey; label: string; icon: React.ReactNode; superOnly?: boolean }[] = [
    { key: 'config', label: '系统配置', icon: <Settings className="h-4 w-4" /> },
    { key: 'logs', label: '爬虫日志', icon: <Bot className="h-4 w-4" /> },
    { key: 'accounts', label: '账号管理', icon: <Users className="h-4 w-4" />, superOnly: true },
    { key: 'invites', label: '邀请码', icon: <Ticket className="h-4 w-4" />, superOnly: true },
    { key: 'notices', label: '公告管理', icon: <Megaphone className="h-4 w-4" />, superOnly: true },
  ];

  return (
    <AdminShell>
      <main className="p-4">
        <div className="border border-slate-200 bg-white shadow-sm">
          {/* Tab bar */}
          <div className="flex border-b border-slate-200">
            {tabs.map(t => {
              if (t.superOnly && !isSuperAdmin) return null;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-1.5 px-5 py-3 text-sm font-medium border-b-2 transition ${
                    tab === t.key
                      ? 'border-[#1677ff] text-[#1677ff]'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab content */}
          {tab === 'config' && <ConfigTab />}
          {tab === 'logs' && <LogsTab />}
          {tab === 'accounts' && isSuperAdmin && <AccountsTab />}
          {tab === 'invites' && isSuperAdmin && <InviteCodesTab />}
          {tab === 'notices' && isSuperAdmin && <NoticesTab />}
        </div>
      </main>
    </AdminShell>
  );
}

/* ==================== 系统配置 Tab ==================== */
function ConfigTab() {
  const [config, setConfig] = useState<SystemConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [crawlingHg, setCrawlingHg] = useState(false);
  const [crawlMsgHg, setCrawlMsgHg] = useState('');
  const [crawlingDy, setCrawlingDy] = useState(false);
  const [crawlMsgDy, setCrawlMsgDy] = useState('');

  const fetchConfig = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/settings`, { headers: authHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setConfig(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '获取配置失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchConfig(); }, []);

  const handleSave = async () => {
    if (!config) return;
    setLoading(true);
    setSaved(false);
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ crawler_cron: config.crawler_cron, douyin_cron: config.douyin_cron, crawler_mode: config.crawler_mode, kline_refresh_interval: config.kline_refresh_interval, ranking_refresh_interval: config.ranking_refresh_interval }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCrawl = async (platform: 'hongguo' | 'douyin') => {
    const setMsg = platform === 'hongguo' ? setCrawlMsgHg : setCrawlMsgDy;
    const setCrawling = platform === 'hongguo' ? setCrawlingHg : setCrawlingDy;
    setCrawling(true);
    setMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/crawler/run`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ mode: 'auto', platform }),
      });
      const data = await res.json();
      if (data.busy) {
        setMsg('已有爬虫任务执行中，请稍候');
      } else if (data.status === 'running') {
        setMsg(data.message ?? '爬虫已在后台启动，完成后榜单会自动刷新');
      } else {
        setMsg(data.message ?? '爬取完成');
      }
    } catch (e) {
      setMsg('爬取失败：' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setCrawling(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-semibold text-slate-700">系统配置</h2>
        <div className="flex items-center gap-2">
          {saved && <span className="text-xs text-green-600">已保存</span>}
          <button onClick={handleSave} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1677ff] px-3 text-xs text-white disabled:opacity-50">
            <Save className="h-3.5 w-3.5" /> 保存
          </button>
          <button onClick={fetchConfig} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-200 bg-white px-3 text-xs text-slate-600 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 刷新
          </button>
        </div>
      </div>

      {error && <div className="mx-5 mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600">{error}</div>}

      {config && (
        <div className="px-5 py-5 space-y-5">
          <section>
            <h2 className="text-sm font-semibold text-slate-800 mb-3">爬虫配置</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">红果定时任务 (Cron)</span>
                <input className="mt-1 w-full rounded border border-slate-200 px-3 py-2 text-sm" value={config.crawler_cron} onChange={e => setConfig({ ...config, crawler_cron: e.target.value })} placeholder="0 * * * *" />
                <span className="text-[10px] text-slate-400">默认每小时整点执行，设为 off 关闭</span>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">抖音定时任务 (Cron)</span>
                <input className="mt-1 w-full rounded border border-slate-200 px-3 py-2 text-sm" value={config.douyin_cron ?? ''} onChange={e => setConfig({ ...config, douyin_cron: e.target.value })} placeholder="留空则不启用定时抓取" />
                <span className="text-[10px] text-slate-400">如 30 * * * *，留空或 off 表示不启用</span>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">默认抓取模式</span>
                <select className="mt-1 w-full rounded border border-slate-200 px-3 py-2 text-sm" value={config.crawler_mode} onChange={e => setConfig({ ...config, crawler_mode: e.target.value })}>
                  <option value="auto">auto (自动判断)</option>
                  <option value="real">real (真实API)</option>
                  <option value="file">file (本地文件导入)</option>
                  <option value="mock">mock (模拟数据)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">K线图刷新间隔（秒）</span>
                <input type="number" min={5} max={600} className="mt-1 w-full rounded border border-slate-200 px-3 py-2 text-sm" value={config.kline_refresh_interval} onChange={e => setConfig({ ...config, kline_refresh_interval: Number(e.target.value) || 30 })} />
                <span className="text-[10px] text-slate-400">空闲时轮询间隔，范围 5-600 秒</span>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">榜单自动刷新间隔（小时）</span>
                <input type="number" min={1} max={24} className="mt-1 w-full rounded border border-slate-200 px-3 py-2 text-sm" value={config.ranking_refresh_interval} onChange={e => setConfig({ ...config, ranking_refresh_interval: Number(e.target.value) || 1 })} />
                <span className="text-[10px] text-slate-400">范围 1-24 小时，爬虫运行时自动加快到5 秒</span>
              </label>
              <div className="md:col-span-2">
                <span className="text-xs font-medium text-slate-600 block mb-2">手动触发爬取</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleManualCrawl('hongguo')}
                    disabled={crawlingHg || loading}
                    className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-200 bg-white px-4 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
                    title="立即触发一次红果爬虫任务"
                  >
                    {crawlingHg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5 text-amber-500" />}
                    红果手动爬取
                  </button>
                  <button
                    onClick={() => handleManualCrawl('douyin')}
                    disabled={crawlingDy || loading}
                    className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-200 bg-white px-4 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition"
                    title="立即触发一次抖音爬虫任务"
                  >
                    {crawlingDy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5 text-blue-500" />}
                    抖音手动爬取
                  </button>
                </div>
                {crawlMsgHg && (
                  <div className={`mt-1.5 text-[11px] ${crawlMsgHg.includes('失败') ? 'text-red-500' : 'text-green-600'}`}>红果：{crawlMsgHg}</div>
                )}
                {crawlMsgDy && (
                  <div className={`mt-1 text-[11px] ${crawlMsgDy.includes('失败') ? 'text-red-500' : 'text-blue-600'}`}>抖音：{crawlMsgDy}</div>
                )}
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-800 mb-3">数据源</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">红果API地址</span>
                <input className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500" value={config.hongguo_url} readOnly />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">API Key</span>
                <input className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500" value={config.api_key_masked} readOnly />
                <span className="text-[10px] text-slate-400">修改API Key请编辑 .env 文件</span>
              </label>
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-800 mb-3">数据库</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-600">数据库主机</span>
                <input className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500" value={config.db_host} readOnly />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600">数据库名称</span>
                <input className="mt-1 w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500" value={config.db_name} readOnly />
              </label>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

/* ==================== 爬虫日志 Tab ==================== */
function LogsTab() {
  const [logs, setLogs] = useState<CrawlLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/crawler/logs`, { headers: authHeaders() });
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
    <div>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <span className="text-xs text-slate-500">历史爬虫执行记录</span>
        <button onClick={fetchLogs} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-200 bg-white px-3 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 刷新
        </button>
      </div>

      {error && <div className="mx-5 mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600">{error}</div>}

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
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">暂无爬虫执行记录</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== 账号管理 Tab ==================== */
function AccountsTab() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [addError, setAddError] = useState('');

  const fetchAdmins = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/auth/admins`, { headers: authHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setAdmins(data.admins ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '获取管理员列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAdmins(); }, []);

  const handleAdd = async () => {
    setAddError('');
    if (!newUsername || !newPassword) { setAddError('请填写完整'); return; }
    try {
      const res = await fetch(`${API_BASE}/api/auth/admins`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ username: newUsername, password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) { setAddError(data.error || '添加失败'); return; }
      setNewUsername('');
      setNewPassword('');
      setShowAdd(false);
      fetchAdmins();
    } catch {
      setAddError('网络异常');
    }
  };

  const handleDelete = async (id: number, username: string) => {
    if (!confirm(`确定删除用户 "${username}" 吗？`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/auth/admins/${id}`, { method: 'DELETE', headers: authHeaders() });
      if (!res.ok) { const d = await res.json(); alert(d.error || '删除失败'); return; }
      fetchAdmins();
    } catch {
      alert('网络异常');
    }
  };

  const handleRoleChange = async (id: number, newRole: 'admin' | 'user') => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/admins/${id}/role`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || '修改失败'); return; }
      fetchAdmins();
    } catch {
      alert('网络异常');
    }
  };

  const handleMaterialAccess = async (id: number, grant: boolean) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/admins/${id}/material-access`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ material_access: grant }),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || '修改失败'); return; }
      fetchAdmins();
    } catch {
      alert('网络异常');
    }
  };

  return (
    <div className="px-5 py-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">账号管理</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">管理所有用户账号，可设定用户角色（管理员/普通用户）</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1677ff] px-3 text-xs text-white">
          <UserPlus className="h-3.5 w-3.5" /> 添加管理员
        </button>
      </div>

      {showAdd && (
        <div className="mb-4 rounded border border-blue-100 bg-blue-50 p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              className="rounded border border-slate-200 px-3 py-2 text-sm"
              placeholder="用户名（2-50字符）"
              value={newUsername}
              onChange={e => setNewUsername(e.target.value)}
            />
            <input
              type="password"
              className="rounded border border-slate-200 px-3 py-2 text-sm"
              placeholder="密码（至少4字符）"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
            />
            <div className="flex gap-2">
              <button onClick={handleAdd} className="rounded bg-[#1677ff] px-4 py-2 text-xs text-white">确认添加</button>
              <button onClick={() => { setShowAdd(false); setAddError(''); }} className="rounded border border-slate-200 px-4 py-2 text-xs text-slate-600">取消</button>
            </div>
          </div>
          {addError && <div className="mt-2 text-xs text-red-600">{addError}</div>}
        </div>
      )}

      {error && <div className="mb-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600">{error}</div>}

      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-[#f2f4f7] text-slate-700">
          <tr>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">ID</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">用户名</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">角色</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">素材权限</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">创建时间</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">操作</th>
          </tr>
        </thead>
        <tbody>
          {admins.map(admin => (
            <tr key={admin.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3 font-mono">{admin.id}</td>
              <td className="px-4 py-3 font-medium">{admin.username}</td>
              <td className="px-4 py-3">
                <select
                  value={admin.role || 'user'}
                  onChange={e => handleRoleChange(admin.id, e.target.value as 'admin' | 'user')}
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                >
                  <option value="admin">管理员</option>
                  <option value="user">普通用户</option>
                </select>
              </td>
              <td className="px-4 py-3">
                {admin.role === 'user' ? (
                  <button
                    onClick={() => handleMaterialAccess(admin.id, !admin.material_access)}
                    className={`inline-flex items-center gap-1 text-xs rounded px-2 py-0.5 transition ${
                      admin.material_access
                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    {admin.material_access ? <ToggleRight className="h-3.5 w-3.5" /> : <ToggleLeft className="h-3.5 w-3.5" />}
                    {admin.material_access ? '已开启' : '未开启'}
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">管理员默认拥有</span>
                )}
              </td>
              <td className="px-4 py-3 text-slate-500">{admin.created_at}</td>
              <td className="px-4 py-3">
                <button onClick={() => handleDelete(admin.id, admin.username)} className="inline-flex items-center gap-1 text-red-600 hover:text-red-800">
                  <Trash2 className="h-3.5 w-3.5" /> 删除
                </button>
              </td>
            </tr>
          ))}
          {!loading && admins.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-10 text-center text-slate-500">暂无用户</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ==================== 邀请码管理 Tab ==================== */
interface InviteCode {
  id: number;
  code: string;
  used_by: string | null;
  used_at: string | null;
  created_at: string;
}

function InviteCodesTab() {
  const [codes, setCodes] = useState<InviteCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genCount, setGenCount] = useState(1);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const fetchCodes = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/auth/invite-codes`, { headers: authHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setCodes(data.codes ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '获取邀请码列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCodes(); }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/invite-codes`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ count: genCount }),
      });
      if (!res.ok) throw new Error('生成失败');
      fetchCodes();
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除该邀请码？')) return;
    try {
      await fetch(`${API_BASE}/api/auth/invite-codes/${id}`, { method: 'DELETE', headers: authHeaders() });
      fetchCodes();
    } catch {
      alert('删除失败');
    }
  };

  const handleCopy = (code: string, id: number) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="px-5 py-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">邀请码管理</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">生成邀请码供新用户注册，每个邀请码只能使用一次</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={20}
            value={genCount}
            onChange={e => setGenCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
            className="w-16 rounded border border-slate-200 px-2 py-1.5 text-xs text-center"
          />
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1677ff] px-3 text-xs text-white disabled:opacity-50"
          >
            <Ticket className="h-3.5 w-3.5" /> {generating ? '生成中...' : '生成邀请码'}
          </button>
        </div>
      </div>

      {error && <div className="mb-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600">{error}</div>}

      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-[#f2f4f7] text-slate-700">
          <tr>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">邀请码</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">状态</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">使用者</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">创建时间</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">操作</th>
          </tr>
        </thead>
        <tbody>
          {codes.map(c => (
            <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-sm">
                <span className="select-all">{c.code}</span>
                <button
                  onClick={() => handleCopy(c.code, c.id)}
                  className="ml-2 inline-flex items-center text-slate-400 hover:text-blue-600"
                  title="复制"
                >
                  {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </td>
              <td className="px-4 py-3">
                {c.used_by ? (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> 已使用
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-blue-600">
                    <Clock className="h-3.5 w-3.5" /> 未使用
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-slate-500">{c.used_by || '-'}</td>
              <td className="px-4 py-3 text-slate-500">{c.created_at}</td>
              <td className="px-4 py-3">
                <button
                  onClick={() => handleDelete(c.id)}
                  className="inline-flex items-center gap-1 text-red-600 hover:text-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5" /> 删除
                </button>
              </td>
            </tr>
          ))}
          {!loading && codes.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-10 text-center text-slate-500">暂无邀请码，点击上方按钮生成</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ==================== 公告管理 Tab ==================== */
interface NoticeItem {
  id: number;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'success' | 'error';
  active: boolean;
  created_at: string;
}

function NoticesTab() {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formType, setFormType] = useState<'info' | 'warning' | 'success' | 'error'>('info');
  const [formError, setFormError] = useState('');

  const fetchNotices = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/notices`, { headers: authHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setNotices(data.notices ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '获取公告列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchNotices(); }, []);

  const resetForm = () => {
    setShowForm(false);
    setEditId(null);
    setFormTitle('');
    setFormContent('');
    setFormType('info');
    setFormError('');
  };

  const handleEdit = (n: NoticeItem) => {
    setEditId(n.id);
    setFormTitle(n.title);
    setFormContent(n.content);
    setFormType(n.type);
    setShowForm(true);
    setFormError('');
  };

  const handleSubmit = async () => {
    if (!formTitle.trim() || !formContent.trim()) {
      setFormError('标题和内容不能为空');
      return;
    }
    setFormError('');
    try {
      const url = editId
        ? `${API_BASE}/api/notices/${editId}`
        : `${API_BASE}/api/notices`;
      const method = editId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ title: formTitle, content: formContent, type: formType }),
      });
      if (!res.ok) {
        const d = await res.json();
        setFormError(d.error || '操作失败');
        return;
      }
      resetForm();
      fetchNotices();
    } catch {
      setFormError('网络异常');
    }
  };

  const handleToggle = async (id: number, currentActive: boolean) => {
    try {
      await fetch(`${API_BASE}/api/notices/${id}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ active: !currentActive }),
      });
      fetchNotices();
    } catch {
      alert('操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除该公告？')) return;
    try {
      await fetch(`${API_BASE}/api/notices/${id}`, { method: 'DELETE', headers: authHeaders() });
      fetchNotices();
    } catch {
      alert('删除失败');
    }
  };

  const typeLabels: Record<string, string> = { info: '信息', warning: '警告', success: '成功', error: '错误' };
  const typeColors: Record<string, string> = {
    info: 'bg-blue-100 text-blue-700',
    warning: 'bg-amber-100 text-amber-700',
    success: 'bg-green-100 text-green-700',
    error: 'bg-red-100 text-red-700',
  };

  return (
    <div className="px-5 py-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-800">全站公告</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">启用的公告将显示在所有页面顶部</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1677ff] px-3 text-xs text-white"
        >
          <Plus className="h-3.5 w-3.5" /> 发布公告
        </button>
      </div>

      {showForm && (
        <div className="mb-4 rounded border border-blue-100 bg-blue-50 p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              className="md:col-span-2 rounded border border-slate-200 px-3 py-2 text-sm"
              placeholder="公告标题"
              value={formTitle}
              onChange={e => setFormTitle(e.target.value)}
            />
            <select
              className="rounded border border-slate-200 px-3 py-2 text-sm"
              value={formType}
              onChange={e => setFormType(e.target.value as any)}
            >
              <option value="info">信息（蓝色）</option>
              <option value="warning">警告（橙色）</option>
              <option value="success">成功（绿色）</option>
              <option value="error">错误（红色）</option>
            </select>
            <div className="flex gap-2">
              <button onClick={handleSubmit} className="rounded bg-[#1677ff] px-4 py-2 text-xs text-white">{editId ? '保存' : '发布'}</button>
              <button onClick={resetForm} className="rounded border border-slate-200 px-4 py-2 text-xs text-slate-600">取消</button>
            </div>
          </div>
          <textarea
            className="w-full rounded border border-slate-200 px-3 py-2 text-sm min-h-[80px]"
            placeholder="公告内容..."
            value={formContent}
            onChange={e => setFormContent(e.target.value)}
          />
          {formError && <div className="text-xs text-red-600">{formError}</div>}
        </div>
      )}

      {error && <div className="mb-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-600">{error}</div>}

      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-[#f2f4f7] text-slate-700">
          <tr>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">标题</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">类型</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">状态</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">创建时间</th>
            <th className="border-b border-slate-200 px-4 py-3 font-semibold">操作</th>
          </tr>
        </thead>
        <tbody>
          {notices.map(n => (
            <tr key={n.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3">
                <div className="font-medium text-slate-800 truncate max-w-[200px]">{n.title}</div>
                <div className="text-[11px] text-slate-400 truncate max-w-[300px]">{n.content}</div>
              </td>
              <td className="px-4 py-3">
                <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-medium ${typeColors[n.type]}`}>
                  {typeLabels[n.type]}
                </span>
              </td>
              <td className="px-4 py-3">
                <button
                  onClick={() => handleToggle(n.id, !!n.active)}
                  className="inline-flex items-center gap-1 text-xs"
                  title={n.active ? '点击禁用' : '点击启用'}
                >
                  {n.active ? (
                    <><ToggleRight className="h-5 w-5 text-green-500" /> <span className="text-green-600">启用</span></>
                  ) : (
                    <><ToggleLeft className="h-5 w-5 text-slate-400" /> <span className="text-slate-500">禁用</span></>
                  )}
                </button>
              </td>
              <td className="px-4 py-3 text-slate-500">{n.created_at}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <button onClick={() => handleEdit(n)} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800">
                    <Pencil className="h-3.5 w-3.5" /> 编辑
                  </button>
                  <button onClick={() => handleDelete(n.id)} className="inline-flex items-center gap-1 text-red-600 hover:text-red-800">
                    <Trash2 className="h-3.5 w-3.5" /> 删除
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {!loading && notices.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-10 text-center text-slate-500">暂无公告，点击上方按钮发布</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
