import React, { useState, useEffect } from 'react';
import { X, FileText, Check, Sparkles } from 'lucide-react';
import { DocMetadata, Project } from '../types';

interface DocMetadataModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project | null;
  onUpdateMetadata: (metadata: DocMetadata) => void;
  currentContent: string;
  onApplyToFile: (newContent: string) => void;
}

export const DocMetadataModal: React.FC<DocMetadataModalProps> = ({
  isOpen,
  onClose,
  project,
  onUpdateMetadata,
  currentContent,
  onApplyToFile,
}) => {
  const [metadata, setMetadata] = useState<DocMetadata>({
    title: '',
    author: '',
    date: '\\today',
    subject: '',
    keywords: '',
    producer: '',
    creationDate: '',
    pdfPreset: 'final',
  });

  // Initialize from project metadata OR extract from source if project metadata is empty
  useEffect(() => {
    if (!isOpen) return;

    if (project?.metadata) {
      setMetadata(project.metadata);
    } else {
      // Fallback to extraction if no project metadata exists
      const titleMatch = currentContent.match(/\\title\*?\{([^}]+)\}/);
      const authorMatch = currentContent.match(/\\author\*?\{([^}]+)\}/);
      const dateMatch = currentContent.match(/\\date\*?\{([^}]+)\}/);
      const subjectMatch = currentContent.match(/pdfsubject=\{([^}]+)\}/);
      const keywordsMatch = currentContent.match(/pdfkeywords=\{([^}]+)\}/);

      setMetadata({
        title: titleMatch ? titleMatch[1].trim() : '',
        author: authorMatch ? authorMatch[1].trim() : '',
        date: dateMatch ? dateMatch[1].trim() : '\\today',
        subject: subjectMatch ? subjectMatch[1].trim() : '',
        keywords: keywordsMatch ? keywordsMatch[1].trim() : '',
        producer: '',
        creationDate: '',
        pdfPreset: 'final',
      });
    }
  }, [isOpen, project, currentContent]);

  if (!isOpen) return null;

  const handleSaveToProject = () => {
    onUpdateMetadata(metadata);
    onClose();
  };

  const handleApplyToFile = (e: React.FormEvent) => {
    e.preventDefault();

    let updated = currentContent;

    // Update or insert \title
    if (metadata.title.trim()) {
      if (/\\title\*?\{[^}]*\}/.test(updated)) {
        updated = updated.replace(/\\title\*?\{[^}]*\}/, `\\title{${metadata.title.trim()}}`);
      } else {
        updated = updated.replace(
          /(\\documentclass(?:\[[^\]]*\])?\{[^}]*\})/,
          `$1\n\\title{${metadata.title.trim()}}`
        );
      }
    }

    // Update or insert \author
    if (metadata.author.trim()) {
      if (/\\author\*?\{[^}]*\}/.test(updated)) {
        updated = updated.replace(/\\author\*?\{[^}]*\}/, `\\author{${metadata.author.trim()}}`);
      } else if (/\\title\*?\{[^}]*\}/.test(updated)) {
        updated = updated.replace(
          /(\\title\*?\{[^}]*\})/,
          `$1\n\\author{${metadata.author.trim()}}`
        );
      }
    }

    // Update or insert \date
    if (metadata.date.trim()) {
      if (/\\date\*?\{[^}]*\}/.test(updated)) {
        updated = updated.replace(/\\date\*?\{[^}]*\}/, `\\date{${metadata.date.trim()}}`);
      } else if (/\\author\*?\{[^}]*\}/.test(updated)) {
        updated = updated.replace(
          /(\\author\*?\{[^}]*\})/,
          `$1\n\\date{${metadata.date.trim()}}`
        );
      }
    }

    // Handle PDF metadata via hyperref
    if (metadata.subject.trim() || metadata.keywords.trim() || metadata.producer?.trim() || metadata.creationDate?.trim()) {
      const hyperrefSetup = `\\hypersetup{\n  pdftitle={${metadata.title.trim()}},\n  pdfauthor={${metadata.author.trim()}},\n  pdfsubject={${metadata.subject.trim()}},\n  pdfkeywords={${metadata.keywords.trim()}},\n  pdfproducer={${metadata.producer?.trim() || ''}},\n  pdfcreationdate={${metadata.creationDate?.trim() || ''}}\n}`;

      if (/\\hypersetup\{[\s\S]*?\}/.test(updated)) {
        updated = updated.replace(/\\hypersetup\{[\s\S]*?\}/, hyperrefSetup);
      } else {
        if (!updated.includes('\\usepackage{hyperref}')) {
          updated = updated.replace(
            /(\\documentclass(?:\[[^\]]*\])?\{[^}]*\})/,
            `$1\n\\usepackage{hyperref}`
          );
        }
        if (updated.includes('\\begin{document}')) {
          updated = updated.replace(
            '\\begin{document}',
            `${hyperrefSetup}\n\n\\begin{document}`
          );
        }
      }
    }

    onApplyToFile(updated);
    onUpdateMetadata(metadata);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Document & PDF Metadata</h2>
              <p className="text-[11px] text-slate-400">Inject title, author, and PDF properties into LaTeX</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={(e) => e.preventDefault()} className="p-5 space-y-4 text-xs overflow-y-auto max-h-[70vh]">
          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Document Title
              </label>
              <input
                type="text"
                placeholder="e.g. Deep Learning in Computational Genomics"
                value={metadata.title}
                onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 transition"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Author(s)
              </label>
              <input
                type="text"
                placeholder="e.g. Dr. Jane Doe and Alex Smith, PhD"
                value={metadata.author}
                onChange={(e) => setMetadata({ ...metadata, author: e.target.value })}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 transition"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Date
                </label>
                <input
                  type="text"
                  placeholder="\\today or March 2026"
                  value={metadata.date}
                  onChange={(e) => setMetadata({ ...metadata, date: e.target.value })}
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 font-mono transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  placeholder="e.g. Research Article"
                  value={metadata.subject}
                  onChange={(e) => setMetadata({ ...metadata, subject: e.target.value })}
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Keywords (Comma separated)
              </label>
              <input
                type="text"
                placeholder="e.g. machine learning, bioinformatics, neural networks"
                value={metadata.keywords}
                onChange={(e) => setMetadata({ ...metadata, keywords: e.target.value })}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 transition"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Producer
                </label>
                <input
                  type="text"
                  placeholder="e.g. TeXPad Pro"
                  value={metadata.producer || ''}
                  onChange={(e) => setMetadata({ ...metadata, producer: e.target.value })}
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 transition"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Creation Date
                </label>
                <input
                  type="text"
                  placeholder="e.g. D:20261103222600"
                  value={metadata.creationDate || ''}
                  onChange={(e) => setMetadata({ ...metadata, creationDate: e.target.value })}
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-1">
                PDF Export Preset
              </label>
              <div className="flex gap-2">
                {[
                  { id: 'draft', label: 'Draft' },
                  { id: 'final', label: 'Final Academic' },
                  { id: 'presentation', label: 'Presentation' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setMetadata({ ...metadata, pdfPreset: preset.id as any })}
                    className={`flex-1 py-2 px-3 rounded-lg border text-[11px] font-medium transition ${
                      metadata.pdfPreset === preset.id
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-indigo-500/5 border border-indigo-500/10 p-3 rounded-xl space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-300 uppercase tracking-widest">
              <Sparkles className="w-3 h-3" />
              <span>Auto-Injection Logic</span>
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              "Save to Project" keeps these fields in memory and injects them into the preview header without modifying your source code. "Apply to File" will physically write these commands into your active <code className="text-indigo-400">.tex</code> document.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2 border-t border-slate-800">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSaveToProject}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold shadow-sm transition active:scale-95"
              >
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Save to Project</span>
              </button>
              <button
                type="button"
                onClick={handleApplyToFile}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-sm transition active:scale-95"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Apply to File</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-lg text-slate-500 hover:text-slate-300 transition font-medium text-[11px]"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
