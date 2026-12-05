import React from 'react';
import { Palette, Check, Monitor, Moon, Sun, Sparkles } from 'lucide-react';
import { EditorTheme } from '../types';

interface SyntaxThemeCustomizerProps {
  currentTheme: EditorTheme;
  onThemeChange: (theme: EditorTheme) => void;
}

const THEMES: { id: EditorTheme; name: string; type: 'dark' | 'light'; colors: string[] }[] = [
  { id: 'dark', name: 'Dark Slate', type: 'dark', colors: ['#0f172a', '#6366f1', '#50fa7b'] },
  { id: 'dracula', name: 'Dracula', type: 'dark', colors: ['#282a36', '#ff79c6', '#50fa7b'] },
  { id: 'nord', name: 'Nord Arctic', type: 'dark', colors: ['#2e3440', '#81a1c1', '#88c0d0'] },
  { id: 'monokai', name: 'Monokai Pro', type: 'dark', colors: ['#272822', '#f92672', '#a6e22e'] },
  { id: 'solarized-dark', name: 'Solarized Dark', type: 'dark', colors: ['#002b36', '#859900', '#268bd2'] },
  { id: 'light', name: 'Soft Light', type: 'light', colors: ['#f8fafc', '#4f46e5', '#0891b2'] },
  { id: 'academic-paper', name: 'Academic Paper', type: 'light', colors: ['#ffffff', '#1e293b', '#2563eb'] },
];

export const SyntaxThemeCustomizer: React.FC<SyntaxThemeCustomizerProps> = ({
  currentTheme,
  onThemeChange,
}) => {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-indigo-400" />
          <h3 className="text-[11px] font-bold text-slate-100 uppercase tracking-widest">
            Editor Interface & Syntax
          </h3>
        </div>
        <span className="text-[10px] text-slate-500 font-medium">
          {THEMES.length} Profiles Available
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {THEMES.map((theme) => {
          const isActive = currentTheme === theme.id;
          return (
            <button
              key={theme.id}
              onClick={() => onThemeChange(theme.id)}
              className={`group flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 ${
                isActive
                  ? 'bg-indigo-600/10 border-indigo-500 shadow-sm'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700 hover:bg-slate-850'
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Theme Preview Swatches */}
                <div className="flex -space-x-1.5 shrink-0">
                  {theme.colors.map((color, i) => (
                    <div
                      key={i}
                      className="w-5 h-5 rounded-full border-2 border-slate-900 shadow-sm"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                <div className="text-left">
                  <div className={`text-xs font-bold ${isActive ? 'text-indigo-300' : 'text-slate-200'}`}>
                    {theme.name}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    {theme.type === 'dark' ? (
                      <Moon className="w-2.5 h-2.5 text-slate-500" />
                    ) : (
                      <Sun className="w-2.5 h-2.5 text-amber-500" />
                    )}
                    <span className="text-[9px] uppercase font-bold tracking-tighter text-slate-500">
                      {theme.type} focus
                    </span>
                  </div>
                </div>
              </div>

              {isActive ? (
                <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                  <Check className="w-3.5 h-3.5 text-white stroke-[3px]" />
                </div>
              ) : (
                <div className="w-5 h-5 rounded-full border border-slate-700 group-hover:border-slate-500 transition-colors" />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-2 p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/10 flex items-start gap-3">
        <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <p className="text-[10px] text-slate-400 leading-relaxed">
          Switching themes updates both the <span className="text-slate-200 font-bold uppercase">interface colors</span> and the 
          <span className="text-slate-200 font-bold uppercase ml-1">real-time syntax highlighting</span> engine to match professional LaTeX workflows.
        </p>
      </div>
    </div>
  );
};
