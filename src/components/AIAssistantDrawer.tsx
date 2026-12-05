import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Wrench,
  Wand2,
  CheckCheck,
  Camera,
  MessageSquare,
  Settings,
  X,
  Play,
  Copy,
  Check,
  ArrowRight,
  RefreshCw,
  Sliders,
  AlertCircle,
  FileCode,
  Send,
  Upload,
  GitBranch,
  Github,
  UploadCloud,
  DownloadCloud,
  Key,
  Lock,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Search,
  Book,
  HelpCircle,
  Timer,
  Trophy,
  Share2,
  Users,
  Sigma,
  Library,
  Plus,
  Trash2,
  Edit2,
  Save,
} from 'lucide-react';
import { AISettings, CompileDiagnostic, Project, ProjectFile, VersionSnapshot } from '../types';
import {
  GitHubConfig,
  GitHubUser,
  getStoredGitHubConfig,
  saveStoredGitHubConfig,
  verifyGitHubToken,
  verifyGitHubRepo,
  pushProjectToGitHub,
  pullProjectFromGitHub,
} from '../utils/githubSync';
import { LATEX_SYMBOLS, COMMON_SNIPPETS } from '../utils/latexData';
import { MATH_SHORTCUTS } from '../utils/mathShortcutsData';
import { parseBibtex, stringifyBibtex } from '../utils/bibtexParser';
import { GitHubSyncPanel } from './GitHubSyncPanel';
import katex from 'katex';

