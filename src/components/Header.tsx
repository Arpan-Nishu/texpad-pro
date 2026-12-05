import React, { useState } from 'react';
import {
  FileText,
  Play,
  Sparkles,
  Download,
  FolderOpen,
  Printer,
  FileArchive,
  Palette,
  Columns,
  Square,
  AlertCircle,
  CheckCircle2,
  Wifi,
  WifiOff,
  Plus,
  Share2,
  Settings,
  ChevronDown,
  HelpCircle,
  Type,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  FileType,
  FolderArchive,
  Layout,
  Laptop,
  Smartphone,
  Monitor,
} from 'lucide-react';
import { Project, EditorTheme, CompileDiagnostic, PdfPreset, PdfWatermarkSettings, VersionSnapshot } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { exportProjectToZip, exportProjectSourceBundle, downloadSingleFile } from '../utils/zipUtils';

interface HeaderProps {
  project: Project;
  projects: Project[];
  onSelectProject: (id: string) => void;
  onOpenProjectModal: () => void;
  onImportProject: (file: File) => void;
  onCompile: () => void;
  isCompiling: boolean;
  diagnostics: CompileDiagnostic[];
  viewMode: 'both' | 'editor' | 'preview';
  onChangeViewMode: (mode: 'both' | 'editor' | 'preview') => void;
  isAIDrawerOpen: boolean;
  onToggleAIDrawer: () => void;
  isZenMode: boolean;
  onToggleZenMode: () => void;
  theme: EditorTheme;
  onChangeTheme: (theme: EditorTheme) => void;
  isOnline: boolean;
  onPrintPdf: () => void;
  onExportDocx: () => void;
  onOpenMetadata: () => void;
  onOpenTemplateModal: () => void;
  onOpenHelp: () => void;
  onOpenSettings?: (tab?: 'github' | 'editor' | 'watermark' | 'ai') => void;
  fontSize: number;
  onChangeFontSize: (size: number) => void;
  paperSize: 'letter' | 'a4';
  onChangePaperSize: (size: 'letter' | 'a4') => void;
  pdfPreset: PdfPreset;
  onChangePdfPreset: (preset: PdfPreset) => void;
  watermark: PdfWatermarkSettings;
  onChangeWatermark: (settings: PdfWatermarkSettings) => void;
  snapshots?: VersionSnapshot[];
}

