import React from 'react';
import { X } from 'lucide-react';

interface EquationPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (code: string) => void;
}

const SYMBOLS = [
  { label: '\\frac', code: '\\frac{a}{b}' },
  { label: 'x^2', code: '^{2}' },
  { label: 'x_i', code: '_{i}' },
  { label: '\\sqrt', code: '\\sqrt{}' },
  { label: '$$', code: '$ $' },
  { label: '\\begin', code: '\\begin{equation}\n  \n\\end{equation}' },
  { label: '\\sum', code: '\\sum_{i=1}^{n}' },
  { label: '\\int', code: '\\int_{a}^{b}' },
  { label: '\\alpha', code: '\\alpha' },
  { label: '\\beta', code: '\\beta' },
  { label: '\\pi', code: '\\pi' },
  { label: '\\textbf', code: '\\textbf{}' },
  { label: '\\item', code: '\\item ' },
  { label: '\\cite', code: '\\cite{}' },
  { label: '\\ref', code: '\\ref{}' },
  { label: '\\times', code: '\\times' },
  { label: '\\div', code: '\\div' },
  { label: '\\pm', code: '\\pm' },
  { label: '\\infty', code: '\\infty' },
  { label: '\\partial', code: '\\partial' },
  { label: 'align', code: '\\begin{align}\n  \n\\end{align}' },
  { label: 'gather', code: '\\begin{gather}\n  \n\\end{gather}' },
  { label: 'cases', code: '\\begin{cases}\n  &  \\\\\n  &  \n\\end{cases}' },
];

export const EquationPalette: React.FC<EquationPaletteProps> = ({ isOpen, onClose, onInsert }) => {
  if (!isOpen) return null;

  return (
    <div className="absolute right-4 top-2 z-30 w-64 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg overflow-hidden animate-in fade-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-slate-950/50">
        <span className="text-xs font-semibold text-slate-300">Equation Palette</span>
        <button onClick={onClose} className="text-slate-400 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2 p-3">
        {SYMBOLS.map((symbol) => (
          <button
            key={symbol.label}
            onClick={() => onInsert(symbol.code)}
            className="px-2 py-1.5 rounded bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white text-[11px] font-mono transition border border-slate-700/60 shadow-xs"
            title={symbol.code}
          >
            {symbol.label}
          </button>
        ))}
      </div>
    </div>
  );
};
