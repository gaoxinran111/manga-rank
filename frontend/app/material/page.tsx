'use client';

import { useEffect, useState } from 'react';
import { API_BASE } from '@/lib/api';
import { getToken, getUser } from '@/lib/auth';
import { AdminShell } from '@/components/AdminShell';
import { Plus, Trash2, Image, X, Lock } from 'lucide-react';

interface MaterialItem {
  id: number;
  content: string | null;
  image_url: string | null;
  created_by: string | null;
  created_at: string;
}

export default function MaterialPage() {
  const [items, setItems] = useState<MaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const user = getUser();

  const headers = () => ({
    'Authorization': `Bearer ${getToken()}`,
    'Content-Type': 'application/json',
  });

  // 检查访问权限
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/material/check-access`, {
          headers: { 'Authorization': `Bearer ${getToken()}` },
        });
        const data = await res.json();
        setHasAccess(data.hasAccess);
        setCanEdit(data.canEdit);
        if (data.hasAccess) fetchItems();
        else setLoading(false);
      } catch {
        setLoading(false);
      }
    })();
  }, []);

  async function fetchItems() {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/material`, {
        headers: { 'Authorization': `Bearer ${getToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch { }
    setLoading(false);
  }

  async function handleDelete(id: number) {
    if (!confirm('确认删除此素材？')) return;
    await fetch(`${API_BASE}/api/material/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${getToken()}` },
    });
    fetchItems();
  }

  // 无权限提示
  if (!loading && !hasAccess) {
    return (
      <AdminShell>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          <Lock className="h-16 w-16 text-[var(--text-muted)] opacity-30 mb-4" />
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">无访问权限</h2>
          <p className="text-sm text-[var(--text-muted)] mt-2">
            素材/文案仅对管理员及指定用户开放，请联系管理员开通权限。
          </p>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">素材/文案</h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">管理员发布的图片与文案内容</p>
          </div>
          {canEdit && (
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition"
            >
              <Plus className="h-4 w-4" /> 发布素材
            </button>
          )}
        </div>

        {/* Content: Flow Layout */}
        {loading ? (
          <div className="text-center py-20 text-[var(--text-muted)]">加载中...</div>
        ) : items.length === 0 ? (
          <div className="text-center py-20">
            <Image className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-30" />
            <p className="text-sm text-[var(--text-muted)]">暂无素材内容</p>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 [column-fill:_balance]">
            {items.map(item => (
              <div
                key={item.id}
                className="mb-4 break-inside-avoid rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] overflow-hidden shadow-sm hover:shadow-md transition group"
              >
                {/* Image */}
                {item.image_url && (
                  <div className="relative">
                    <img
                      src={item.image_url}
                      alt=""
                      className="w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                )}
                {/* Text Content */}
                {item.content && (
                  <div className="px-4 py-3">
                    <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                      {item.content}
                    </p>
                  </div>
                )}
                {/* Footer */}
                <div className="px-4 py-2 border-t border-[var(--border-color)] flex items-center justify-between">
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {item.created_by} · {item.created_at?.slice(0, 10)}
                  </span>
                  {canEdit && (
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add Form Modal */}
        {showForm && (
          <MaterialFormModal
            onClose={() => setShowForm(false)}
            onSaved={() => { setShowForm(false); fetchItems(); }}
          />
        )}
      </div>
    </AdminShell>
  );
}

/* ======= 发布素材弹窗 ======= */
function MaterialFormModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && !imageUrl.trim()) {
      return alert('图片链接和文案至少填写一项');
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/material`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: content.trim() || null,
          image_url: imageUrl.trim() || null,
        }),
      });
      if (res.ok) {
        onSaved();
      } else {
        const data = await res.json();
        alert(data.error || '发布失败');
      }
    } catch {
      alert('网络错误');
    }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[var(--text-primary)]">发布素材</h2>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">图片链接</label>
            <input
              type="text"
              className="w-full h-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] px-3 text-xs outline-none focus:border-[var(--accent)]"
              value={imageUrl}
              onChange={e => setImageUrl(e.target.value)}
              placeholder="粘贴图片URL（如 https://...）"
            />
            {imageUrl && (
              <img src={imageUrl} alt="preview" className="mt-2 max-h-40 rounded border border-[var(--border-color)] object-contain" />
            )}
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">文案内容</label>
            <textarea
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)] resize-none h-28"
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="输入文案内容..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-card-alt)]">
              取消
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs rounded-lg bg-[var(--accent)] text-white font-medium hover:opacity-90 disabled:opacity-50">
              {saving ? '发布中...' : '确认发布'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
