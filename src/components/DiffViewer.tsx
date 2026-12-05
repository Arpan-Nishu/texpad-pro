import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { getDiff } from '../utils/diff';
import { VersionSnapshot } from '../types';

interface DiffViewerProps {
  snapshot: VersionSnapshot;
  currentContent: string;
  onClose: () => void;
  onRestore: (snapshot: VersionSnapshot) => void;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({ snapshot, currentContent, onClose, onRestore }) => {
  const diffs = getDiff(snapshot.content, currentContent);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl h-[85vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col">
        <div className="h-14 border-b border-slate-800 px-5 flex items-center justify-between bg-slate-950/60 shrink-0">
          <h2 className="text-sm font-bold text-white">Compare: {snapshot.fileName} ({new Date(snapshot.timestamp).toLocaleString()})</h2>
          <div className="flex gap-2">
            <button onClick={() => onRestore(snapshot)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold">
              <RotateCcw className="w-3.5 h-3.5" />
              Restore
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4 font-mono text-xs bg-slate-950 text-slate-300">
          {diffs.map((part, index) => (
            <div key={index} className={part.added ? 'bg-emerald-950/50 text-emerald-300' : part.removed ? 'bg-rose-950/50 text-rose-300' : ''}>
              {part.added ? '+' : part.removed ? '-' : ' '} {part.value}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
