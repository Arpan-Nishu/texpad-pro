import React, { useState, useRef } from 'react';
import { WordCountHistoryChart } from './WordCountHistoryChart';
import { SyntaxThemeCustomizer } from './SyntaxThemeCustomizer';
import {
  Files,
  ListTree,
  History,
  Grid,
  Plus,
  Trash2,
  FileCode,
  FileText,
  Bookmark,
  ChevronRight,
  Clock,
  RotateCcw,
  Sparkles,
  Search,
  Hash,
  Download,
  Smartphone,
  Monitor,
  Laptop,
  CheckCircle2,
  ExternalLink,
  BarChart3,
  Settings,
  FolderOpen,
  ChevronDown,
  Filter,
  Github,
  UploadCloud,
} from 'lucide-react';
import { Project, ProjectFile, OutlineItem, VersionSnapshot, WordCountHistory, EditorTheme } from '../types';
import { LATEX_SYMBOLS, COMMON_SNIPPETS } from '../utils/latexData';
import { BibManager } from './BibManager';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { GitHubSyncPanel } from './GitHubSyncPanel';
import { getStoredGitHubConfig, commitSnapshotToGitHub } from '../utils/githubSync';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  project: Project;
  onSelectFile: (fileId: string) => void;
  onAddFile: (name: string, type: ProjectFile['type']) => void;
  onDeleteFile: (fileId: string) => void;
  outline: OutlineItem[];
  onJumpToLine: (line: number) => void;
  snapshots: VersionSnapshot[];
  onRestoreSnapshot: (snapshot: VersionSnapshot) => void;
  onInsertSnippet: (code: string) => void;
  onUpdateBib: (content: string) => void;
  wordHistory: WordCountHistory;
  theme: EditorTheme;
  onChangeTheme: (theme: EditorTheme) => void;
  isSpellCheckEnabled: boolean;
  onToggleSpellCheck: () => void;
  onImportFile?: (file: File) => void;
  onUpdateProjectFiles?: (files: ProjectFile[]) => void;
}

