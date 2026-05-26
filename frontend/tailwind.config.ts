import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  // 动态拼接的颜色 class 在这里登记，避免 JIT 漏掉
  safelist: [
    'bg-blue-500/20',  'text-blue-400',  'border-blue-500/30',
    'bg-amber-500/20', 'text-amber-400', 'border-amber-500/30',
    'bg-emerald-500/20','text-emerald-400','border-emerald-500/30',
    'bg-purple-500/20','text-purple-400','border-purple-500/30',
    'bg-cyan-500/20',  'text-cyan-600',  'border-cyan-500/30',
    'bg-pink-500/20',  'text-pink-400',  'text-pink-300',
    'bg-green-500/20', 'text-green-400',
    'bg-red-500/20',   'text-red-400',
    'bg-orange-500/20','text-orange-400',
    'bg-cyan-500/20',  'text-cyan-400',
    'bg-indigo-500/20','text-indigo-400',
    'bg-violet-500/20','text-violet-400',
    'bg-teal-500/20',  'text-teal-400',
    'bg-rose-500/20',  'text-rose-400',
    'bg-fuchsia-500/20','text-fuchsia-400',
    'bg-yellow-500/20','text-yellow-400',
    'bg-sky-500/20',   'text-sky-400',
    'bg-slate-500/20', 'text-slate-400',
    'bg-slate-500/15',
    'bg-red-600/20',
  ],
  theme: { extend: {} },
  plugins: [],
};
export default config;
