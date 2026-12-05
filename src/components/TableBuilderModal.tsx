import React, { useState, useEffect, useMemo } from 'react';
import { Table, X, Check, Plus, Minus, AlignLeft, AlignCenter, AlignRight } from 'lucide-react';

interface TableBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertTable: (tableCode: string) => void;
}

export const TableBuilderModal: React.FC<TableBuilderModalProps> = ({
  isOpen,
  onClose,
  onInsertTable,
}) => {
  const [numRows, setNumRows] = useState<number>(3);
  const [numCols, setNumCols] = useState<number>(3);
  const [alignments, setAlignments] = useState<Array<'l' | 'c' | 'r'>>(['l', 'c', 'c']);
  const [cellData, setCellData] = useState<string[][]>([
    ['Header 1', 'Header 2', 'Header 3'],
    ['Row 1, Cell 1', '10.5', 'A'],
    ['Row 2, Cell 1', '22.1', 'B'],
  ]);
  const [hasHeader, setHasHeader] = useState<boolean>(true);
  const [hasBorders, setHasBorders] = useState<boolean>(true);
  const [hasVerticalBorders, setHasVerticalBorders] = useState<boolean>(true);
  const [isFloatingTable, setIsFloatingTable] = useState<boolean>(true);
  const [caption, setCaption] = useState<string>('Summary of Experimental Results');
  const [label, setLabel] = useState<string>('tab:results');

  // Synchronize cell data when dimensions change
  useEffect(() => {
    setCellData((prev) => {
      const next: string[][] = [];
      for (let r = 0; r < numRows; r++) {
        const row: string[] = [];
        for (let c = 0; c < numCols; c++) {
          row.push(prev[r]?.[c] || (r === 0 ? `Header ${c + 1}` : `Data ${r},${c + 1}`));
        }
        next.push(row);
      }
      return next;
    });

    setAlignments((prev) => {
      const next: Array<'l' | 'c' | 'r'> = [];
      for (let c = 0; c < numCols; c++) {
        next.push(prev[c] || (c === 0 ? 'l' : 'c'));
      }
      return next;
    });
  }, [numRows, numCols]);

  const handleCellChange = (r: number, c: number, val: string) => {
    setCellData((prev) => {
      const copy = prev.map((row) => [...row]);
      if (!copy[r]) copy[r] = [];
      copy[r][c] = val;
      return copy;
    });
  };

  const handleAlignmentChange = (colIndex: number, align: 'l' | 'c' | 'r') => {
    setAlignments((prev) => {
      const copy = [...prev];
      copy[colIndex] = align;
      return copy;
    });
  };

  // Generate LaTeX table code
  const generatedLatex = useMemo(() => {
    let colSpec = alignments.join(hasVerticalBorders ? ' | ' : ' ');
    if (hasVerticalBorders) {
      colSpec = `| ${colSpec} |`;
    }

    const lines: string[] = [];
    if (isFloatingTable) {
      lines.push('\\begin{table}[htbp]');
      lines.push('  \\centering');
      if (caption.trim()) lines.push(`  \\caption{${caption.trim()}}`);
      if (label.trim()) lines.push(`  \\label{${label.trim()}}`);
    }

    const indent = isFloatingTable ? '  ' : '';
    lines.push(`${indent}\\begin{tabular}{${colSpec}}`);
    if (hasBorders) lines.push(`${indent}  \\hline`);

    for (let r = 0; r < numRows; r++) {
      const rowCells = cellData[r] || [];
      const formattedCells = rowCells.map((cell) => {
        const content = cell || '';
        return r === 0 && hasHeader ? `\\textbf{${content}}` : content;
      });
      lines.push(`${indent}  ${formattedCells.join(' & ')} \\\\`);
      if (hasBorders || (r === 0 && hasHeader)) {
        lines.push(`${indent}  \\hline`);
      }
    }

    lines.push(`${indent}\\end{tabular}`);

    if (isFloatingTable) {
      lines.push('\\end{table}');
    }

    return lines.join('\n');
  }, [numRows, numCols, alignments, cellData, hasHeader, hasBorders, hasVerticalBorders, isFloatingTable, caption, label]);

  if (!isOpen) return null;

  const handleInsert = () => {
    onInsertTable(generatedLatex);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Table className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">LaTeX Table Builder</h2>
              <p className="text-[11px] text-slate-400">Configure rows, columns, alignment, and data visually</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Controls: Rows & Cols */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 text-xs">
            {/* Rows Stepper */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Rows
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setNumRows(Math.max(1, numRows - 1))}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-bold text-white px-2">{numRows}</span>
                <button
                  type="button"
                  onClick={() => setNumRows(Math.min(12, numRows + 1))}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Cols Stepper */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Columns
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setNumCols(Math.max(1, numCols - 1))}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-bold text-white px-2">{numCols}</span>
                <button
                  type="button"
                  onClick={() => setNumCols(Math.min(8, numCols + 1))}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-1.5 col-span-2 flex flex-col justify-center">
              <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={hasHeader}
                  onChange={(e) => setHasHeader(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-0"
                />
                <span>Bold Header Row</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={hasBorders}
                  onChange={(e) => setHasBorders(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-0"
                />
                <span>Horizontal Borders (\hline)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={hasVerticalBorders}
                  onChange={(e) => setHasVerticalBorders(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-0"
                />
                <span>Vertical Column Lines (|)</span>
              </label>
            </div>
          </div>

          {/* Table Environment Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/40 p-3 rounded-xl border border-slate-800/80 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Table Caption
              </label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Table caption..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-hidden focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Label (\label)
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="tab:identifier"
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 focus:outline-hidden focus:border-indigo-500 font-mono"
              />
            </div>
          </div>

          {/* Interactive Cell Grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-200">Table Data & Column Alignment</span>
              <span className="text-[10px] text-slate-500">Edit values and alignment directly</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60 p-2">
              <table className="w-full border-collapse">
                {/* Alignment selector header */}
                <thead>
                  <tr>
                    {alignments.map((align, colIdx) => (
                      <th key={colIdx} className="p-1 text-center font-normal">
                        <div className="flex items-center justify-center gap-0.5 bg-slate-900 p-0.5 rounded border border-slate-800 inline-flex">
                          <button
                            type="button"
                            onClick={() => handleAlignmentChange(colIdx, 'l')}
                            className={`p-1 rounded ${align === 'l' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                            title="Left Align"
                          >
                            <AlignLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAlignmentChange(colIdx, 'c')}
                            className={`p-1 rounded ${align === 'c' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                            title="Center Align"
                          >
                            <AlignCenter className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAlignmentChange(colIdx, 'r')}
                            className={`p-1 rounded ${align === 'r' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                            title="Right Align"
                          >
                            <AlignRight className="w-3 h-3" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cellData.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, c) => (
                        <td key={c} className="p-1">
                          <input
                            type="text"
                            value={cell}
                            onChange={(e) => handleCellChange(r, c, e.target.value)}
                            className={`w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition ${
                              r === 0 && hasHeader ? 'font-bold text-indigo-300' : ''
                            } ${alignments[c] === 'c' ? 'text-center' : alignments[c] === 'r' ? 'text-right' : 'text-left'}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Generated Code Preview */}
          <div>
            <div className="text-[11px] font-semibold text-slate-400 mb-1 uppercase tracking-wider">
              LaTeX Code Preview
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-400 overflow-x-auto max-h-36 select-all">
              {generatedLatex}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800 bg-slate-950 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleInsert}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition active:scale-95"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Insert Table</span>
          </button>
        </div>
      </div>
    </div>
  );
};