export function Sidebar({
  isOpen,
  onToggle,
  project,
  onSelectFile,
  onAddFile,
  onDeleteFile,
  outline,
  onJumpToLine,
  snapshots,
  onRestoreSnapshot,
  onInsertSnippet,
  onUpdateBib,
  wordHistory,
  theme,
  onChangeTheme,
  isSpellCheckEnabled,
  onToggleSpellCheck,
  onImportFile,
  onUpdateProjectFiles,
}: SidebarProps) {
  const sidebarFileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<'files' | 'outline' | 'history' | 'symbols' | 'apps' | 'bib' | 'analytics' | 'settings'>('files');
  const [newFileName, setNewFileName] = useState('');
  const [isAddingFile, setIsAddingFile] = useState(false);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [symbolCategory, setSymbolCategory] = useState<string>('all');
  const [isAutoCollapse, setIsAutoCollapse] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(expandedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedIds(next);
  };

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;

    let cleanName = newFileName.trim();
    let type: ProjectFile['type'] = 'tex';
    if (cleanName.endsWith('.bib')) type = 'bib';
    else if (cleanName.endsWith('.sty')) type = 'sty';
    else if (!cleanName.includes('.')) {
      cleanName += '.tex';
      type = 'tex';
    }

    onAddFile(cleanName, type);
    setNewFileName('');
    setIsAddingFile(false);
  };

  const filteredSymbols = LATEX_SYMBOLS.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(symbolSearch.toLowerCase()) ||
      s.command.toLowerCase().includes(symbolSearch.toLowerCase());
    const matchesCat = symbolCategory === 'all' || s.category === symbolCategory;
    return matchesSearch && matchesCat;
  });

  if (!isOpen) {
    return (
      <div className="w-12 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-3 gap-3 shrink-0 select-none">
        <button
          onClick={onToggle}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          title="Open Project Sidebar"
        >
          <Files className="w-5 h-5" />
        </button>
        <button
          onClick={() => {
            onToggle();
            setActiveTab('apps');
          }}
          className="p-2 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800 transition"
          title="Download APK / EXE / DMG Apps"
        >
          <Download className="w-5 h-5 text-sky-400" />
        </button>
      </div>
    );
  }

  return (
    <aside className="w-64 md:w-72 bg-slate-900 border-r border-slate-800 flex flex-col h-full shrink-0 select-none z-20">
      {/* Top Navigation Tabs */}
      <div className="flex items-center border-b border-slate-800 bg-slate-950/40 p-1 gap-0.5">
        <button
          onClick={() => setActiveTab('files')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'files' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Project Files"
        >
          <Files className="w-3 h-3" />
          <span>Files</span>
        </button>
        <button
          onClick={() => setActiveTab('outline')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'outline' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Document Outline"
        >
          <ListTree className="w-3 h-3" />
          <span>Outline</span>
        </button>
        <button
          onClick={() => setActiveTab('symbols')}
          className={`flex-none flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'symbols' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Math Symbols & Snippets"
        >
          <Grid className="w-3 h-3" />
          <span>Math</span>
        </button>
        <button
          onClick={() => setActiveTab('bib')}
          className={`flex-none flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'bib' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Bibliography Manager"
        >
          <Bookmark className="w-3 h-3" />
          <span>Bib</span>
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-none flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'history' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Version History"
        >
          <History className="w-3 h-3" />
          <span>History</span>
        </button>
        <button
          onClick={() => setActiveTab('apps')}
          className={`flex-none flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'apps' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Download APK / EXE / DMG"
        >
          <Download className="w-3 h-3" />
          <span>Apps</span>
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex-none flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'analytics' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Writing Analytics"
        >
          <BarChart3 className="w-3 h-3" />
          <span>Stats</span>
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`flex-none flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition ${
            activeTab === 'settings' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Editor Settings"
        >
          <Settings className="w-3 h-3" />
          <span>Setup</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-2">
        {/* 1. Files Tab */}
        {activeTab === 'files' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-2 pt-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Project Files ({project.files.length})
              </span>
              <div className="flex items-center gap-1">
                {onImportFile && (
                  <>
                    <input
                      type="file"
                      ref={sidebarFileInputRef}
                      className="hidden"
                      accept=".zip,.tex,.bib,.sty,.cls,.txt,.md,.markdown,text/*"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          onImportFile(e.target.files[0]);
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      onClick={() => sidebarFileInputRef.current?.click()}
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-amber-400 transition"
                      title="Import File (.tex, .bib, .txt) or Project (.zip)"
                    >
                      <FolderOpen className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => setIsAddingFile(true)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-sky-400 transition"
                  title="Add new blank file"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* New File Inline Form */}
            {isAddingFile && (
              <form onSubmit={handleCreateFile} className="px-2 py-1.5 bg-slate-800/80 rounded-lg border border-slate-700">
                <input
                  type="text"
                  placeholder="chapter2.tex or refs.bib"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  autoFocus
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-indigo-500"
                />
                <div className="flex justify-end gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddingFile(false)}
                    className="px-2 py-0.5 rounded text-[11px] text-slate-400 hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-2.5 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            {/* File List */}
            <div className="space-y-1">
              {project.files.map((file) => {
                const isActive = file.id === project.activeFileId;
                const isMain = file.name.toLowerCase() === 'main.tex';

                return (
                  <div
                    key={file.id}
                    onClick={() => onSelectFile(file.id)}
                    className={`group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition text-xs ${
                      isActive
                        ? 'bg-indigo-950/70 border border-indigo-700/50 text-sky-300 font-medium'
                        : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {file.type === 'tex' ? (
                        <FileCode className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-400'}`} />
                      ) : file.type === 'bib' ? (
                        <Bookmark className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate">{file.name}</span>
                      {isMain && (
                        <span className="text-[9px] uppercase tracking-wider px-1 rounded bg-slate-800 text-slate-400">
                          main
                        </span>
                      )}
                    </div>

                    {project.files.length > 1 && !isMain && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Delete ${file.name}?`)) {
                            onDeleteFile(file.id);
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 transition"
                        title="Delete file"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. Document Outline Tab */}
        {activeTab === 'outline' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-2 pt-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Document Structure
              </span>
              <button
                onClick={() => setIsAutoCollapse(!isAutoCollapse)}
                className={`p-1 rounded transition-colors ${
                  isAutoCollapse ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'
                }`}
                title={isAutoCollapse ? 'Disable Auto-collapse' : 'Enable Auto-collapse (focus mode)'}
              >
                <Filter className="w-3.5 h-3.5" />
              </button>
            </div>

            {outline.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                No sections found in current file.<br />
                Add <code className="text-slate-400 font-mono">\section{`{...}`}</code> to see outline.
              </div>
            ) : (
              <div className="space-y-0.5">
                {outline.map((item, index) => {
                  // Determine if item is visible
                  let isVisible = true;
                  if (isAutoCollapse) {
                    // It's visible if it's level 1 OR if all its ancestors are expanded
                    // For simplicity in a flat list: find ancestors by scanning backwards
                    let currentLevel = item.level;
                    for (let i = index - 1; i >= 0; i--) {
                      if (outline[i].level < currentLevel) {
                        // This is an ancestor
                        if (!expandedIds.has(outline[i].id)) {
                          isVisible = false;
                          break;
                        }
                        currentLevel = outline[i].level;
                      }
                    }
                  }

                  if (!isVisible) return null;

                  const hasChildren = index < outline.length - 1 && outline[index + 1].level > item.level;
                  const isExpanded = expandedIds.has(item.id);

                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onJumpToLine(item.line);
                        if (isAutoCollapse && item.level === 1) {
                          // Accordion behavior: close all other level 1 sections
                          const next = new Set<string>();
                          next.add(item.id);
                          setExpandedIds(next);
                        } else if (isAutoCollapse && hasChildren) {
                          // Just ensure current is expanded
                          const next = new Set(expandedIds);
                          next.add(item.id);
                          setExpandedIds(next);
                        }
                      }}
                      className={`w-full text-left px-2 py-1.5 rounded hover:bg-slate-800 transition text-xs flex items-center gap-1.5 hover:text-white ${
                        item.level === 1 ? 'text-slate-200 font-semibold' : 'text-slate-400'
                      }`}
                      style={{ paddingLeft: `${(item.level - 1) * 12 + 8}px` }}
                    >
                      {hasChildren ? (
                        <div 
                          onClick={(e) => toggleExpand(item.id, e)}
                          className="p-0.5 rounded hover:bg-slate-700 transition-colors shrink-0"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3 h-3 text-indigo-400" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-slate-500" />
                          )}
                        </div>
                      ) : (
                        <ChevronRight className="w-3 h-3 text-slate-600 shrink-0 opacity-40" />
                      )}
                      <span className="truncate">{item.title}</span>
                      <span className="ml-auto text-[10px] text-slate-600 font-mono">L{item.line}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. Math Symbols & Snippets Tab */}
        {activeTab === 'symbols' && (
          <div className="space-y-3">
            {/* Search */}
            <div className="relative px-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search symbol (e.g. alpha, sum)..."
                value={symbolSearch}
                onChange={(e) => setSymbolSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-2 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-indigo-500"
              />
            </div>

            {/* Category pills */}
            <div className="flex gap-1 overflow-x-auto px-1 pb-1">
              {['all', 'greek', 'operators', 'relations', 'arrows', 'calculus'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSymbolCategory(cat)}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider capitalize whitespace-nowrap transition ${
                    symbolCategory === cat
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Quick Symbols Grid */}
            <div className="grid grid-cols-5 gap-1 px-1">
              {filteredSymbols.slice(0, 50).map((sym) => (
                <button
                  key={sym.command}
                  onClick={() => onInsertSnippet(sym.command)}
                  className="h-9 rounded bg-slate-800/80 hover:bg-indigo-600 hover:text-white flex flex-col items-center justify-center transition border border-slate-700/50 group"
                  title={`${sym.command} (${sym.name})`}
                >
                  <span className="text-sm font-serif">{sym.symbol}</span>
                </button>
              ))}
            </div>

            {/* Standard LaTeX Snippets */}
            <div className="pt-2 border-t border-slate-800 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
                Common Snippets
              </span>
              <div className="space-y-1">
                {COMMON_SNIPPETS.slice(0, 6).map((snip) => (
                  <button
                    key={snip.id}
                    onClick={() => onInsertSnippet(snip.code)}
                    className="w-full text-left px-2 py-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-800 transition text-xs border border-slate-700/40 flex items-center justify-between group"
                  >
                    <div>
                      <div className="font-medium text-slate-200 group-hover:text-sky-300">{snip.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{snip.prefix}</div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-2">
            <div className="px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Revision Snapshots ({snapshots.length})
            </div>

            {snapshots.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                No snapshots saved yet.<br />
                Snapshots are automatically recorded as you edit or can be manually labeled.
              </div>
            ) : (
              <div className="space-y-1.5">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="p-2.5 rounded-lg bg-slate-800/70 border border-slate-700/60 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-200">{snap.label || 'Auto-save snapshot'}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(snap.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate font-mono">{snap.fileName}</div>
                    <div className="pt-1 flex items-center justify-end gap-1.5">
                      <button
                        onClick={async () => {
                          const ghConfig = getStoredGitHubConfig();
                          if (!ghConfig.token || !ghConfig.repo) {
                            alert('Please configure your GitHub account in the Settings tab first.');
                            setActiveTab('settings');
                            return;
                          }
                          try {
                            const res = await commitSnapshotToGitHub(ghConfig, project, snap);
                            alert(`Snapshot "${snap.label || 'Checkpoint'}" committed to GitHub!\n${res.commitUrl}`);
                          } catch (err: any) {
                            alert(`GitHub commit failed: ${err.message}`);
                          }
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-medium transition"
                        title="Commit this version directly to GitHub"
                      >
                        <UploadCloud className="w-2.5 h-2.5 text-indigo-400" />
                        <span>Git Commit</span>
                      </button>
                      <button
                        onClick={() => onRestoreSnapshot(snap)}
                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-700 hover:bg-indigo-600 text-slate-200 hover:text-white text-[10px] font-medium transition"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>Restore</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. Apps & Platform Downloads (APK, EXE, DMG) */}
        {activeTab === 'apps' && (
          <div className="space-y-3 p-1">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" />
              <span>Native & Desktop Downloads</span>
            </div>
            <p className="text-[11px] text-slate-400 px-1 leading-relaxed">
              Install TeXPad Pro locally on Android, Windows, or macOS for 100% offline document editing.
            </p>

            {/* Android (.APK / WebAPK) Card */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Android (.APK / WebAPK)</h4>
                    <span className="text-[10px] text-slate-400 font-mono">v2.4 • Android 8.0+</span>
                  </div>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 text-[9px] font-bold uppercase tracking-wider">
                  Mobile
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Native Android home screen app with edge-to-edge layout and mobile math quick ribbon.
              </p>
              <div className="flex flex-col gap-1.5 pt-1">
                {isInstallable && (
                  <button
                    onClick={install}
                    className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install Native WebAPK</span>
                  </button>
                )}
                <a
                  href="/downloads/TeXPad-Android.zip"
                  download="TeXPad-Android.zip"
                  className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Download Android Package (.zip)</span>
                </a>
              </div>
            </div>

            {/* Windows (.EXE / .BAT) Card */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
                    <Monitor className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Windows (.EXE / .BAT)</h4>
                    <span className="text-[10px] text-slate-400 font-mono">v2.4 • Windows 10/11</span>
                  </div>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 text-[9px] font-bold uppercase tracking-wider">
                  Desktop
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Standalone portable package with <code className="text-sky-300">Start TeXPad.bat</code> runner and native desktop window.
              </p>
              <div className="flex flex-col gap-1.5 pt-1">
                <a
                  href="/downloads/TeXPad-Windows-Setup.zip"
                  download="TeXPad-Windows-Setup.zip"
                  className="w-full py-1.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Windows Setup (.zip / .exe)</span>
                </a>
                {isInstallable && (
                  <button
                    onClick={install}
                    className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition"
                  >
                    <Laptop className="w-3.5 h-3.5 text-sky-400" />
                    <span>Install as Windows Desktop App</span>
                  </button>
                )}
              </div>
            </div>

            {/* macOS (.DMG / .command) Card */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20">
                    <Laptop className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">macOS (.DMG / .command)</h4>
                    <span className="text-[10px] text-slate-400 font-mono">v2.4 • macOS 11+</span>
                  </div>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 text-[9px] font-bold uppercase tracking-wider">
                  Mac
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                macOS App package with <code className="text-purple-300">Start TeXPad.command</code> and zero-configuration launcher.
              </p>
              <div className="flex flex-col gap-1.5 pt-1">
                <a
                  href="/downloads/TeXPad-macOS.zip"
                  download="TeXPad-macOS.zip"
                  className="w-full py-1.5 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download macOS Package (.zip / .dmg)</span>
                </a>
              </div>
            </div>

            {/* Offline Features Pill */}
            <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700 text-[11px] text-slate-300 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>100% Offline Standalone</span>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                All downloaded packages run completely offline without an internet connection or cloud dependency.
              </p>
            </div>
          </div>
        )}

        {/* 6. Analytics Tab */}
        {activeTab === 'analytics' && (
          <div className="h-full flex flex-col space-y-4">
            <div className="px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Writing Statistics
            </div>
            <div className="flex-1">
              <WordCountHistoryChart history={wordHistory} />
            </div>
            <div className="p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/10 text-[11px] text-slate-400 leading-relaxed">
              <p className="font-semibold text-indigo-300 mb-1">Consistency is key</p>
              Your word count is recorded automatically at the end of each session. Aim for a daily streak!
            </div>
          </div>
        )}

        {/* 7. Settings Tab */}
        {activeTab === 'settings' && (
          <div className="h-full flex flex-col space-y-4">
            <div className="px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Editor Preferences
            </div>
            <div className="flex-1 overflow-y-auto px-1">
              <SyntaxThemeCustomizer currentTheme={theme} onThemeChange={onChangeTheme} />
              
              {/* Spell Check Global Toggle */}
              <div className="mt-6 pt-4 border-t border-slate-800">
                <div className="flex items-center justify-between px-1 mb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    <h3 className="text-[11px] font-bold text-slate-100 uppercase tracking-widest">
                      Quality Control
                    </h3>
                  </div>
                </div>
                
                <button
                  onClick={onToggleSpellCheck}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all duration-200 ${
                    isSpellCheckEnabled
                      ? 'bg-indigo-600/10 border-indigo-500 shadow-sm'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-col text-left">
                    <span className={`text-xs font-bold ${isSpellCheckEnabled ? 'text-indigo-300' : 'text-slate-200'}`}>
                      Spell Check (BETA)
                    </span>
                    <span className="text-[10px] text-slate-500 mt-0.5">
                      Underline common typos in English & LaTeX
                    </span>
                  </div>
                  <div className={`w-10 h-5 rounded-full relative transition-colors duration-200 ${isSpellCheckEnabled ? 'bg-indigo-500' : 'bg-slate-700'}`}>
                    <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all duration-200 ${isSpellCheckEnabled ? 'right-1' : 'left-1'}`} />
                  </div>
                </button>
              </div>

              {/* GitHub Sync & Version Control Section */}
              <div className="mt-6 pt-4 border-t border-slate-800">
                <div className="flex items-center justify-between px-1 mb-3">
                  <div className="flex items-center gap-2">
                    <Github className="w-4 h-4 text-indigo-400" />
                    <h3 className="text-[11px] font-bold text-slate-100 uppercase tracking-widest">
                      GitHub Sync & Versions
                    </h3>
                  </div>
                </div>
                <GitHubSyncPanel
                  project={project}
                  snapshots={snapshots}
                  onUpdateProjectFiles={onUpdateProjectFiles}
                  compact={true}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