export const Header: React.FC<HeaderProps> = ({
  project,
  projects,
  onSelectProject,
  onOpenProjectModal,
  onImportProject,
  onCompile,
  isCompiling,
  diagnostics,
  viewMode,
  onChangeViewMode,
  isAIDrawerOpen,
  onToggleAIDrawer,
  isZenMode,
  onToggleZenMode,
  theme,
  onChangeTheme,
  isOnline,
  onPrintPdf,
  onExportDocx,
  onOpenMetadata,
  onOpenTemplateModal,
  onOpenHelp,
  onOpenSettings,
  fontSize,
  onChangeFontSize,
  paperSize,
  onChangePaperSize,
  pdfPreset,
  onChangePdfPreset,
  watermark,
  onChangeWatermark,
  snapshots = [],
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [showMacModal, setShowMacModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const zipFileInputRef = React.useRef<HTMLInputElement>(null);

  const errorCount = diagnostics.filter((d) => d.type === 'error').length;
  const warningCount = diagnostics.filter((d) => d.type === 'warning').length;

  const activeFile = project.files.find((f) => f.id === project.activeFileId) || project.files[0];

  return (
    <header className="h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-3 md:px-4 select-none shrink-0 z-30">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".zip,.tex,.bib,.sty,.cls,.txt,.md,.markdown,text/*"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            onImportProject(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />
      <input
        type="file"
        ref={zipFileInputRef}
        className="hidden"
        accept=".zip"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            onImportProject(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />
      {/* Left: Brand & Project Switcher */}
      <div className="flex items-center gap-2 md:gap-3">
        {/* App Logo */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-linear-to-tr from-indigo-600 to-sky-500 flex items-center justify-center shadow-md shadow-indigo-500/20 text-white font-serif font-black text-sm tracking-tighter">
            TeX
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-1.5 leading-none">
              <span className="font-bold text-slate-100 text-sm tracking-tight">TeXPad</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 border border-sky-500/30">
                PRO
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">Offline LaTeX Studio</span>
          </div>
        </div>

        <div className="h-5 w-px bg-slate-800 mx-1 hidden sm:block"></div>

        {/* Project Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowProjectDropdown(!showProjectDropdown)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/60 transition text-xs font-medium max-w-[140px] md:max-w-[200px] truncate"
            title="Switch project"
          >
            <FolderOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">{project.name}</span>
            <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
          </button>

          {showProjectDropdown && (
            <div
              className="absolute left-0 mt-1 w-64 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl py-1.5 z-50 text-xs"
              onClick={() => setShowProjectDropdown(false)}
            >
              <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                My Projects ({projects.length})
              </div>
              <div className="max-h-56 overflow-y-auto my-1">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onSelectProject(p.id)}
                    className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-slate-800 transition ${
                      p.id === project.id ? 'bg-indigo-950/60 text-sky-400 font-semibold' : 'text-slate-300'
                    }`}
                  >
                    <span className="truncate">{p.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">{p.files.length} files</span>
                  </button>
                ))}
              </div>
              <div className="border-t border-slate-800 pt-1 mt-1 px-2">
                <button
                  onClick={onOpenProjectModal}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sky-400 hover:bg-sky-500/10 font-medium transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New / Manage Projects...</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Middle: Compile / Re-render Action */}
      <div className="flex items-center gap-1.5 md:gap-2">
        <button
          onClick={onCompile}
          disabled={isCompiling}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-md transition ${
            errorCount > 0
              ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
          }`}
          title="Recompile LaTeX (Ctrl+Enter)"
        >
          <Play className={`w-3.5 h-3.5 fill-current ${isCompiling ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Compile</span>
          {errorCount > 0 ? (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-900 text-amber-200 text-[10px] font-mono">
              {errorCount}
            </span>
          ) : (
            <CheckCircle2 className="w-3 h-3 text-emerald-200 hidden md:inline" />
          )}
        </button>

        {/* View Mode Switcher (Editor / Split / Preview) */}
        <div className="hidden sm:flex items-center bg-slate-800/80 rounded-lg p-0.5 border border-slate-700/60">
          <button
            onClick={() => onChangeViewMode('editor')}
            className={`px-2 py-1 rounded text-xs transition ${
              viewMode === 'editor' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Code Editor Only"
          >
            Code
          </button>
          <button
            onClick={() => onChangeViewMode('both')}
            className={`px-2 py-1 rounded text-xs transition ${
              viewMode === 'both' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Split Code & Preview"
          >
            Split
          </button>
          <button
            onClick={() => onChangeViewMode('preview')}
            className={`px-2 py-1 rounded text-xs transition ${
              viewMode === 'preview' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
            title="PDF Preview Only"
          >
            PDF
          </button>
        </div>

        {/* Zen Mode Visual Toggle */}
        <button
          onClick={onToggleZenMode}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
            isZenMode
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-xs'
              : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-700/60'
          }`}
          title={isZenMode ? "Exit Zen Mode (Esc)" : "Zen Mode (Distraction-free immersive writing)"}
        >
          {isZenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5 text-indigo-400" />}
          <span className="hidden lg:inline">{isZenMode ? 'Exit Zen' : 'Zen'}</span>
        </button>
      </div>

      {/* Right: AI Assistant, Install App, Export, Theme, Connectivity */}
      <div className="flex items-center gap-1.5 md:gap-2">
        {/* Font Size Slider */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
          <Type className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="range"
            min="10"
            max="24"
            value={fontSize}
            onChange={(e) => onChangeFontSize(parseInt(e.target.value, 10))}
            className="w-20 accent-indigo-500"
          />
        </div>

        {/* Help Button */}
        <button
          onClick={onOpenHelp}
          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 transition"
          title="Keyboard Shortcuts & Help"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Settings & GitHub Sync Button */}
        {onOpenSettings && (
          <button
            onClick={() => onOpenSettings('github')}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 transition relative"
            title="Application Settings & GitHub Sync (OAuth, Client ID, Repo URL)"
          >
            <Settings className="w-4 h-4 text-sky-400" />
          </button>
        )}

        {/* Document & PDF Metadata Button */}
        <button
          onClick={onOpenMetadata}
          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 transition"
          title="Document & PDF Metadata (Title, Author, Subject, Keywords)"
        >
          <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
        </button>

        {/* Offline / Online Status Pill */}
        <div
          className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium border ${
            isOnline
              ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-950/40 border-amber-500/30 text-amber-400'
          }`}
          title={isOnline ? 'Online (Gemini Cloud AI & Local Sync ready)' : 'Offline Mode (100% Client-side KaTeX & Local Rules active)'}
        >
          {isOnline ? <Wifi className="w-3 h-3 text-emerald-400" /> : <WifiOff className="w-3 h-3 text-amber-400" />}
          <span className="hidden lg:inline">{isOnline ? 'Cloud AI Ready' : '100% Offline'}</span>
        </div>

        {/* Desktop App (Mac/Win) Installation Modal Launcher */}
        <button
          onClick={() => setShowMacModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold shadow-lg shadow-indigo-500/30 transition animate-pulse"
          title="Download & Install TeXPad Pro as Desktop App for Mac & Windows"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Install App</span>
        </button>

        {/* Direct Upload ZIP Project Button */}
        <button
          onClick={() => zipFileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition text-xs font-semibold shadow-xs"
          title="Upload .ZIP LaTeX Project Archive directly"
        >
          <FolderArchive className="w-4 h-4 text-amber-400" />
          <span className="hidden sm:inline">Upload ZIP</span>
        </button>

        {/* Download ZIP Button */}
        <button
          onClick={() => exportProjectToZip(project, snapshots)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-sky-400 border border-slate-700/60 transition text-xs font-semibold"
          title="Download Current Project as ZIP Archive"
        >
          <FileArchive className="w-4 h-4" />
          <span className="hidden sm:inline">Download Zip</span>
        </button>

        {/* Dedicated Export PDF Button */}
        <button
          onClick={onPrintPdf}
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm shadow-emerald-600/30 transition"
          title="Export formatted PDF"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Export PDF</span>
        </button>

        {/* Export Menu Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowExportMenu(!showExportMenu)}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 transition"
            title="More Export Options"
          >
            <Download className="w-4 h-4" />
          </button>

          {showExportMenu && (
            <div
              className="absolute right-0 mt-1 w-52 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl py-1.5 z-50 text-xs"
              onClick={() => setShowExportMenu(false)}
            >
              <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Export Options
              </div>
              <button
                onClick={onPrintPdf}
                className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition"
              >
                <Printer className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="font-medium">Print to PDF</div>
                  <div className="text-[10px] text-slate-400">Offline high-res vector PDF</div>
                </div>
              </button>
              <button
                onClick={onExportDocx}
                className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition"
              >
                <FileText className="w-4 h-4 text-blue-400" />
                <div>
                  <div className="font-medium">Export to Word (.docx)</div>
                  <div className="text-[10px] text-slate-400">Compatible with MS Word</div>
                </div>
              </button>
              <button
                onClick={onOpenMetadata}
                className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition border-b border-slate-800 pb-2 mb-1"
              >
                <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
                <div>
                  <div className="font-medium">Document Metadata</div>
                  <div className="text-[10px] text-slate-400">Set title, author, PDF props</div>
                </div>
              </button>
              <button
                onClick={onOpenTemplateModal}
                className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition border-b border-slate-800 pb-2 mb-1"
              >
                <Layout className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="font-medium">Template Manager</div>
                  <div className="text-[10px] text-slate-400">Load or save LaTeX templates</div>
                </div>
              </button>
              <button
                onClick={() => exportProjectSourceBundle(project)}
                className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition"
              >
                <FolderArchive className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="font-medium">Clean .tex Source Bundle (.zip)</div>
                  <div className="text-[10px] text-slate-400">All project files with relative folder hierarchy</div>
                </div>
              </button>
              <button
                onClick={() => exportProjectToZip(project, snapshots)}
                className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition"
              >
                <FileArchive className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="font-medium">Download Project ZIP</div>
                  <div className="text-[10px] text-slate-400">Overleaf & TeXLive compatible backup</div>
                </div>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition"
              >
                <FolderOpen className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="font-medium">Import Project or Files (.zip, .tex, .bib)</div>
                  <div className="text-[10px] text-slate-400">Load full project archive or individual source files</div>
                </div>
              </button>
              {activeFile && (
                <>
                  <button
                    onClick={() => {
                      const filename = activeFile.name.endsWith('.tex') ? activeFile.name : `${activeFile.name}.tex`;
                      downloadSingleFile({ ...activeFile, name: filename });
                    }}
                    className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition border-t border-slate-800 mt-1"
                  >
                    <FileText className="w-4 h-4 text-emerald-400" />
                    <div>
                      <div className="font-medium">Export to .tex File</div>
                      <div className="text-[10px] text-slate-400">TeXstudio & Overleaf ready</div>
                    </div>
                  </button>
                  <button
                    onClick={() => downloadSingleFile(activeFile)}
                    className="w-full text-left px-3 py-2 flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition"
                  >
                    <FileText className="w-4 h-4 text-purple-400" />
                    <div>
                      <div className="font-medium">Save {activeFile.name}</div>
                      <div className="text-[10px] text-slate-400">Single source file</div>
                    </div>
                  </button>
                </>
              )}

              <div className="border-t border-slate-800 mt-1 pt-1.5 px-3">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                  Paper Sizing ({paperSize.toUpperCase()})
                </div>
                <div className="flex gap-1 mb-1">
                  <button
                    onClick={() => onChangePaperSize('letter')}
                    className={`flex-1 py-1 rounded text-center text-[11px] font-medium transition ${
                      paperSize === 'letter' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                    }`}
                  >
                    US Letter
                  </button>
                  <button
                    onClick={() => onChangePaperSize('a4')}
                    className={`flex-1 py-1 rounded text-center text-[11px] font-medium transition ${
                      paperSize === 'a4' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                    }`}
                  >
                    A4 Paper
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-800 mt-1 pt-1.5 px-3 pb-2">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                  PDF Export Preset ({pdfPreset.toUpperCase()})
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => onChangePdfPreset('draft')}
                    className={`flex-1 py-1 rounded text-center text-[11px] font-medium transition ${
                      pdfPreset === 'draft' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                    }`}
                  >
                    Draft
                  </button>
                  <button
                    onClick={() => onChangePdfPreset('final')}
                    className={`flex-1 py-1 rounded text-center text-[11px] font-medium transition ${
                      pdfPreset === 'final' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                    }`}
                  >
                    Final
                  </button>
                  <button
                    onClick={() => onChangePdfPreset('presentation')}
                    className={`flex-1 py-1 rounded text-center text-[11px] font-medium transition ${
                      pdfPreset === 'presentation' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                    }`}
                  >
                    Pres.
                  </button>
                </div>
                <div className="text-[9px] text-slate-500 mt-1 leading-tight italic">
                  {pdfPreset === 'draft' ? 'Draft: Faster render, lower res' : pdfPreset === 'final' ? 'Final: High res, academic margins' : 'Presentation: Large text, slides layout'}
                </div>
              </div>

              <div
                className="border-t border-slate-800 mt-1 pt-2 px-3 pb-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Diagonal Watermark
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={watermark?.enabled || false}
                      onChange={(e) =>
                        onChangeWatermark({
                          ...watermark,
                          enabled: e.target.checked,
                          text: watermark?.text || 'CONFIDENTIAL',
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-7 h-4 bg-slate-800 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-600"></div>
                  </label>
                </div>
                {watermark?.enabled && (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={watermark.text}
                      onChange={(e) =>
                        onChangeWatermark({
                          ...watermark,
                          text: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="e.g. DRAFT, CONFIDENTIAL"
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 focus:outline-hidden focus:border-indigo-500 font-mono tracking-wider"
                    />
                    <div className="flex flex-wrap gap-1">
                      {['CONFIDENTIAL', 'DRAFT', 'SAMPLE', 'PREPRINT'].map((presetText) => (
                        <button
                          key={presetText}
                          type="button"
                          onClick={() => onChangeWatermark({ ...watermark, text: presetText })}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono border transition ${
                            watermark.text === presetText
                              ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500 font-bold'
                              : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                          }`}
                        >
                          {presetText}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        if (onOpenSettings) onOpenSettings('watermark');
                      }}
                      className="w-full text-left flex items-center justify-between text-[10px] text-sky-400 hover:text-sky-300 font-semibold pt-1 border-t border-slate-800 transition"
                    >
                      <span>Customize Opacity, Angle & Font...</span>
                      <span>→</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Editor Theme Switcher */}
        <div className="relative">
          <button
            onClick={() => setShowThemeMenu(!showThemeMenu)}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 transition"
            title="Change Editor Theme"
          >
            <Palette className="w-4 h-4" />
          </button>

          {showThemeMenu && (
            <div
              className="absolute right-0 mt-1 w-44 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl py-1.5 z-50 text-xs"
              onClick={() => setShowThemeMenu(false)}
            >
              <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Editor Theme
              </div>
              {[
                { id: 'dark', label: 'Dark Slate' },
                { id: 'dracula', label: 'Dracula' },
                { id: 'nord', label: 'Nord' },
                { id: 'monokai', label: 'Monokai' },
                { id: 'solarized-dark', label: 'Solarized Dark' },
                { id: 'academic-paper', label: 'Clean Paper (Light)' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => onChangeTheme(t.id as EditorTheme)}
                  className={`w-full text-left px-3 py-1.5 hover:bg-slate-800 transition ${
                    theme === t.id ? 'text-sky-400 font-semibold bg-sky-950/40' : 'text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Zen Mode Toggle */}
        <button
          onClick={onToggleZenMode}
          className={`p-1.5 rounded-lg border transition ${
            isZenMode
              ? 'bg-sky-500/10 border-sky-500/50 text-sky-400 shadow-sm shadow-sky-500/20'
              : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/60 text-slate-300 hover:text-white'
          }`}
          title={isZenMode ? "Exit Zen Mode" : "Enter Zen Mode (Hide Sidebars)"}
        >
          {isZenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        {/* AI Assistant Toggle Button */}
        <button
          onClick={onToggleAIDrawer}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition shadow-sm ${
            isAIDrawerOpen
              ? 'bg-linear-to-r from-indigo-500 to-purple-600 text-white shadow-indigo-500/30'
              : 'bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700/60'
          }`}
          title="Toggle TeXPad AI Co-pilot"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
          <span className="hidden sm:inline">AI Co-pilot</span>
        </button>
      </div>

      {/* Mac & Multi-Device Installation / Download Options Modal */}
      {showMacModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center border border-sky-500/30">
                  <Laptop className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white leading-tight">Install Desktop App & Download Options</h3>
                  <p className="text-xs text-slate-400">macOS, Windows, Linux, iOS & Android</p>
                </div>
              </div>
              <button
                onClick={() => setShowMacModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* macOS Section */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-400 font-mono text-[11px]">macOS</span>
                  <span>Install TeXPad Pro Desktop App on Mac</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px] leading-relaxed">
                  <li><strong>Safari (macOS Sonoma or later):</strong> Click <code className="text-sky-300">File → Add to Dock</code> to launch TeXPad Pro directly from your Mac Launchpad & Dock as a native app.</li>
                  <li><strong>Chrome / Brave / Edge (Mac):</strong> Click the <strong>Install App</strong> button in the top right header, or click the download icon in your browser's address bar.</li>
                  <li><strong>100% Offline:</strong> Native windowed mode, local LaTeX rendering, keyboard shortcuts, and zero internet requirement.</li>
                </ul>
              </div>

              {/* Windows & Linux Section */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-mono text-[11px]">Windows / Linux</span>
                  <span>Install Desktop App</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  In Chrome, Edge, or Brave, click <strong>"Install App"</strong> in the top bar to place TeXPad Pro on your Start Menu, Desktop, or App Launcher.
                </p>
              </div>

              {/* iOS & Android Section */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-400 font-mono text-[11px]">iOS / Android</span>
                  <span>Install Mobile App</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Tap <strong>Share → Add to Home Screen</strong> in Safari (iOS) or <strong>Menu (⋮) → Install App</strong> in Chrome (Android).
                </p>
              </div>

              {/* Quick Actions */}
              <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-800">
                {isInstallable && (
                  <button
                    onClick={async () => {
                      setShowMacModal(false);
                      await install();
                    }}
                    className="flex-1 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold transition text-center"
                  >
                    Prompt Browser Install
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowMacModal(false);
                    exportProjectToZip(project, snapshots);
                  }}
                  className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition text-center border border-slate-700"
                >
                  Download Project ZIP
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* iOS Installation Instructions Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-200">
            <h3 className="text-base font-bold text-white mb-2">Install TeXPad Pro on iPhone/iPad</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              1. Tap the <strong className="text-sky-400">Share</strong> button in Safari's bottom toolbar.<br />
              2. Scroll down and tap <strong className="text-sky-400">Add to Home Screen</strong>.<br />
              3. TeXPad will work 100% offline like a native iOS app!
            </p>
            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white py-2 text-xs font-semibold transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
