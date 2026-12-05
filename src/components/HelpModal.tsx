import React from 'react';
import { X, Keyboard, Zap, FileText, Sparkles, Printer, Download, Search } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'Ctrl + Enter', desc: 'Compile LaTeX Document' },
    { key: 'Ctrl + S', desc: 'Create Version Snapshot' },
    { key: 'Ctrl + F', desc: 'Find / Replace' },
    { key: 'Ctrl + B', desc: 'Toggle Sidebar' },
    { key: 'Ctrl + Z', desc: 'Undo' },
    { key: 'Ctrl + Shift + Z', desc: 'Redo' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        <div className="h-14 border-b border-slate-800 px-5 flex items-center justify-between bg-slate-950/60">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-indigo-400" />
            Keyboard Shortcuts
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-4 text-slate-300 text-xs">
          <div className="grid grid-cols-2 gap-3">
            {shortcuts.map((s) => (
              <div key={s.key} className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between items-center">
                <span className="font-mono text-indigo-300 bg-indigo-950/50 px-2 py-0.5 rounded text-[10px]">{s.key}</span>
                <span>{s.desc}</span>
              </div>
            ))}
          </div>
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-slate-100 font-semibold"><Zap className="w-4 h-4 text-amber-400" /> Pro Tips</div>
            <ul className="list-disc list-inside space-y-1.5 text-slate-400">
              <li>Use the <strong>AI Assistant Drawer</strong> (Ctrl+A) to fix LaTeX syntax errors instantly.</li>
              <li>Right-click in the editor to <strong>Explain</strong> or <strong>Fix</strong> specific selections.</li>
              <li>Use the <strong>Math Toolbar</strong> above the editor for quick symbol insertion on mobile.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
