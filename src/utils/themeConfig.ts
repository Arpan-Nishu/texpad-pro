import { EditorTheme } from '../types';

export const themeConfig: Record<EditorTheme, { bg: string; text: string; gutterBg: string; border: string }> = {
  dark: { bg: 'bg-slate-950', text: 'text-slate-100', gutterBg: 'bg-slate-900', border: 'border-slate-800' },
  light: { bg: 'bg-slate-50', text: 'text-slate-900', gutterBg: 'bg-slate-200/70', border: 'border-slate-300' },
  dracula: { bg: 'bg-[#282a36]', text: 'text-[#f8f8f2]', gutterBg: 'bg-[#21222c]', border: 'border-[#44475a]' },
  nord: { bg: 'bg-[#2e3440]', text: 'text-[#eceff4]', gutterBg: 'bg-[#242933]', border: 'border-[#434c5e]' },
  monokai: { bg: 'bg-[#272822]', text: 'text-[#f8f8f2]', gutterBg: 'bg-[#1e1f1c]', border: 'border-[#3e3d32]' },
  'solarized-dark': { bg: 'bg-[#002b36]', text: 'text-[#839496]', gutterBg: 'bg-[#073642]', border: 'border-[#586e75]' },
  'academic-paper': { bg: 'bg-white', text: 'text-slate-900', gutterBg: 'bg-slate-100', border: 'border-slate-200' },
};