interface AIAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  latexCode: string;
  diagnostics: CompileDiagnostic[];
  onApplyFix: (newLatex: string) => void;
  onInsertSnippet: (snippet: string) => void;
  aiSettings: AISettings;
  onSaveAISettings: (settings: AISettings) => void;
  isOnline: boolean;
  project?: Project | null;
  snapshots?: VersionSnapshot[];
  onUpdateProjectFiles?: (files: ProjectFile[]) => void;
  focusHistory: any[];
  currentFocusSession: {
    isActive: boolean;
    timeLeft: number;
    duration: number;
    type: 'work' | 'break';
  };
  syncSettings: { enabled: boolean; roomId: string; userName: string };
  onUpdateSyncSettings: (settings: { enabled: boolean; roomId: string; userName: string }) => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const AIAssistantDrawer: React.FC<AIAssistantDrawerProps> = ({
  isOpen,
  onClose,
  latexCode,
  diagnostics,
  onApplyFix,
  onInsertSnippet,
  aiSettings,
  onSaveAISettings,
  isOnline,
  project,
  snapshots = [],
  onUpdateProjectFiles,
  focusHistory,
  currentFocusSession,
  syncSettings,
  onUpdateSyncSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'fix' | 'generate' | 'polish' | 'ocr' | 'chat' | 'github' | 'cheat_sheet' | 'focus' | 'sync' | 'math_shortcuts' | 'bib' | 'settings'>('fix');

  // Fix state
  const [isFixing, setIsFixing] = useState(false);
  const [fixResult, setFixResult] = useState<{ summary: string; fixedLatex: string; changes?: any[] } | null>(null);
  const [fixError, setFixError] = useState<string | null>(null);

  // Generator state
  const [genPrompt, setGenPrompt] = useState('');
  const [genType, setGenType] = useState<'formula' | 'table' | 'tikz' | 'bibtex' | 'general'>('formula');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genResult, setGenResult] = useState<{ latex: string; explanation?: string } | null>(null);

  // Polish state
  const [polishMode, setPolishMode] = useState<'academic' | 'concise' | 'grammar' | 'expand'>('academic');
  const [isPolishing, setIsPolishing] = useState(false);
  const [polishResult, setPolishResult] = useState<{ improved: string; diffSummary?: string } | null>(null);

  // OCR state
  const [ocrImage, setOcrImage] = useState<string | null>(null);
  const [isOcrProcessing, setIsOcrProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState<{ latex: string; description?: string } | null>(null);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Hello! I am TeXPad AI. I can generate complex mathematical formulas, format tables, write TikZ diagrams, or fix compile errors. What would you like to build?',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Settings state
  const [tempSettings, setTempSettings] = useState<AISettings>(aiSettings);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // GitHub State
  const [ghConfig, setGhConfig] = useState<GitHubConfig>(() => getStoredGitHubConfig());
  const [showToken, setShowToken] = useState(false);
  const [ghUser, setGhUser] = useState<GitHubUser | null>(null);
  const [repoMeta, setRepoMeta] = useState<{ defaultBranch: string; isPrivate: boolean } | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifySuccess, setVerifySuccess] = useState<string | null>(null);

  const [commitMsg, setCommitMsg] = useState('Update LaTeX document from TeXPad Pro');
  const [isPushing, setIsPushing] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [syncCommitUrl, setSyncCommitUrl] = useState<string | null>(null);

  // Cheat Sheet state
  const [cheatSearch, setCheatSearch] = useState('');
  const [cheatCategory, setCheatCategory] = useState<string>('all');

  const filteredCheatSymbols = useMemo(() => {
    return LATEX_SYMBOLS.filter(s => {
      const matchSearch = !cheatSearch || 
        s.command.toLowerCase().includes(cheatSearch.toLowerCase()) || 
        s.name.toLowerCase().includes(cheatSearch.toLowerCase());
      const matchCat = cheatCategory === 'all' || s.category === cheatCategory;
      return matchSearch && matchCat;
    });
  }, [cheatSearch, cheatCategory]);

  const filteredCheatSnippets = useMemo(() => {
    return COMMON_SNIPPETS.filter(s => {
      return !cheatSearch || 
        s.name.toLowerCase().includes(cheatSearch.toLowerCase()) || 
        s.description.toLowerCase().includes(cheatSearch.toLowerCase()) ||
        s.code.toLowerCase().includes(cheatSearch.toLowerCase());
    });
  }, [cheatSearch]);

  // Bibliography State
  const [bibSearch, setBibSearch] = useState('');
  const [editingBibEntry, setEditingBibEntry] = useState<any | null>(null);
  const [isAddingBib, setIsAddingBib] = useState(false);

  const bibFile = useMemo(() => {
    return project?.files.find(f => f.type === 'bib');
  }, [project]);

  const bibEntries = useMemo(() => {
    if (!bibFile) return [];
    return parseBibtex(bibFile.content);
  }, [bibFile?.content]);

  const filteredBibEntries = useMemo(() => {
    if (!bibSearch.trim()) return bibEntries;
    const s = bibSearch.toLowerCase();
    return bibEntries.filter(e => 
      e.citeKey.toLowerCase().includes(s) || 
      e.title.toLowerCase().includes(s) || 
      e.author.toLowerCase().includes(s)
    );
  }, [bibEntries, bibSearch]);

  const handleSaveBib = (entries: any[]) => {
    if (!project || !onUpdateProjectFiles || !bibFile) return;
    const newContent = stringifyBibtex(entries);
    const newFiles = project.files.map(f => 
      f.id === bibFile.id ? { ...f, content: newContent, updatedAt: Date.now() } : f
    );
    onUpdateProjectFiles(newFiles);
  };

  const handleAddBibEntry = (entry: any) => {
    const newEntries = [...bibEntries, { ...entry, id: `bib_${Date.now()}` }];
    handleSaveBib(newEntries);
    setIsAddingBib(false);
  };

  const handleUpdateBibEntry = (entry: any) => {
    const newEntries = bibEntries.map(e => e.id === entry.id ? entry : e);
    handleSaveBib(newEntries);
    setEditingBibEntry(null);
  };

  const handleDeleteBibEntry = (id: string) => {
    if (!confirm('Are you sure you want to delete this bibliography entry?')) return;
    const newEntries = bibEntries.filter(e => e.id !== id);
    handleSaveBib(newEntries);
  };

  // Math Shortcuts State
  const [mathSearch, setMathSearch] = useState('');
  const [mathCategory, setMathCategory] = useState<string>('all');
  const [recentlyInsertedCode, setRecentlyInsertedCode] = useState<string | null>(null);

  const handleInsertMath = (code: string, name: string) => {
    onInsertSnippet(code);
    setRecentlyInsertedCode(name);
    setTimeout(() => {
      setRecentlyInsertedCode(null);
    }, 1500);
  };

  if (!isOpen) return null;

  // 1. Run AI Fix / Heuristic Fix
  const handleRunFix = async () => {
    setIsFixing(true);
    setFixError(null);
    setFixResult(null);

    if (!isOnline && aiSettings.mode !== 'local_ollama') {
      setTimeout(() => {
        let fixed = latexCode;
        const changes = [];

        if (fixed.includes('\\begin{document}') && !fixed.includes('\\end{document}')) {
          fixed += '\n\\end{document}';
          changes.push('Added missing \\end{document}');
        }
        if (fixed.includes('\\begin{equation}') && !fixed.includes('\\end{equation}')) {
          fixed = fixed.replace('\\begin{equation}', '\\begin{equation}\n') + '\n\\end{equation}';
          changes.push('Closed unclosed equation environment');
        }

        setFixResult({
          summary: 'Fixed offline using heuristic rule engine',
          fixedLatex: fixed,
          changes,
        });
        setIsFixing(false);
      }, 300);
      return;
    }

    try {
      if (aiSettings.mode === 'local_ollama') {
        const ollamaRes = await fetch(`${aiSettings.ollamaEndpoint}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: aiSettings.ollamaModel,
            prompt: `Fix this LaTeX document based on these errors: ${JSON.stringify(diagnostics)}. Return ONLY the corrected code.\n\n${latexCode}`,
            stream: false,
          }),
        });
        const data = await ollamaRes.json();
        setFixResult({
          summary: `Fixed via local Ollama (${aiSettings.ollamaModel})`,
          fixedLatex: data.response || latexCode,
        });
      } else {
        const res = await fetch('/api/ai/fix-errors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            latex: latexCode,
            errors: diagnostics,
          }),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        setFixResult(data);
      }
    } catch (err: any) {
      setFixError(err.message || 'Error communicating with AI service.');
    } finally {
      setIsFixing(false);
    }
  };

  // 2. Generate LaTeX code
  const handleGenerate = async () => {
    if (!genPrompt.trim()) return;
    setIsGenerating(true);
    setGenResult(null);

    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: genPrompt,
          type: genType,
          currentLatex: latexCode.slice(0, 3000),
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setGenResult(data);
    } catch (err: any) {
      alert(err.message || 'Generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  // 3. Polish LaTeX text
  const handlePolish = async () => {
    setIsPolishing(true);
    setPolishResult(null);

    try {
      const res = await fetch('/api/ai/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: latexCode.slice(0, 6000),
          mode: polishMode,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setPolishResult(data);
    } catch (err: any) {
      alert(err.message || 'Polish failed.');
    } finally {
      setIsPolishing(false);
    }
  };

  // 4. Image to LaTeX OCR
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setOcrImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRunOCR = async () => {
    if (!ocrImage) return;
    setIsOcrProcessing(true);
    setOcrResult(null);

    try {
      const res = await fetch('/api/ai/image-to-latex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: ocrImage }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setOcrResult(data);
    } catch (err: any) {
      alert(err.message || 'OCR failed.');
    } finally {
      setIsOcrProcessing(false);
    }
  };

  // 5. Chat assistant
  const handleSendChat = async () => {
    if (!chatInput.trim() || isChatLoading) return;

    const userMsg = chatInput.trim();
    setChatInput('');
    const newHistory: ChatMessage[] = [...chatMessages, { role: 'user', content: userMsg }];
    setChatMessages(newHistory);
    setIsChatLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newHistory,
          documentContext: latexCode.slice(0, 5000),
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setChatMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${err.message || 'Could not fetch response.'}` },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // GitHub Actions
  const handleVerifyGitHub = async () => {
    if (!ghConfig.token.trim()) {
      setVerifyError('Personal Access Token is required.');
      return;
    }
    setIsVerifying(true);
    setVerifyError(null);
    setVerifySuccess(null);

    try {
      const user = await verifyGitHubToken(ghConfig.token.trim());
      setGhUser(user);

      if (ghConfig.repo.trim()) {
        const meta = await verifyGitHubRepo(ghConfig);
        setRepoMeta(meta);
        setVerifySuccess(`Connected as ${user.login} (${meta.isPrivate ? 'Private' : 'Public'} repo: ${ghConfig.repo})`);
      } else {
        setVerifySuccess(`Token authenticated as ${user.login}. Please enter repository name.`);
      }

      saveStoredGitHubConfig(ghConfig);
    } catch (err: any) {
      setVerifyError(err.message || 'Verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePushGitHub = async () => {
    if (!project) {
      alert('No active project found.');
      return;
    }
    if (!ghConfig.token || !ghConfig.repo) {
      alert('Please configure token and repository name first.');
      return;
    }

    setIsPushing(true);
    setSyncStatus('Connecting to GitHub...');
    setSyncCommitUrl(null);

    try {
      saveStoredGitHubConfig(ghConfig);
      const res = await pushProjectToGitHub(ghConfig, project, commitMsg, (msg) => setSyncStatus(msg));
      setSyncStatus(`Successfully pushed ${res.totalPushed} file(s) to ${ghConfig.repo} (${ghConfig.branch})`);
      setSyncCommitUrl(res.commitUrl);
    } catch (err: any) {
      setSyncStatus(`Push failed: ${err.message}`);
    } finally {
      setIsPushing(false);
    }
  };

  const handlePullGitHub = async () => {
    if (!ghConfig.token || !ghConfig.repo) {
      alert('Please configure token and repository name first.');
      return;
    }
    if (!onUpdateProjectFiles) {
      alert('Project file update handler unavailable.');
      return;
    }

    const confirmPull = window.confirm(
      `Are you sure you want to pull files from ${ghConfig.repo} (${ghConfig.branch})? Local project files with matching names will be overwritten.`
    );
    if (!confirmPull) return;

    setIsPulling(true);
    setSyncStatus('Fetching repository files...');

    try {
      saveStoredGitHubConfig(ghConfig);
      const pulledFiles = await pullProjectFromGitHub(ghConfig, (msg) => setSyncStatus(msg));
      onUpdateProjectFiles(pulledFiles);
      setSyncStatus(`Successfully pulled ${pulledFiles.length} file(s) from GitHub!`);
    } catch (err: any) {
      setSyncStatus(`Pull failed: ${err.message}`);
    } finally {
      setIsPulling(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-[450px] md:w-[480px] bg-slate-900 border-l border-slate-800 shadow-2xl flex flex-col z-50 animate-in slide-in-from-right duration-200 select-none">
      {/* Header */}
      <div className="h-14 border-b border-slate-800 px-4 flex items-center justify-between bg-slate-950/60 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-linear-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-xs">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <span>TeXPad AI Co-pilot</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {aiSettings.mode === 'cloud' ? 'Cloud Gemini' : aiSettings.mode === 'local_ollama' ? 'Local Ollama' : 'Offline Rules'}
              </span>
            </h2>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center border-b border-slate-800 bg-slate-950/40 px-2 py-1 gap-1 overflow-x-auto shrink-0">
        {[
          { id: 'fix', label: 'Fix Errors', icon: Wrench },
          { id: 'generate', label: 'Generator', icon: Wand2 },
          { id: 'polish', label: 'Polish', icon: CheckCheck },
          { id: 'ocr', label: 'Image to LaTeX', icon: Camera },
          { id: 'chat', label: 'Chat', icon: MessageSquare },
          { id: 'github', label: 'GitHub Sync', icon: Github },
          { id: 'cheat_sheet', label: 'Cheat Sheet', icon: Book },
          { id: 'focus', label: 'Focus', icon: Timer },
          { id: 'sync', label: 'Sync', icon: Share2 },
          { id: 'math_shortcuts', label: 'Math Shortcuts', icon: Sigma },
          { id: 'bib', label: 'Bibliography', icon: Library },
          { id: 'settings', label: 'Settings', icon: Sliders },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Container */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* 1. Fix Tab */}
        {activeTab === 'fix' && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">Active Diagnostics</span>
                <span className="text-slate-500 font-mono">{diagnostics.length} issues</span>
              </div>

              {diagnostics.length === 0 ? (
                <div className="text-xs text-emerald-400 flex items-center gap-1.5 py-1">
                  <CheckCheck className="w-4 h-4" />
                  <span>No syntax errors detected! Ready to compile.</span>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {diagnostics.map((d, i) => (
                    <div key={i} className="text-[11px] p-2 rounded bg-slate-900 border border-slate-800 text-slate-300">
                      <span className="text-amber-400 font-mono font-bold mr-1">L{d.line}:</span>
                      {d.message}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={handleRunFix}
              disabled={isFixing}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isFixing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Analyzing LaTeX Source...</span>
                </>
              ) : (
                <>
                  <Wrench className="w-4 h-4" />
                  <span>Auto-Fix LaTeX Errors</span>
                </>
              )}
            </button>

            {fixError && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/80 text-rose-300 text-xs">
                {fixError}
              </div>
            )}

            {fixResult && (
              <div className="space-y-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800 animate-in fade-in duration-150">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400">{fixResult.summary}</span>
                  <button
                    onClick={() => onApplyFix(fixResult.fixedLatex)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Apply Fix</span>
                  </button>
                </div>

                {fixResult.changes && fixResult.changes.length > 0 && (
                  <ul className="text-[11px] text-slate-400 space-y-1 list-disc pl-4">
                    {fixResult.changes.map((c: string, idx: number) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                )}

                <pre className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-48">
                  {fixResult.fixedLatex}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* 2. Generator Tab */}
        {activeTab === 'generate' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300 block">Generator Category</label>
              <div className="grid grid-cols-3 gap-1.5 text-xs">
                {[
                  { id: 'formula', label: 'Formula' },
                  { id: 'table', label: 'Table' },
                  { id: 'tikz', label: 'TikZ Graph' },
                  { id: 'bibtex', label: 'BibTeX' },
                  { id: 'general', label: 'Custom' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setGenType(t.id as any)}
                    className={`py-1.5 px-2 rounded-lg border text-center transition ${
                      genType === t.id
                        ? 'bg-indigo-600 border-indigo-500 text-white font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Prompt / Description</label>
              <textarea
                rows={3}
                value={genPrompt}
                onChange={(e) => setGenPrompt(e.target.value)}
                placeholder="e.g. A 3x3 matrix with eigenvalues, or a neural network diagram in TikZ..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition"
              />
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !genPrompt.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Generating Code...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Generate Snippet</span>
                </>
              )}
            </button>

            {genResult && (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400">Generated Code</span>
                  <button
                    onClick={() => onInsertSnippet(genResult.latex)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition"
                  >
                    Insert at Cursor
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto max-h-48">
                  {genResult.latex}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* 3. Polish Tab */}
        {activeTab === 'polish' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { id: 'academic', label: 'Academic Tone' },
                { id: 'concise', label: 'Make Concise' },
                { id: 'grammar', label: 'Fix Grammar' },
                { id: 'expand', label: 'Expand Content' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setPolishMode(m.id as any)}
                  className={`py-2 px-3 rounded-xl border text-left transition ${
                    polishMode === m.id
                      ? 'bg-indigo-600 border-indigo-500 text-white font-semibold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              onClick={handlePolish}
              disabled={isPolishing}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isPolishing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Polishing Text...</span>
                </>
              ) : (
                <>
                  <CheckCheck className="w-4 h-4" />
                  <span>Polish LaTeX Document</span>
                </>
              )}
            </button>

            {polishResult && (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400">Polished Result</span>
                  <button
                    onClick={() => onApplyFix(polishResult.improved)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition"
                  >
                    Replace Document
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-200 overflow-x-auto max-h-56">
                  {polishResult.improved}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* 4. OCR Tab */}
        {activeTab === 'ocr' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border-2 border-dashed border-slate-800 bg-slate-950/60 text-center space-y-3">
              {ocrImage ? (
                <div className="space-y-2">
                  <img src={ocrImage} alt="Uploaded math" className="max-h-40 mx-auto rounded-lg border border-slate-800" />
                  <button
                    onClick={() => setOcrImage(null)}
                    className="text-xs text-rose-400 hover:underline"
                  >
                    Remove Image
                  </button>
                </div>
              ) : (
                <label className="cursor-pointer block space-y-2">
                  <Upload className="w-8 h-8 mx-auto text-slate-500" />
                  <div className="text-xs font-semibold text-slate-300">Upload Image of Math / Equation</div>
                  <div className="text-[11px] text-slate-500">Supports PNG, JPG, WebP</div>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              )}
            </div>

            <button
              onClick={handleRunOCR}
              disabled={isOcrProcessing || !ocrImage}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isOcrProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Extracting Math via Vision AI...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Convert Image to LaTeX</span>
                </>
              )}
            </button>

            {ocrResult && (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400">Extracted Formula</span>
                  <button
                    onClick={() => onInsertSnippet(ocrResult.latex)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition"
                  >
                    Insert at Cursor
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto">
                  {ocrResult.latex}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* 5. Chat Tab */}
        {activeTab === 'chat' && (
          <div className="flex flex-col h-[460px]">
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {chatMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-2xl text-xs leading-relaxed max-w-[88%] ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white ml-auto rounded-tr-xs'
                      : 'bg-slate-950 border border-slate-800 text-slate-200 mr-auto rounded-tl-xs'
                  }`}
                >
                  {msg.content}
                </div>
              ))}
              {isChatLoading && (
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-slate-400 text-xs flex items-center gap-2 w-fit">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                  <span>TeXPad AI is thinking...</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center gap-2 mt-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                placeholder="Ask TeXPad AI anything about LaTeX..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500"
              />
              <button
                onClick={handleSendChat}
                disabled={!chatInput.trim() || isChatLoading}
                className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 6. GitHub Integration Tab */}
        {activeTab === 'github' && (
          <GitHubSyncPanel
            project={project}
            snapshots={snapshots}
            onUpdateProjectFiles={onUpdateProjectFiles}
          />
        )}

        {/* 7. Cheat Sheet Tab */}
        {activeTab === 'cheat_sheet' && (
          <div className="space-y-4 text-xs h-full flex flex-col">
            <div className="space-y-3 bg-slate-950/40 p-3 rounded-xl border border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={cheatSearch}
                  onChange={(e) => setCheatSearch(e.target.value)}
                  placeholder="Search commands, symbols, snippets..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 focus:outline-hidden focus:border-indigo-500 transition"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'snippets', label: 'Snippets' },
                  { id: 'greek', label: 'Greek' },
                  { id: 'operators', label: 'Math Ops' },
                  { id: 'calculus', label: 'Calculus' },
                  { id: 'logic', label: 'Logic' },
                  { id: 'arrows', label: 'Arrows' },
                ].map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setCheatCategory(cat.id)}
                    className={`px-2 py-0.5 rounded-md font-medium whitespace-nowrap transition shrink-0 ${
                      cheatCategory === cat.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {/* Common Snippets Section */}
              {(cheatCategory === 'all' || cheatCategory === 'snippets') && filteredCheatSnippets.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">
                    <FileCode className="w-3 h-3" />
                    <span>Layout & Structure Snippets</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {filteredCheatSnippets.map(snippet => (
                      <button
                        key={snippet.id}
                        onClick={() => onInsertSnippet(snippet.code)}
                        className="group text-left p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/40 transition active:scale-[0.98]"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-slate-200 group-hover:text-indigo-300">{snippet.name}</span>
                          <kbd className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 group-hover:text-indigo-400">
                            {snippet.prefix}
                          </kbd>
                        </div>
                        <p className="text-[10px] text-slate-500 line-clamp-1">{snippet.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Math Symbols Grid */}
              {cheatCategory !== 'snippets' && filteredCheatSymbols.length > 0 && (
                <div className="space-y-2 pb-4">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-widest pl-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Math Symbols & Greek</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {filteredCheatSymbols.map((symbol, idx) => {
                      let rendered = symbol.symbol;
                      try {
                        rendered = katex.renderToString(symbol.command, { throwOnError: false });
                      } catch(e) {}

                      return (
                        <button
                          key={idx}
                          onClick={() => onInsertSnippet(symbol.command)}
                          className="flex flex-col items-center justify-center p-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/40 transition group active:scale-95"
                          title={symbol.name}
                        >
                          <div 
                            className="text-lg text-slate-200 group-hover:text-white transition-transform group-hover:scale-110 mb-1 h-6 flex items-center"
                            dangerouslySetInnerHTML={{ __html: rendered }}
                          />
                          <span className="text-[9px] text-slate-500 group-hover:text-slate-300 truncate w-full text-center">
                            {symbol.command}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredCheatSnippets.length === 0 && filteredCheatSymbols.length === 0 && (
                <div className="py-12 text-center space-y-3 opacity-60">
                  <HelpCircle className="w-8 h-8 mx-auto text-slate-600" />
                  <p className="text-slate-400">No matching commands or snippets found.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 8. Settings Tab */}
        {activeTab === 'settings' && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <span className="font-bold text-slate-200 block border-b border-slate-800 pb-2">AI Execution Mode</span>

              <div className="space-y-2">
                {[
                  { id: 'cloud', title: 'Cloud Gemini AI', desc: 'Fast, state-of-the-art vision & text generation' },
                  { id: 'local_ollama', title: 'Local Ollama Server', desc: 'Run qwen2.5-coder locally via http://localhost:11434' },
                  { id: 'offline_rules', title: 'Offline Rules Engine', desc: 'Pure client-side regex rule engine (100% offline)' },
                ].map((m) => (
                  <label
                    key={m.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                      tempSettings.mode === m.id
                        ? 'bg-indigo-950/60 border-indigo-600 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="ai_mode"
                      checked={tempSettings.mode === m.id}
                      onChange={() => setTempSettings({ ...tempSettings, mode: m.id as any })}
                      className="mt-0.5 text-indigo-600"
                    />
                    <div>
                      <div className="font-semibold">{m.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                    </div>
                  </label>
                ))}
              </div>

              {tempSettings.mode === 'local_ollama' && (
                <div className="space-y-2 pt-2 border-t border-slate-700">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Ollama Endpoint URL
                    </label>
                    <input
                      type="text"
                      value={tempSettings.ollamaEndpoint}
                      onChange={(e) => setTempSettings({ ...tempSettings, ollamaEndpoint: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      placeholder="http://localhost:11434"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Model Name
                    </label>
                    <input
                      type="text"
                      value={tempSettings.ollamaModel}
                      onChange={(e) => setTempSettings({ ...tempSettings, ollamaModel: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white"
                      placeholder="qwen2.5-coder:7b"
                    />
                  </div>
                </div>
              )}

              <button
                onClick={() => onSaveAISettings(tempSettings)}
                className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-xs transition"
              >
                Save AI Settings
              </button>
            </div>

            {/* GitHub Sync Section in Settings */}
            <div className="pt-2">
              <GitHubSyncPanel
                project={project}
                snapshots={snapshots}
                onUpdateProjectFiles={onUpdateProjectFiles}
              />
            </div>
          </div>
        )}

        {/* 8. Focus Tab */}
        {activeTab === 'focus' && (
          <div className="space-y-6">
            {/* Current Session Progress */}
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center relative overflow-hidden">
              {/* Background ambient glow */}
              <div className={`absolute inset-0 opacity-10 blur-3xl -z-10 ${currentFocusSession.type === 'work' ? 'bg-indigo-500' : 'bg-emerald-500'}`}></div>
              
              <div className="flex items-center gap-2 mb-4">
                <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  currentFocusSession.type === 'work' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-emerald-500/20 text-emerald-400'
                }`}>
                  {currentFocusSession.type} session
                </div>
                {currentFocusSession.isActive && (
                  <div className="flex items-center gap-1 text-[10px] text-amber-400 animate-pulse font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                    ACTIVE
                  </div>
                )}
              </div>

              <div className="text-6xl font-mono font-bold text-white mb-2 tracking-tighter">
                {Math.floor(currentFocusSession.timeLeft / 60)}:{(currentFocusSession.timeLeft % 60).toString().padStart(2, '0')}
              </div>

              <div className="w-full max-w-[200px] h-1.5 bg-slate-800 rounded-full overflow-hidden mb-6">
                <div 
                  className={`h-full transition-all duration-1000 ${currentFocusSession.type === 'work' ? 'bg-indigo-500' : 'bg-emerald-500'}`}
                  style={{ width: `${(currentFocusSession.timeLeft / (currentFocusSession.duration * 60)) * 100}%` }}
                />
              </div>

              <div className="text-xs text-slate-400 text-center max-w-[280px]">
                {currentFocusSession.type === 'work' 
                  ? "Stay focused on your LaTeX project. Deep work mode engaged."
                  : "Time to recharge. Step away from the screen for a moment."}
              </div>
            </div>

            {/* History List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Session History</h3>
                <span className="text-[10px] text-slate-500">{focusHistory.length} completed</span>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {focusHistory.length === 0 ? (
                  <div className="text-center py-8 bg-slate-950/40 rounded-xl border border-slate-800 border-dashed">
                    <Timer className="w-8 h-8 text-slate-700 mx-auto mb-2 opacity-50" />
                    <p className="text-[11px] text-slate-500">No sessions recorded yet today.</p>
                  </div>
                ) : (
                  focusHistory.map((session) => (
                    <div key={session.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${session.type === 'work' ? 'bg-indigo-500/10 text-indigo-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                          {session.type === 'work' ? <Wrench className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-200 capitalize">{session.type} Sprint</div>
                          <div className="text-[10px] text-slate-500">
                            {new Date(session.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                      <div className="text-xs font-mono text-slate-400">
                        {session.duration}m
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Daily Stats Mini-Card */}
            <div className="p-4 rounded-xl bg-indigo-900/20 border border-indigo-500/20 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Trophy className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="text-xs font-bold text-white">Daily Progress</div>
                  <div className="text-[10px] text-indigo-300/80">Total deep focus time</div>
                </div>
              </div>
              <div className="text-lg font-bold text-white">
                {focusHistory.filter((s: any) => s.type === 'work').reduce((acc: number, s: any) => acc + s.duration, 0)}m
              </div>
            </div>
          </div>
        )}

        {/* 9. Sync Tab */}
        {activeTab === 'sync' && (
          <div className="space-y-6">
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Share2 className={`w-5 h-5 ${syncSettings.enabled ? 'text-indigo-400' : 'text-slate-500'}`} />
                  <h3 className="text-sm font-bold text-white">Real-time Collaboration</h3>
                </div>
                <button
                  onClick={() => onUpdateSyncSettings({ ...syncSettings, enabled: !syncSettings.enabled })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                    syncSettings.enabled ? 'bg-indigo-600' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      syncSettings.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Connect with other authors via WebRTC. Data is synced peer-to-peer across the network using Yjs CRDTs. No central server stores your document content.
              </p>

              {syncSettings.enabled && (
                <div className="space-y-4 pt-2 border-t border-slate-800 animate-in fade-in duration-200">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Room ID</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={syncSettings.roomId}
                        onChange={(e) => onUpdateSyncSettings({ ...syncSettings, roomId: e.target.value })}
                        className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                        placeholder="my-shared-room"
                      />
                      <button
                        onClick={() => {
                          const url = new URL(window.location.href);
                          url.searchParams.set('room', syncSettings.roomId);
                          navigator.clipboard.writeText(url.toString());
                          alert('Invite link copied to clipboard!');
                        }}
                        className="px-2 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition flex items-center gap-1.5"
                        title="Copy Invite Link"
                      >
                        <Share2 className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase tracking-tight">Invite</span>
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-500 italic">Share this link with others to join this session.</p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Your Name</label>
                    <input
                      type="text"
                      value={syncSettings.userName}
                      onChange={(e) => onUpdateSyncSettings({ ...syncSettings, userName: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                      placeholder="Enter your name"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 space-y-2">
                    <div className="flex items-center gap-2 text-indigo-400">
                      <Users className="w-4 h-4" />
                      <span className="text-xs font-bold">Session Active</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Connected to signaling. Waiting for peers...
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl border border-slate-800 border-dashed space-y-3">
              <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">How it works</h4>
              <ul className="text-[11px] text-slate-400 space-y-2 list-disc pl-4">
                <li>Uses <span className="text-indigo-300">WebRTC</span> for direct peer-to-peer data transfer.</li>
                <li>Uses <span className="text-indigo-300">Yjs</span> (CRDT) for conflict-free concurrent editing.</li>
                <li>Requires an initial handshake via a public signaling server.</li>
                <li>Works best on stable network connections.</li>
              </ul>
            </div>
          </div>
        )}

        {/* 10. Math Shortcuts Tab */}
        {activeTab === 'math_shortcuts' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Math Shortcuts Palette</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    {MATH_SHORTCUTS.length} Templates
                  </span>
                </h3>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">
                  Complex Equations, Environments & Expressions
                </p>
              </div>
            </div>

            {/* Search and Category Filter */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search equations (e.g. Maxwell, Schrodinger, Navier-Stokes)..."
                  value={mathSearch}
                  onChange={(e) => setMathSearch(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
                {mathSearch && (
                  <button
                    onClick={() => setMathSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'complex', label: 'Complex Equations' },
                  { id: 'basic', label: 'Basic' },
                  { id: 'env', label: 'Environments' },
                  { id: 'matrix', label: 'Matrices' },
                  { id: 'advanced', label: 'Calculus & Advanced' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setMathCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition flex items-center gap-1.5 ${
                      mathCategory === cat.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 border border-slate-800/80 hover:bg-slate-900'
                    }`}
                  >
                    {cat.id === 'complex' && <Sparkles className="w-3 h-3 text-amber-300" />}
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Shortcuts Content */}
            <div className="space-y-6 overflow-y-auto pr-1 max-h-[calc(100vh-280px)]">
              {[
                { id: 'complex', label: 'Complex Equations', description: 'Complete, multi-part scientific & physics equations' },
                { id: 'basic', label: 'Basic Expressions', description: 'Fractions, roots, exponents and subscripts' },
                { id: 'env', label: 'Common Environments', description: 'Equation systems and multi-line structures' },
                { id: 'matrix', label: 'Matrices', description: 'Standard matrix delimiters and brackets' },
                { id: 'advanced', label: 'Calculus & Advanced', description: 'Integrals, summations, limits and braces' },
              ]
                .filter(cat => mathCategory === 'all' || mathCategory === cat.id)
                .map(cat => {
                  const shortcuts = MATH_SHORTCUTS.filter(s => {
                    const matchCat = s.category === cat.id;
                    if (!matchCat) return false;
                    if (!mathSearch.trim()) return true;
                    const query = mathSearch.toLowerCase();
                    return (
                      s.name.toLowerCase().includes(query) ||
                      (s.description && s.description.toLowerCase().includes(query)) ||
                      s.command.toLowerCase().includes(query) ||
                      s.code.toLowerCase().includes(query)
                    );
                  });

                  if (shortcuts.length === 0) return null;

                  return (
                    <div key={cat.id} className="space-y-2.5">
                      <div className="flex items-center gap-2 px-1">
                        <div className="h-px flex-1 bg-slate-800"></div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                          {cat.id === 'complex' && <Sparkles className="w-3 h-3 text-amber-400" />}
                          {cat.label}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500">
                          ({shortcuts.length})
                        </span>
                        <div className="h-px flex-1 bg-slate-800"></div>
                      </div>

                      {cat.id === 'complex' ? (
                        <div className="space-y-2.5">
                          {shortcuts.map((s, idx) => {
                            let rendered = s.command;
                            try {
                              rendered = katex.renderToString(s.command, { throwOnError: false, displayMode: true });
                            } catch (e) {
                              rendered = s.command;
                            }

                            const isInserted = recentlyInsertedCode === s.name;

                            return (
                              <div
                                key={idx}
                                onClick={() => handleInsertMath(s.code, s.name)}
                                className={`group p-3.5 rounded-xl border transition cursor-pointer select-none relative overflow-hidden ${
                                  isInserted
                                    ? 'bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-500/10'
                                    : 'bg-slate-950/70 hover:bg-slate-900/90 border-slate-800 hover:border-indigo-500/50 shadow-xs'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <h4 className="text-xs font-semibold text-slate-100 group-hover:text-indigo-300 transition-colors truncate">
                                      {s.name}
                                    </h4>
                                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 shrink-0">
                                      Complex
                                    </span>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleInsertMath(s.code, s.name);
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-medium transition flex items-center gap-1.5 shrink-0 shadow-xs ${
                                      isInserted
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-indigo-600 hover:bg-indigo-500 text-white group-hover:shadow-indigo-600/30'
                                    }`}
                                  >
                                    {isInserted ? (
                                      <>
                                        <Check className="w-3 h-3 text-white" />
                                        <span>Inserted!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="w-3 h-3" />
                                        <span>Insert</span>
                                      </>
                                    )}
                                  </button>
                                </div>

                                {s.description && (
                                  <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">
                                    {s.description}
                                  </p>
                                )}

                                <div className="rounded-lg bg-slate-900/90 border border-slate-800/80 p-2.5 overflow-x-auto text-slate-200 group-hover:text-white transition-colors flex items-center justify-center min-h-[48px]">
                                  <div
                                    className="text-xs sm:text-sm text-center select-none"
                                    dangerouslySetInnerHTML={{ __html: rendered }}
                                  />
                                </div>

                                <div className="mt-2 flex items-center justify-between text-[9px] text-slate-500 font-mono">
                                  <span className="truncate max-w-[280px]">
                                    Click anywhere to insert into editor
                                  </span>
                                  <span className="text-indigo-400 group-hover:underline flex items-center gap-0.5">
                                    <span>Single-click</span>
                                    <ArrowRight className="w-2.5 h-2.5" />
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          {shortcuts.map((s, idx) => {
                            let rendered = s.command;
                            try {
                              if (s.category === 'env' || s.category === 'matrix') {
                                rendered = s.name;
                              } else {
                                rendered = katex.renderToString(s.command, { throwOnError: false });
                              }
                            } catch (e) {}

                            const isInserted = recentlyInsertedCode === s.name;

                            return (
                              <button
                                key={idx}
                                onClick={() => handleInsertMath(s.code, s.name)}
                                className={`group flex flex-col items-center justify-center p-3.5 rounded-xl border transition active:scale-[0.98] text-center min-h-[80px] relative ${
                                  isInserted
                                    ? 'bg-indigo-950/40 border-indigo-500'
                                    : 'bg-slate-950 border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/40'
                                }`}
                                title={s.command}
                              >
                                <div
                                  className={`text-slate-200 group-hover:text-white transition-colors mb-2 ${
                                    s.category === 'env' || s.category === 'matrix' ? 'text-xs font-semibold' : 'text-lg'
                                  }`}
                                  dangerouslySetInnerHTML={
                                    s.category === 'env' || s.category === 'matrix'
                                      ? { __html: s.name }
                                      : { __html: rendered }
                                  }
                                />
                                <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                                  <span className="text-[9px] font-mono text-slate-400 group-hover:text-indigo-300">
                                    {isInserted
                                      ? 'Inserted!'
                                      : s.command.length > 15
                                      ? s.command.slice(0, 12) + '...'
                                      : s.command}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Empty Search State */}
            {MATH_SHORTCUTS.filter(s => {
              if (mathCategory !== 'all' && s.category !== mathCategory) return false;
              if (!mathSearch.trim()) return true;
              const query = mathSearch.toLowerCase();
              return (
                s.name.toLowerCase().includes(query) ||
                (s.description && s.description.toLowerCase().includes(query)) ||
                s.command.toLowerCase().includes(query) ||
                s.code.toLowerCase().includes(query)
              );
            }).length === 0 && (
              <div className="p-8 text-center bg-slate-950/40 rounded-2xl border border-dashed border-slate-800">
                <Search className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <h4 className="text-xs font-semibold text-slate-300">No math shortcuts found</h4>
                <p className="text-[11px] text-slate-500 mt-1">
                  No equations match &quot;{mathSearch}&quot;. Try searching for &quot;Maxwell&quot;, &quot;Schrodinger&quot;, or reset category filter.
                </p>
                <button
                  onClick={() => { setMathSearch(''); setMathCategory('all'); }}
                  className="mt-3 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition"
                >
                  Reset Filters
                </button>
              </div>
            )}

            <div className="p-4 rounded-xl bg-indigo-500/5 border border-indigo-500/10 flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Click any equation or shortcut to insert it directly into your active document at the cursor position. Complex equations include full align environments and standard physics notation.
              </p>
            </div>
          </div>
        )}

        {/* 11. Bibliography Manager Tab */}
        {activeTab === 'bib' && (
          <div className="space-y-6">
            {!bibFile ? (
              <div className="p-8 text-center bg-slate-950/40 rounded-2xl border border-dashed border-slate-800">
                <Library className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-slate-400">No .bib file found</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-[240px] mx-auto">
                  Create a references.bib file in your project to start managing citations.
                </p>
              </div>
            ) : isAddingBib || editingBibEntry ? (
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 animate-in fade-in zoom-in duration-200">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-white">
                    {isAddingBib ? 'Add New Reference' : 'Edit Reference'}
                  </h3>
                  <button 
                    onClick={() => { setIsAddingBib(false); setEditingBibEntry(null); }}
                    className="p-1 hover:bg-slate-800 rounded text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    const entry = {
                      id: editingBibEntry?.id,
                      citeKey: formData.get('citeKey') as string,
                      type: formData.get('type') as any,
                      author: formData.get('author') as string,
                      title: formData.get('title') as string,
                      year: formData.get('year') as string,
                    };
                    if (isAddingBib) handleAddBibEntry(entry);
                    else handleUpdateBibEntry(entry);
                  }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Citation Key</label>
                      <input 
                        name="citeKey"
                        defaultValue={editingBibEntry?.citeKey || ''}
                        required
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:border-indigo-500 outline-none"
                        placeholder="e.g. smith2024"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Type</label>
                      <select 
                        name="type"
                        defaultValue={editingBibEntry?.type || 'article'}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:border-indigo-500 outline-none appearance-none"
                      >
                        <option value="article">Article</option>
                        <option value="book">Book</option>
                        <option value="inproceedings">In Proceedings</option>
                        <option value="misc">Misc</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Authors</label>
                    <input 
                      name="author"
                      defaultValue={editingBibEntry?.author || ''}
                      required
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:border-indigo-500 outline-none"
                      placeholder="e.g. Smith, John and Doe, Jane"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Title</label>
                    <input 
                      name="title"
                      defaultValue={editingBibEntry?.title || ''}
                      required
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:border-indigo-500 outline-none"
                      placeholder="Enter publication title"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Year</label>
                    <input 
                      name="year"
                      defaultValue={editingBibEntry?.year || ''}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white focus:border-indigo-500 outline-none"
                      placeholder="e.g. 2024"
                    />
                  </div>

                  <div className="pt-2">
                    <button 
                      type="submit"
                      className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition flex items-center justify-center gap-2"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isAddingBib ? 'Add Reference' : 'Save Changes'}</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                    <input 
                      type="text"
                      value={bibSearch}
                      onChange={(e) => setBibSearch(e.target.value)}
                      placeholder="Search citations..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:border-indigo-500 outline-none transition"
                    />
                  </div>
                  <button 
                    onClick={() => setIsAddingBib(true)}
                    className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-sm shadow-indigo-600/20"
                    title="Add Reference"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {filteredBibEntries.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 italic text-xs">
                      {bibSearch ? 'No matches found.' : 'No references yet.'}
                    </div>
                  ) : (
                    filteredBibEntries.map(entry => (
                      <div key={entry.id} className="group p-4 rounded-2xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition relative overflow-hidden">
                        <div className="flex items-start justify-between mb-1.5">
                          <span className="text-[10px] font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full uppercase tracking-tighter">
                            @{entry.citeKey}
                          </span>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => setEditingBibEntry(entry)}
                              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => handleDeleteBibEntry(entry.id)}
                              className="p-1.5 rounded-lg hover:bg-rose-900/20 text-slate-400 hover:text-rose-400 transition"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <h4 className="text-xs font-bold text-slate-200 line-clamp-1 mb-1">{entry.title}</h4>
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] text-slate-500 truncate max-w-[200px]">{entry.author}</p>
                          <span className="text-[10px] font-bold text-slate-600">{entry.year}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Bibliography entries are saved to <span className="text-slate-300 font-mono">{bibFile.name}</span>. Use <span className="text-indigo-400 font-mono">\cite{'{'}key{'}'}</span> in your document to reference them.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
