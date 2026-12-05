import React from 'react';
import {
  FileText,
  BookOpen,
  Presentation,
  GraduationCap,
  UserCheck,
  Layout,
  ArrowRight,
} from 'lucide-react';
import { getStoredUserTemplates } from '../utils/storage';
import { TEMPLATES, TemplateDefinition } from '../utils/templates';

interface ProjectTemplateManagerProps {
  onSelectTemplate: (templateId: string) => void;
}

export const ProjectTemplateManager: React.FC<ProjectTemplateManagerProps> = ({
  onSelectTemplate,
}) => {
  const userTemplates: TemplateDefinition[] = getStoredUserTemplates();
  const allTemplates = [...TEMPLATES, ...userTemplates];

  const getTemplateIcon = (iconName: string) => {
    switch (iconName) {
      case 'FileText':
        return <FileText className="w-5 h-5 text-sky-400" />;
      case 'BookOpen':
        return <BookOpen className="w-5 h-5 text-emerald-400" />;
      case 'Presentation':
        return <Presentation className="w-5 h-5 text-indigo-400" />;
      case 'GraduationCap':
        return <GraduationCap className="w-5 h-5 text-amber-400" />;
      case 'UserCheck':
        return <UserCheck className="w-5 h-5 text-pink-400" />;
      case 'Layout':
        return <Layout className="w-5 h-5 text-orange-400" />;
      default:
        return <FileText className="w-5 h-5 text-slate-400" />;
    }
  };

  // Visual thumbnail mini page preview renderer
  const renderTemplateThumbnail = (id: string) => {
    switch (id) {
      case 'article':
        return (
          <div className="w-full h-28 bg-white/95 rounded-lg p-3 text-[6px] text-slate-800 font-serif flex flex-col justify-between shadow-inner border border-slate-300 select-none overflow-hidden relative">
            <div className="text-center space-y-0.5">
              <div className="font-bold text-[8px] tracking-tight text-slate-900">Quantum Computing Principles</div>
              <div className="text-[5.5px] text-slate-500 font-sans">A. Einstein, N. Bohr • Oct 2026</div>
              <div className="w-3/4 mx-auto border-b border-slate-300 my-1"></div>
            </div>
            <div className="space-y-1">
              <div className="font-bold text-[6.5px] uppercase tracking-wider text-indigo-900">1. Introduction</div>
              <div className="text-[5px] text-slate-600 leading-tight line-clamp-3">
                We investigate quantum superposition and entanglement in multi-qubit systems. Let H = ℏω a† a denote the Hamiltonian...
              </div>
            </div>
            <div className="bg-slate-100 p-1 rounded border border-slate-200 text-center font-mono text-[5px] text-indigo-700">
              {"|ψ⟩ = (1/√2) (|00⟩ + |11⟩)"}
            </div>
          </div>
        );
      case 'book':
        return (
          <div className="w-full h-28 bg-amber-50/90 rounded-lg p-3 text-[6px] text-amber-950 font-serif flex flex-col justify-between shadow-inner border border-amber-200 select-none overflow-hidden relative">
            <div className="border-l-2 border-amber-700 pl-2 space-y-0.5">
              <div className="text-[5px] uppercase tracking-widest text-amber-800 font-sans font-bold">Chapter 1</div>
              <div className="font-bold text-[8px] text-amber-950">Foundations of Mathematics</div>
            </div>
            <div className="space-y-1 my-1">
              <span className="float-left text-[11px] font-bold leading-none mr-1 text-amber-900 font-serif">M</span>
              <p className="text-[5px] leading-snug text-amber-900/90 line-clamp-3">
                athematical rigor forms the bedrock of modern scientific enquiry. Axiomatic set theory provides the baseline definitions for sets...
              </p>
            </div>
            <div className="flex justify-between items-center text-[5px] text-amber-700 font-sans border-t border-amber-200/80 pt-1">
              <span>Book Volume I</span>
              <span>Page 1</span>
            </div>
          </div>
        );
      case 'beamer':
        return (
          <div className="w-full h-28 bg-slate-900 rounded-lg p-2.5 text-[6px] text-slate-200 font-sans flex flex-col justify-between shadow-inner border border-indigo-500/30 select-none overflow-hidden relative">
            {/* Beamer header bar */}
            <div className="bg-indigo-600 -mx-2.5 -mt-2.5 p-1 px-2.5 flex justify-between items-center text-[6.5px] font-bold text-white shadow-xs">
              <span>Neural Architecture Overview</span>
              <span className="text-[5px] opacity-80">Slide 3/12</span>
            </div>
            <div className="space-y-1.5 my-1">
              <div className="bg-slate-800 p-1.5 rounded border border-indigo-500/20 text-[5px] space-y-0.5">
                <div className="font-bold text-indigo-300">Key Features:</div>
                <div className="text-slate-300 leading-tight">
                  {"• Self-attention mechanism O(N²)"}<br />
                  {"• Residual connections & LayerNorm"}
                </div>
              </div>
            </div>
            <div className="bg-indigo-950/80 p-0.5 px-1 rounded text-[5px] text-indigo-300 font-mono text-center">
              {"L = -∑ yᵢ log(ŷᵢ)"}
            </div>
          </div>
        );
      case 'thesis':
        return (
          <div className="w-full h-28 bg-white/95 rounded-lg p-3 text-[6px] text-slate-800 font-serif flex flex-col justify-between shadow-inner border border-slate-300 select-none overflow-hidden relative">
            <div className="text-center space-y-0.5 border-b border-slate-200 pb-1">
              <div className="text-[5px] uppercase font-bold text-slate-400">Doctoral Dissertation</div>
              <div className="font-bold text-[7.5px] text-slate-900">Machine Learning Optimization</div>
            </div>
            <div className="space-y-0.5 my-1">
              <div className="font-bold text-[6px] text-slate-900 uppercase tracking-wider">Abstract</div>
              <p className="text-[5px] text-slate-600 leading-snug line-clamp-3">
                This thesis presents novel convergence guarantees for non-convex stochastic gradient methods in deep neural networks...
              </p>
            </div>
            <div className="flex justify-between text-[4.5px] text-slate-400 font-sans">
              <span>Department of Computer Science</span>
              <span>2026</span>
            </div>
          </div>
        );
      case 'cv':
        return (
          <div className="w-full h-28 bg-white/95 rounded-lg p-2.5 text-[5.5px] text-slate-800 font-sans flex flex-col justify-between shadow-inner border border-slate-300 select-none overflow-hidden relative">
            <div className="flex justify-between items-center border-b border-sky-600 pb-1">
              <div>
                <div className="font-bold text-[8px] text-sky-950">Jane Doe, Ph.D.</div>
                <div className="text-[5px] text-sky-700">Senior Research Scientist</div>
              </div>
              <div className="text-right text-[4.5px] text-slate-500">jane@university.edu</div>
            </div>
            <div className="space-y-1 my-0.5">
              <div className="font-bold text-[6px] text-sky-900 uppercase border-b border-slate-200">Education</div>
              <div className="flex justify-between text-[5px]">
                <span className="font-semibold text-slate-900">Ph.D. Computer Science</span>
                <span className="text-slate-500">MIT (2022)</span>
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-bold text-[6px] text-sky-900 uppercase border-b border-slate-200">Publications</div>
              <div className="text-[4.5px] text-slate-600 truncate font-sans">
                {'1. Doe et al., "Scalable Transformers", NeurIPS 2025.'}
              </div>
            </div>
          </div>
        );
      case 'twocolumn':
        return (
          <div className="w-full h-28 bg-white/95 rounded-lg p-2.5 text-[5.5px] text-slate-800 font-serif flex flex-col justify-between shadow-inner border border-slate-300 select-none overflow-hidden relative">
            <div className="text-center space-y-0.5 border-b border-slate-200 pb-1">
              <div className="font-bold text-[7.5px] text-slate-900">IEEE Two-Column Research Paper</div>
              <div className="text-[4.5px] text-slate-500">Proc. IEEE Conference on AI • 2026</div>
            </div>
            <div className="grid grid-cols-2 gap-2 my-1 flex-1">
              <div className="space-y-0.5 border-r border-slate-200 pr-1">
                <div className="font-bold text-[5.5px] text-slate-900">I. Introduction</div>
                <div className="text-[4.5px] text-slate-600 leading-tight line-clamp-3">
                  Recent advances in distributed computing have enabled unprecedented speedups...
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="font-bold text-[5.5px] text-slate-900">II. Methodology</div>
                <div className="text-[4.5px] text-slate-600 leading-tight line-clamp-3">
                  We formulate the system model using graph attention networks...
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {allTemplates.map((tmpl) => (
        <button
          key={tmpl.id}
          onClick={() => onSelectTemplate(tmpl.id)}
          className="group text-left p-4 rounded-xl bg-slate-950 border border-slate-800/80 hover:border-indigo-500/60 hover:bg-slate-900/80 transition-all duration-200 shadow-xs flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-slate-900 group-hover:bg-indigo-950/60 border border-slate-800 transition">
                  {getTemplateIcon(tmpl.iconName)}
                </div>
                <span className="font-bold text-sm text-slate-100 group-hover:text-white">
                  {tmpl.name}
                </span>
              </div>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                {tmpl.badge}
              </span>
            </div>

            {/* Visual Thumbnail Preview */}
            <div className="mb-3 transition-transform duration-200 group-hover:scale-[1.01]">
              {renderTemplateThumbnail(tmpl.id)}
            </div>

            <p className="text-xs text-slate-400 leading-relaxed mb-4 line-clamp-2">
              {tmpl.description}
            </p>
          </div>

          <div className="pt-3 border-t border-slate-900/50 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 font-mono">
              {tmpl.files.length} {tmpl.files.length === 1 ? 'file' : 'files'} included
            </span>
            <span className="text-indigo-400 font-semibold group-hover:translate-x-1 transition-transform flex items-center gap-1.5">
              Select <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </button>
      ))}
    </div>
  );
};
