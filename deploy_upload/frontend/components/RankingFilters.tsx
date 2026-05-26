'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, Download, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { CATEGORIES } from '@/lib/mock';
import type { RankingDateItem, RankingFilters as RankingFilterState, TagItem } from '@/lib/api';

interface RankingFiltersProps {
  filters: RankingFilterState;
  loading?: boolean;
  dates?: RankingDateItem[];
  /** 全量可选标签（按使用频次降序） */
  availableTags?: TagItem[];
  onChange: (patch: Partial<RankingFilterState>) => void;
  onSearch: () => void;
  onReset: () => void;
  onExport: () => void;
  onRefresh?: () => void;
}

export function RankingFilters({
  filters, loading = false, dates = [], availableTags = [], onChange, onSearch, onReset, onExport, onRefresh,
}: RankingFiltersProps) {
  // 当前已选标签列表（逗号分隔 -> Set）
  const selectedTagSet = new Set(
    filters.tag ? filters.tag.split(',').map(s => s.trim()).filter(Boolean) : []
  );

  // 分类下拉弹出控制
  const [catOpen, setCatOpen] = useState(false);
  const catRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (catRef.current && !catRef.current.contains(e.target as Node)) setCatOpen(false);
    }
    if (catOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [catOpen]);

  // 标签下拉弹出控制
  const [tagOpen, setTagOpen] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const tagRef = useRef<HTMLDivElement>(null);
  const tagSearchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (tagRef.current && !tagRef.current.contains(e.target as Node)) setTagOpen(false);
    }
    if (tagOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [tagOpen]);
  // 打开标签下拉时自动聚焦搜索框
  useEffect(() => {
    if (tagOpen && tagSearchRef.current) tagSearchRef.current.focus();
  }, [tagOpen]);

  const currentCat = CATEGORIES.find(c => c.key === filters.category) ?? CATEGORIES[0];

  const toggleTag = (name: string) => {
    const next = new Set(selectedTagSet);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    const tagStr = Array.from(next).join(',');
    onChange({ tag: tagStr, offset: 0 });
  };
  return (
    <section className="border-b border-[var(--border-color)] bg-[var(--bg-card)] px-5 py-4">
      {/* Row 1 */}
      <div className="grid grid-cols-[1fr_1fr_1fr_1fr] gap-x-5 gap-y-3">
        <Field label="关键词">
          <input
            className="control"
            placeholder="作品名称/关键词"
            value={filters.title}
            onChange={e => onChange({ title: e.target.value })}
            onKeyDown={e => { if (e.key === 'Enter') onSearch(); }}
          />
        </Field>
        <Field label="来源平台">
          <input
            className="control"
            placeholder="如 hongguo"
            value={filters.author}
            onChange={e => onChange({ author: e.target.value })}
            onKeyDown={e => { if (e.key === 'Enter') onSearch(); }}
          />
        </Field>
        <Field label="榜单日期">
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <select
              className="control pl-7"
              value={filters.date}
              onChange={e => onChange({ date: e.target.value, offset: 0 })}
            >
              <option value="">最新一日</option>
              {dates.map(d => (
                <option key={d.date} value={d.date}>{d.date}（{d.work_count} 部）</option>
              ))}
            </select>
          </div>
        </Field>
        <Field label="排序方式">
          <select
            className="control"
            value={filters.sort}
            onChange={e => onChange({ sort: e.target.value as RankingFilterState['sort'] })}
          >
            <option value="score">综合分排序</option>
            <option value="play_delta">播放日增降序</option>
            <option value="consecutive_days">连续在榜降序</option>
          </select>
        </Field>
      </div>

      {/* Row 2: 周期 + 分类 + 标签 */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-medium text-[var(--text-secondary)]">周期</span>
        {PERIODS.map(p => (
          <button
            key={p.key}
            onClick={() => onChange({ period: p.key, offset: 0 })}
            className={`rounded-md border px-3 py-1.5 text-xs transition ${
              (filters.period ?? 'day') === p.key
                ? 'border-[var(--accent)] bg-[var(--accent)] text-white font-medium'
                : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
            }`}
            title={p.hint}
          >
            {p.label}
          </button>
        ))}
        <span className="mx-3 h-4 w-px bg-[var(--border-color)]" aria-hidden />
        <span className="mr-1 text-xs font-medium text-[var(--text-secondary)]">分类</span>
        {/* 分类下拉弹出 */}
        <div ref={catRef} className="relative">
          <button
            onClick={() => setCatOpen(o => !o)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs transition ${
              filters.category !== 'all'
                ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] font-medium'
                : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${
              currentCat.key === 'all' ? 'bg-blue-400' :
              currentCat.key === 'ai'  ? 'bg-fuchsia-400' :
              currentCat.key === '2d'  ? 'bg-emerald-400' : 'bg-cyan-400'
            }`} />
            {currentCat.label}
            <ChevronDown className={`h-3 w-3 transition-transform duration-150 ${catOpen ? 'rotate-180' : ''}`} />
          </button>
          {catOpen && (
            <div className="absolute left-0 top-full z-30 mt-1 min-w-[120px] rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] py-1 shadow-xl">
              {CATEGORIES.map(cat => (
                <button
                  key={cat.key}
                  onClick={() => { onChange({ category: cat.key, offset: 0 }); setCatOpen(false); }}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-xs transition hover:bg-[var(--bg-card-alt)] ${
                    filters.category === cat.key ? 'text-[var(--accent)] font-medium' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${
                    cat.key === 'all' ? 'bg-blue-400' :
                    cat.key === 'ai'  ? 'bg-fuchsia-400' :
                    cat.key === '2d'  ? 'bg-emerald-400' : 'bg-cyan-400'
                  }`} />
                  {cat.label}
                  {filters.category === cat.key && <span className="ml-auto text-[var(--accent)]">&#10003;</span>}
                </button>
              ))}
            </div>
          )}
        </div>
        {/* 标签下拉弹出 - 与分类同一行 */}
        {availableTags.length > 0 && (
          <>
            <span className="mx-3 h-4 w-px bg-[var(--border-color)]" aria-hidden />
            <span className="mr-1 text-xs font-medium text-[var(--text-secondary)]">标签</span>
            <div ref={tagRef} className="relative">
              <button
                onClick={() => setTagOpen(o => !o)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs transition ${
                  selectedTagSet.size > 0
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] font-medium'
                    : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                }`}
              >
                {selectedTagSet.size > 0 ? <>&#x1F3F7; 已选 {selectedTagSet.size} 个</> : <>选择标签</>}
                <ChevronDown className={`h-3 w-3 transition-transform duration-150 ${tagOpen ? 'rotate-180' : ''}`} />
              </button>
              {tagOpen && (
                <div className="absolute left-0 top-full z-30 mt-1 w-80 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] shadow-xl">
                  <div className="flex items-center justify-between border-b border-[var(--border-color)] px-3 py-2">
                    <span className="text-xs font-medium text-[var(--text-primary)]">选择标签</span>
                    {selectedTagSet.size > 0 && (
                      <button
                        onClick={() => onChange({ tag: '', offset: 0 })}
                        className="text-[11px] text-[var(--text-muted)] hover:text-red-500 transition"
                      >
                        清除全部
                      </button>
                    )}
                  </div>
                  {/* 标签搜索框 */}
                  <div className="px-3 pt-2 pb-1">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        ref={tagSearchRef}
                        className="w-full rounded border border-[var(--border-color)] bg-[var(--bg-card-alt)] py-1.5 pl-7 pr-2 text-[11px] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent)] transition"
                        placeholder="搜索标签..."
                        value={tagSearch}
                        onChange={e => setTagSearch(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 p-3 max-h-52 overflow-y-auto">
                    {(tagSearch
                      ? availableTags.filter(t => t.name.includes(tagSearch.trim()))
                      : availableTags
                    ).map(tag => {
                      const active = selectedTagSet.has(tag.name);
                      return (
                        <button
                          key={tag.id}
                          onClick={() => toggleTag(tag.name)}
                          title={`${tag.work_count} 部作品`}
                          className={`rounded border px-2 py-1 text-[11px] transition ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent)]/20 text-[var(--accent)] font-medium'
                              : 'border-[var(--border-color)] bg-[var(--bg-card-alt)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                          }`}
                        >
                          {tag.name}{active && <span className="ml-1 opacity-60">×</span>}
                        </button>
                      );
                    })}
                    {tagSearch && availableTags.filter(t => t.name.includes(tagSearch.trim())).length === 0 && (
                      <span className="text-[11px] text-[var(--text-muted)] py-2">未找到匹配的标签</span>
                    )}
                  </div>
                </div>
              )}
            </div>
            {/* 已选标签芝片预览 */}
            {Array.from(selectedTagSet).map(name => (
              <span
                key={name}
                className="inline-flex items-center gap-1 rounded border border-[var(--accent)] bg-[var(--accent)]/10 px-2 py-0.5 text-[11px] text-[var(--accent)]"
              >
                {name}
                <button onClick={() => toggleTag(name)} className="opacity-60 hover:opacity-100">×</button>
              </span>
            ))}
          </>
        )}
      </div>

      {/* Action buttons */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={onSearch}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 text-xs font-medium text-white shadow-sm disabled:opacity-50 hover:opacity-90 transition"
        >
          <Search className="h-3.5 w-3.5" /> 搜索
        </button>
        <button
          onClick={onReset}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-secondary)] disabled:opacity-50 hover:bg-[var(--bg-card-alt)] transition"
        >
          <RotateCcw className="h-3.5 w-3.5" /> 重置
        </button>
        <button
          onClick={onExport}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] px-3 text-xs text-[var(--text-secondary)] disabled:opacity-50 hover:bg-[var(--bg-card-alt)] transition"
        >
          <Download className="h-3.5 w-3.5" /> 导出
        </button>
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 text-xs font-medium text-white shadow-sm disabled:opacity-50 hover:opacity-90 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 立即获取更新
          </button>
        )}
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid grid-cols-[60px_minmax(0,1fr)] items-center gap-2 text-xs">
      <span className="text-right text-[var(--text-secondary)]">{label}</span>
      {children}
    </label>
  );
}

const PERIODS: { key: 'day' | 'week' | 'month'; label: string; hint: string }[] = [
  { key: 'day', label: '日榜', hint: '当日/指定日期的榜单' },
  { key: 'week', label: '周榜', hint: '近 7 日综合分均值聚合榜单' },
  { key: 'month', label: '月榜', hint: '近 30 日综合分均值聚合榜单' },
];
