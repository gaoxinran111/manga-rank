'use client';

import { useEffect, useState } from 'react';
import { API_BASE } from '@/lib/api';
import { getToken, getUser } from '@/lib/auth';
import { AdminShell } from '@/components/AdminShell';
import {
  Plus, Edit2, Trash2, BookOpen, Search,
  ExternalLink, Tag, DollarSign, X,
} from 'lucide-react';

interface Book {
  id: number;
  title: string;
  author: string | null;
  description: string | null;
  cover_url: string | null;
  price: number;
  category: string;
  file_url: string | null;
  status: 'active' | 'inactive';
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export default function CopyrightPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editBook, setEditBook] = useState<Book | null>(null);
  const user = getUser();
  const isSuper = user?.role === 'super';

  const headers = () => ({
    'Authorization': `Bearer ${getToken()}`,
    'Content-Type': 'application/json',
  });

  async function fetchBooks() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (keyword) params.set('keyword', keyword);
      if (filterCategory) params.set('category', filterCategory);
      const res = await fetch(`${API_BASE}/api/copyright?${params}`, { headers: headers() });
      const data = await res.json();
      setBooks(data.books || []);
    } catch { }
    setLoading(false);
  }

  async function fetchCategories() {
    try {
      const res = await fetch(`${API_BASE}/api/copyright/categories/list`, { headers: headers() });
      const data = await res.json();
      setCategories(data.categories || []);
    } catch { }
  }

  useEffect(() => { fetchBooks(); fetchCategories(); }, []);

  async function handleDelete(id: number) {
    if (!confirm('确认删除此资源？')) return;
    await fetch(`${API_BASE}/api/copyright/${id}`, { method: 'DELETE', headers: headers() });
    fetchBooks();
  }

  async function handleToggleStatus(book: Book) {
    const newStatus = book.status === 'active' ? 'inactive' : 'active';
    await fetch(`${API_BASE}/api/copyright/${book.id}`, {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify({ status: newStatus }),
    });
    fetchBooks();
  }

  return (
    <AdminShell>
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">版权内容</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">管理可供用户购买权限的书本资源</p>
        </div>
        {isSuper && (
          <button
            onClick={() => { setEditBook(null); setShowForm(true); }}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition"
          >
            <Plus className="h-4 w-4" />
            添加资源
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            className="h-9 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] pl-9 pr-3 text-xs outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
            placeholder="搜索书名、作者..."
            value={keyword}
            onChange={e => setKeyword(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && fetchBooks()}
          />
        </div>
        <select
          className="h-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-primary)] outline-none"
          value={filterCategory}
          onChange={e => { setFilterCategory(e.target.value); setTimeout(fetchBooks, 0); }}
        >
          <option value="">全部分类</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <button onClick={fetchBooks} className="h-9 rounded-lg border border-[var(--border-color)] px-4 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-card-alt)] transition">
          筛选
        </button>
      </div>

      {/* Book Grid */}
      {loading ? (
        <div className="text-center py-20 text-[var(--text-muted)]">加载中...</div>
      ) : books.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-30" />
          <p className="text-sm text-[var(--text-muted)]">暂无版权内容</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {books.map(book => (
            <div
              key={book.id}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] overflow-hidden hover:shadow-lg transition group"
            >
              {/* Cover */}
              <div className="relative h-40 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-slate-800 dark:to-slate-700 flex items-center justify-center">
                {book.cover_url ? (
                  <img src={book.cover_url} alt={book.title} className="h-full w-full object-cover" />
                ) : (
                  <BookOpen className="h-12 w-12 text-[var(--text-muted)] opacity-30" />
                )}
                {book.status === 'inactive' && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <span className="text-xs text-white bg-red-500 px-2 py-1 rounded">已下架</span>
                  </div>
                )}
                {book.price > 0 && (
                  <span className="absolute top-2 right-2 flex items-center gap-0.5 bg-amber-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                    <DollarSign className="h-3 w-3" />
                    {book.price}
                  </span>
                )}
                {book.price === 0 && (
                  <span className="absolute top-2 right-2 bg-green-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                    免费
                  </span>
                )}
              </div>

              {/* Info */}
              <div className="p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">{book.title}</h3>
                {book.author && (
                  <p className="text-xs text-[var(--text-muted)]">作者：{book.author}</p>
                )}
                {book.description && (
                  <p className="text-xs text-[var(--text-muted)] line-clamp-2">{book.description}</p>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                    <Tag className="h-3 w-3" />
                    {book.category}
                  </span>
                </div>
              </div>

              {/* Actions */}
              {isSuper && (
                <div className="border-t border-[var(--border-color)] px-4 py-2 flex items-center gap-2">
                  <button
                    onClick={() => { setEditBook(book); setShowForm(true); }}
                    className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 transition"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    编辑
                  </button>
                  <button
                    onClick={() => handleToggleStatus(book)}
                    className={`text-xs transition ${book.status === 'active' ? 'text-amber-600 hover:text-amber-800' : 'text-green-600 hover:text-green-800'}`}
                  >
                    {book.status === 'active' ? '下架' : '上架'}
                  </button>
                  {book.file_url && (
                    <a href={book.file_url} target="_blank" rel="noopener" className="flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)] transition ml-auto">
                      <ExternalLink className="h-3.5 w-3.5" />
                      链接
                    </a>
                  )}
                  <button
                    onClick={() => handleDelete(book.id)}
                    className="text-xs text-red-500 hover:text-red-700 transition ml-auto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <BookFormModal
          book={editBook}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); fetchBooks(); fetchCategories(); }}
        />
      )}
    </div>
    </AdminShell>
  );
}

/* ======= 新增/编辑表单弹窗 ======= */
function BookFormModal({ book, onClose, onSaved }: { book: Book | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    title: book?.title ?? '',
    author: book?.author ?? '',
    description: book?.description ?? '',
    cover_url: book?.cover_url ?? '',
    price: book?.price?.toString() ?? '0',
    category: book?.category ?? '通用',
    file_url: book?.file_url ?? '',
    status: book?.status ?? 'active',
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return alert('标题不能为空');
    setSaving(true);

    const token = getToken();
    const body = { ...form, price: parseFloat(form.price) || 0 };
    const url = book
      ? `${API_BASE}/api/copyright/${book.id}`
      : `${API_BASE}/api/copyright`;
    const method = book ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        onSaved();
      } else {
        const data = await res.json();
        alert(data.error || '操作失败');
      }
    } catch { alert('网络错误'); }
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[var(--text-primary)]">{book ? '编辑资源' : '添加资源'}</h2>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="标题 *" value={form.title} onChange={v => setForm({ ...form, title: v })} placeholder="书名/资源标题" />
          <Field label="作者" value={form.author} onChange={v => setForm({ ...form, author: v })} placeholder="作者名" />
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">简介描述</label>
            <textarea
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)] resize-none h-20"
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              placeholder="简要描述资源内容..."
            />
          </div>
          <Field label="封面图URL" value={form.cover_url} onChange={v => setForm({ ...form, cover_url: v })} placeholder="https://..." />
          <div className="grid grid-cols-2 gap-3">
            <Field label="价格" value={form.price} onChange={v => setForm({ ...form, price: v })} placeholder="0 表示免费" type="number" />
            <Field label="分类" value={form.category} onChange={v => setForm({ ...form, category: v })} placeholder="如：漫画、小说" />
          </div>
          <Field label="资源链接" value={form.file_url} onChange={v => setForm({ ...form, file_url: v })} placeholder="下载链接/查看链接" />
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">状态</label>
            <select
              className="w-full h-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] px-3 text-xs outline-none"
              value={form.status}
              onChange={e => setForm({ ...form, status: e.target.value as any })}
            >
              <option value="active">上架</option>
              <option value="inactive">下架</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-card-alt)]">
              取消
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs rounded-lg bg-[var(--accent)] text-white font-medium hover:opacity-90 disabled:opacity-50">
              {saving ? '保存中...' : (book ? '保存修改' : '确认添加')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div>
      <label className="block text-xs text-[var(--text-muted)] mb-1">{label}</label>
      <input
        type={type}
        className="w-full h-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] px-3 text-xs outline-none focus:border-[var(--accent)]"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
