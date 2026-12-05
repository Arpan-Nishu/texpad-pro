import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { Search, X, Sigma } from 'lucide-react';

interface MathSnippet {
  id: string;
  name: string;
  category: 'structures' | 'calculus' | 'matrices' | 'environments' | 'symbols';
  code: string;
  displayMath: string;
}

const MATH_SNIPPETS: MathSnippet[] = [
  // Structures
  { id: 'frac', name: 'Fraction', category: 'structures', code: '\\frac{a}{b}', displayMath: '\\frac{a}{b}' },
  { id: 'sqrt', name: 'Square Root', category: 'structures', code: '\\sqrt{x}', displayMath: '\\sqrt{x}' },
  { id: 'nroot', name: 'N-th Root', category: 'structures', code: '\\sqrt[n]{x}', displayMath: '\\sqrt[n]{x}' },
  { id: 'sup', name: 'Superscript', category: 'structures', code: 'x^{2}', displayMath: 'x^{2}' },
  { id: 'sub', name: 'Subscript', category: 'structures', code: 'x_{i}', displayMath: 'x_{i}' },
  { id: 'supsub', name: 'Sub & Sup', category: 'structures', code: 'x_{i}^{2}', displayMath: 'x_{i}^{2}' },

  // Calculus
  { id: 'int', name: 'Definite Integral', category: 'calculus', code: '\\int_{a}^{b} f(x)\\,dx', displayMath: '\\int_{a}^{b} f(x)\\,dx' },
  { id: 'iint', name: 'Double Integral', category: 'calculus', code: '\\iint_{D} f(x, y)\\,dx\\,dy', displayMath: '\\iint_{D}' },
  { id: 'oint', name: 'Contour Integral', category: 'calculus', code: '\\oint_{C} f(z)\\,dz', displayMath: '\\oint_{C}' },
  { id: 'deriv', name: 'Derivative', category: 'calculus', code: '\\frac{df}{dx}', displayMath: '\\frac{df}{dx}' },
  { id: 'pderiv', name: 'Partial Derivative', category: 'calculus', code: '\\frac{\\partial f}{\\partial x}', displayMath: '\\frac{\\partial f}{\\partial x}' },
  { id: 'lim', name: 'Limit', category: 'calculus', code: '\\lim_{x \\to \\infty} f(x)', displayMath: '\\lim_{x \\to \\infty}' },

  // Summations & Products
  { id: 'sum', name: 'Summation', category: 'structures', code: '\\sum_{i=1}^{n} a_i', displayMath: '\\sum_{i=1}^{n}' },
  { id: 'prod', name: 'Product', category: 'structures', code: '\\prod_{i=1}^{n} a_i', displayMath: '\\prod_{i=1}^{n}' },

  // Matrices
  {
    id: 'pmatrix',
    name: 'Parentheses Matrix',
    category: 'matrices',
    code: '\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}',
    displayMath: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
  },
  {
    id: 'bmatrix',
    name: 'Bracket Matrix',
    category: 'matrices',
    code: '\\begin{bmatrix}\n  1 & 0 \\\\\n  0 & 1\n\\end{bmatrix}',
    displayMath: '\\begin{bmatrix} 1 & 0 \\\\ 0 & 1 \\end{bmatrix}',
  },
  {
    id: 'vmatrix',
    name: 'Determinant Matrix',
    category: 'matrices',
    code: '\\begin{vmatrix}\n  a & b \\\\\n  c & d\n\\end{vmatrix}',
    displayMath: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}',
  },

  // Environments
  {
    id: 'align',
    name: 'Align Equation',
    category: 'environments',
    code: '\\begin{align*}\n  f(x) &= 2x + 1 \\\\\n  g(x) &= x^2\n\\end{align*}',
    displayMath: 'f(x) = 2x',
  },
  {
    id: 'cases',
    name: 'Piecewise Cases',
    category: 'environments',
    code: '\\begin{cases}\n  x & \\text{if } x \\ge 0 \\\\\n  -x & \\text{otherwise}\n\\end{cases}',
    displayMath: '\\begin{cases} x & x \\ge 0 \\\\ -x & \\text{else} \\end{cases}',
  },

  // Symbols & Greek
  { id: 'alpha', name: 'Alpha', category: 'symbols', code: '\\alpha', displayMath: '\\alpha' },
  { id: 'beta', name: 'Beta', category: 'symbols', code: '\\beta', displayMath: '\\beta' },
  { id: 'gamma', name: 'Gamma', category: 'symbols', code: '\\gamma', displayMath: '\\gamma' },
  { id: 'theta', name: 'Theta', category: 'symbols', code: '\\theta', displayMath: '\\theta' },
  { id: 'lambda', name: 'Lambda', category: 'symbols', code: '\\lambda', displayMath: '\\lambda' },
  { id: 'pi', name: 'Pi', category: 'symbols', code: '\\pi', displayMath: '\\pi' },
  { id: 'sigma', name: 'Sigma', category: 'symbols', code: '\\sigma', displayMath: '\\sigma' },
  { id: 'omega', name: 'Omega', category: 'symbols', code: '\\omega', displayMath: '\\omega' },
  { id: 'infty', name: 'Infinity', category: 'symbols', code: '\\infty', displayMath: '\\infty' },
  { id: 'le', name: 'Less or Equal', category: 'symbols', code: '\\le', displayMath: '\\le' },
  { id: 'ge', name: 'Greater or Equal', category: 'symbols', code: '\\ge', displayMath: '\\ge' },
  { id: 'ne', name: 'Not Equal', category: 'symbols', code: '\\ne', displayMath: '\\ne' },
  { id: 'approx', name: 'Approximately', category: 'symbols', code: '\\approx', displayMath: '\\approx' },
  { id: 'in', name: 'Element of', category: 'symbols', code: '\\in', displayMath: '\\in' },
];

