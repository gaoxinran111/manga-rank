'use client';
import { useState } from 'react';
import { CATEGORIES, POPULAR_TAGS, type Category } from '@/lib/mock';

export function FilterBar() {
  const [activeCategory, setActiveCategory] = useState<Category>('all');
  const [activeTags, setActiveTags] = useState<string[]>([]);

  const toggleTag = (tag: string) =>
    setActiveTags(prev => (prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]));

  return (
    <div className="max-w-7xl mx-auto px-6 py-4 space-y-3">
      <div className="flex items-center gap-2">
        {CATEGORIES.map(cat => {
          const active = activeCategory === cat.key;
          return (
            <button
              key={cat.key}
              onClick={() => setActiveCategory(cat.key)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${
                active ? cat.chip : 'text-gray-400 hover:text-gray-200 border-transparent'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-gray-500 mr-1">标签:</span>
        {POPULAR_TAGS.map(tag => (
          <button
            key={tag}
            onClick={() => toggleTag(tag)}
            className={`px-3 py-1 rounded-md text-xs transition-all border ${
              activeTags.includes(tag)
                ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                : 'bg-white/5 text-gray-400 border-white/5 hover:border-white/20'
            }`}
          >
            #{tag}
          </button>
        ))}
      </div>
    </div>
  );
}
