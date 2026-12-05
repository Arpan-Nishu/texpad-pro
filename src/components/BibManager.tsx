import React, { useState } from 'react';
import { Bookmark, Plus, Trash2, Copy, Check } from 'lucide-react';
import { BibEntry } from '../types';

interface BibManagerProps {
  bibContent: string;
  onUpdateBib: (newContent: string) => void;
}

export const BibManager: React.FC<BibManagerProps> = ({ bibContent, onUpdateBib }) => {
  const [citeKey, setCiteKey] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState(new Date().getFullYear().toString());

  const addEntry = () => {
    if (!citeKey || !title) return;
    const entry = `@article{${citeKey},\n  author = {${author}},\n  title = {${title}},\n  year = {${year}}\n}\n\n`;
    onUpdateBib(bibContent + entry);
    setCiteKey('');
    setTitle('');
    setAuthor('');
  };

  return (
    <div className="p-3 space-y-4">
      <div className="space-y-2">
        <input placeholder="Cite Key (e.g. smith2026)" value={citeKey} onChange={e => setCiteKey(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
        <input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
        <input placeholder="Author" value={author} onChange={e => setAuthor(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
        <input placeholder="Year" value={year} onChange={e => setYear(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
        <button onClick={addEntry} className="w-full py-1.5 bg-indigo-600 text-white rounded text-xs font-semibold flex items-center justify-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Add Entry
        </button>
      </div>
    </div>
  );
};