interface MathQuickInsertProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (code: string) => void;
}

export const MathQuickInsert: React.FC<MathQuickInsertProps> = ({
  isOpen,
  onClose,
  onInsert,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredSnippets = useMemo(() => {
    return MATH_SNIPPETS.filter((item) => {
      const matchCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.code.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [selectedCategory, searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="absolute top-12 left-4 z-40 w-96 max-h-[460px] rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800 bg-slate-950/60">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Sigma className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-100">Math Quick Insert</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Search & Categories */}
      <div className="p-2.5 border-b border-slate-800 space-y-2 bg-slate-900">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search math symbols (e.g. integral, matrix, alpha)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 transition"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[10px]">
          {[
            { id: 'all', label: 'All' },
            { id: 'structures', label: 'Structures' },
            { id: 'calculus', label: 'Calculus' },
            { id: 'matrices', label: 'Matrices' },
            { id: 'environments', label: 'Envs' },
            { id: 'symbols', label: 'Symbols' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-2 py-0.5 rounded-md font-medium transition shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Math Symbols */}
      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 gap-2 max-h-72">
        {filteredSnippets.map((snippet) => {
          let renderedHtml = '';
          try {
            renderedHtml = katex.renderToString(snippet.displayMath, {
              throwOnError: false,
              displayMode: false,
            });
          } catch (e) {
            renderedHtml = snippet.name;
          }

          return (
            <button
              key={snippet.id}
              onClick={() => {
                onInsert(snippet.code);
                onClose();
              }}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-950/70 hover:bg-indigo-600/15 border border-slate-800 hover:border-indigo-500/40 text-slate-200 transition group active:scale-95"
              title={`Insert: ${snippet.code}`}
            >
              <div
                className="min-h-[26px] flex items-center justify-center text-sm font-serif text-indigo-300 group-hover:text-indigo-200 transition"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
              <span className="text-[10px] text-slate-400 mt-1 font-medium group-hover:text-slate-200 truncate w-full text-center">
                {snippet.name}
              </span>
            </button>
          );
        })}

        {filteredSnippets.length === 0 && (
          <div className="col-span-2 py-6 text-center text-xs text-slate-500">
            No symbols matching "{searchQuery}"
          </div>
        )}
      </div>

      {/* Footer tip */}
      <div className="px-3 py-1.5 bg-slate-950 border-t border-slate-800/80 text-[10px] text-slate-500 flex items-center justify-between">
        <span>Click to insert at cursor</span>
        <kbd className="px-1 py-0.5 rounded bg-slate-900 border border-slate-800 text-[9px] font-mono">Esc to close</kbd>
      </div>
    </div>
  );
};
