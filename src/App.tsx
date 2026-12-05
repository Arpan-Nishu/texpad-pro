import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { CodeEditor } from './components/CodeEditor';
import { PreviewPanel } from './components/PreviewPanel';
import { AIAssistantDrawer } from './components/AIAssistantDrawer';
import { ProjectModal } from './components/ProjectModal';
import { HelpModal } from './components/HelpModal';
import { DocMetadataModal } from './components/DocMetadataModal';
import { SettingsModal } from './components/SettingsModal';
import { WordSparkline } from './components/WordSparkline';
import { WordFrequencyChart } from './components/WordFrequencyChart';
import { Project, ProjectFile, EditorTheme, AISettings, VersionSnapshot, WordCountHistory, DocMetadata, PdfPreset, PdfWatermarkSettings, PdfAnnotation, CompileDiagnostic } from './types';
import { parseLatexDocument, ParsedDocument } from './utils/latexParser';
import { importProjectFromZip } from './utils/zipUtils';
import { exportToDocx } from './utils/docxExport';
import {
  getStoredProjects,
  saveStoredProjects,
  getActiveProjectId,
  saveActiveProjectId,
  getStoredSnapshots,
  saveSnapshot,
  getStoredAISettings,
  saveStoredAISettings,
  getStoredTheme,
  saveStoredTheme,
  getStoredFontSize,
  saveStoredFontSize,
  getStoredAutoCompile,
  saveStoredAutoCompile,
  getStoredWordGoal,
  saveStoredWordGoal,
  getStoredPaperSize,
  saveStoredPaperSize,
  getStoredWordHistory,
  saveStoredWordHistory,
  getStoredSpellCheck,
  saveStoredSpellCheck,
  getStoredFocusHistory,
  saveStoredFocusHistory,
  getStoredSyncSettings,
  saveStoredSyncSettings,
  getStoredPdfPreset,
  saveStoredPdfPreset,
  getStoredWatermark,
  saveStoredWatermark,
} from './utils/storage';
import { TEMPLATES, createProjectFromTemplate } from './utils/templates';
import { TemplateManagerModal, getCustomTemplates } from './components/TemplateManagerModal';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useAutoSave } from './hooks/useAutoSave';
import { getWordAnalysis } from './utils/textAnalysis';
import { runLatexLinter, getLinterSummary } from './utils/latexLinter';
import { getStoredGitHubConfig, commitSnapshotToGitHub } from './utils/githubSync';
import {
  Target,
  BarChart3,
  Type as TypeIcon,
  Clock,
  CheckCircle2,
  Printer,
  Minimize2,
  Maximize2,
  Sparkles,
  Trophy,
  X,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Check,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  ChevronRight,
  Wand2,
  Upload,
} from 'lucide-react';

export default function App() {
  // Projects State
  const [projects, setProjects] = useState<Project[]>(getStoredProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => getActiveProjectId(projects));

  // Current active project & active file
  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) || projects[0];
  }, [projects, activeProjectId]);

  const activeFile = useMemo(() => {
    if (!activeProject) return null;
    return (
      activeProject.files.find((f) => f.id === activeProject.activeFileId) ||
      activeProject.files[0]
    );
  }, [activeProject]);

  // Editor Preferences & Theme
  const [theme, setTheme] = useState<EditorTheme>(getStoredTheme);
  const [fontSize, setFontSize] = useState<number>(getStoredFontSize);
  const [autoCompile, setAutoCompile] = useState<boolean>(getStoredAutoCompile);
  const [aiSettings, setAiSettings] = useState<AISettings>(getStoredAISettings);

  // View state
  const [viewMode, setViewMode] = useState<'both' | 'editor' | 'preview'>('both');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isAIDrawerOpen, setIsAIDrawerOpen] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'github' | 'editor' | 'watermark' | 'ai'>('editor');
  
  const handleOpenSettings = (tab: 'github' | 'editor' | 'watermark' | 'ai' = 'editor') => {
    setSettingsInitialTab(tab);
    setIsSettingsModalOpen(true);
  };

  // Drag and Drop ZIP Import State
  const [isDraggingZip, setIsDraggingZip] = useState(false);
  const [importToastMsg, setImportToastMsg] = useState<string | null>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingZip) setIsDraggingZip(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingZip(false);
  };
  
  const handleSelectTemplate = (templateId: string) => {
    const all = [...TEMPLATES, ...getCustomTemplates()];
    const tmpl = all.find((t) => t.id === templateId);
    if (!tmpl) return;
    const newProj = createProjectFromTemplate(tmpl);
    handleCreateProject(newProj);
    handleSelectProject(newProj.id);
  };
  const [isMetadataModalOpen, setIsMetadataModalOpen] = useState(false);
  const [targetWordCount, setTargetWordCount] = useState<number>(getStoredWordGoal);
  const [paperSize, setPaperSize] = useState<'letter' | 'a4'>(getStoredPaperSize);
  const [isSpellCheckEnabled, setIsSpellCheckEnabled] = useState<boolean>(getStoredSpellCheck);

  const handleUpdateWordGoal = (goal: number) => {
    setTargetWordCount(goal);
    saveStoredWordGoal(goal);
  };

  const handleUpdatePaperSize = (size: 'letter' | 'a4') => {
    setPaperSize(size);
    saveStoredPaperSize(size);
  };

  const [wordHistory, setWordHistory] = useState(() => getStoredWordHistory());

  // Focus Timer State
  const [focusTimeLeft, setFocusTimeLeft] = useState(25 * 60); // 25 mins in seconds
  const [isFocusActive, setIsFocusActive] = useState(false);
  const [focusDuration, setFocusDuration] = useState(25); // minutes
  const [focusSessionType, setFocusSessionType] = useState<'work' | 'break'>('work');
  const [focusHistory, setFocusHistory] = useState(() => getStoredFocusHistory());

  // Focus Timer Logic
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isFocusActive && focusTimeLeft > 0) {
      timer = setInterval(() => {
        setFocusTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (focusTimeLeft === 0 && isFocusActive) {
      setIsFocusActive(false);
      handleCompleteFocusSession();
    }
    return () => clearInterval(timer);
  }, [isFocusActive, focusTimeLeft]);

  const handleCompleteFocusSession = useCallback(() => {
    const newSession = {
      id: `focus_${Date.now()}`,
      timestamp: Date.now(),
      duration: focusDuration,
      type: focusSessionType,
    };
    const updatedHistory = [newSession, ...focusHistory].slice(0, 50);
    setFocusHistory(updatedHistory);
    saveStoredFocusHistory(updatedHistory);
    
    // Auto-switch type for next session
    const nextType = focusSessionType === 'work' ? 'break' : 'work';
    setFocusSessionType(nextType);
    const nextDuration = nextType === 'work' ? 25 : 5;
    setFocusDuration(nextDuration);
    setFocusTimeLeft(nextDuration * 60);

    // Play notification sound or show toast
    alert(`Focus session complete! Time for a ${nextType}.`);
  }, [focusDuration, focusSessionType, focusHistory]);

  const handleToggleFocus = () => setIsFocusActive(!isFocusActive);
  
  const handleResetFocus = () => {
    setIsFocusActive(false);
    setFocusTimeLeft(focusDuration * 60);
  };

  const handleUpdateFocusDuration = (mins: number) => {
    const val = Math.max(1, Math.min(120, mins));
    setFocusDuration(val);
    if (!isFocusActive) {
      setFocusTimeLeft(val * 60);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Text Analysis for Status Bar
  const analysis = useMemo(() => {
    return getWordAnalysis(activeFile?.content || '');
  }, [activeFile?.content]);

  const [hasNotifiedGoal, setHasNotifiedGoal] = useState<boolean>(false);
  const [showGoalToast, setShowGoalToast] = useState<boolean>(false);

  // Trigger goal celebration toast when word goal is reached
  useEffect(() => {
    if (targetWordCount > 0 && analysis.wordCount >= targetWordCount) {
      if (!hasNotifiedGoal) {
        setHasNotifiedGoal(true);
        setShowGoalToast(true);
      }
    } else if (analysis.wordCount < targetWordCount) {
      setHasNotifiedGoal(false);
      setShowGoalToast(false);
    }
  }, [analysis.wordCount, targetWordCount, hasNotifiedGoal]);

  // Record word count for today every 5 minutes (or on major changes)
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const timer = setInterval(() => {
      setWordHistory((prev) => {
        const existing = prev.find((entry) => entry.date === today);
        let next;
        if (existing) {
          next = prev.map((entry) =>
            entry.date === today ? { ...entry, count: analysis.wordCount } : entry
          );
        } else {
          next = [...prev, { date: today, count: analysis.wordCount }];
        }
        // Limit to 30 days
        const limited = next.slice(-30);
        saveStoredWordHistory(limited);
        return limited;
      });
    }, 1000 * 60 * 5); // 5 minutes

    return () => clearInterval(timer);
  }, [analysis.wordCount]);

  const handleToggleSpellCheck = () => {
    const nextVal = !isSpellCheckEnabled;
    setIsSpellCheckEnabled(nextVal);
    saveStoredSpellCheck(nextVal);
  };

  // Real-time Sync State
  const [syncSettings, setSyncSettings] = useState(() => getStoredSyncSettings());

  // PDF Export Presets
  const [pdfPreset, setPdfPreset] = useState<PdfPreset>(() => {
    return activeProject?.metadata?.pdfPreset || getStoredPdfPreset();
  });

  const handleUpdatePdfPreset = (preset: PdfPreset) => {
    setPdfPreset(preset);
    saveStoredPdfPreset(preset);
    if (activeProject) {
        handleUpdateMetadata({
            ...(activeProject.metadata || { title: activeProject.name, author: '', date: '\\today', subject: '', keywords: '' }),
            pdfPreset: preset
        });
    }
  };

  // Watermark Settings (persisted and stored in metadata)
  const [watermark, setWatermark] = useState<PdfWatermarkSettings>(() => {
    return activeProject?.metadata?.watermark || getStoredWatermark();
  });

  const handleUpdateWatermark = (settings: PdfWatermarkSettings) => {
    setWatermark(settings);
    saveStoredWatermark(settings);
    if (activeProject) {
      handleUpdateMetadata({
        ...(activeProject.metadata || { title: activeProject.name, author: '', date: '\\today', subject: '', keywords: '' }),
        watermark: settings,
      });
    }
  };

  // PDF Document Annotations
  const currentAnnotations = useMemo(() => {
    return activeProject?.annotations || activeProject?.metadata?.annotations || [];
  }, [activeProject]);

  const handleUpdateAnnotations = (newAnnotations: PdfAnnotation[]) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== activeProject.id) return p;
        return {
          ...p,
          annotations: newAnnotations,
          metadata: {
            ...(p.metadata || { title: p.name, author: '', date: '\\today', subject: '', keywords: '' }),
            annotations: newAnnotations,
          },
          updatedAt: Date.now(),
        };
      })
    );
  };

  // Real-time LaTeX Linter Analysis
  const linterDiagnostics = useMemo(() => {
    return runLatexLinter(activeFile?.content || '');
  }, [activeFile?.content]);

  const linterSummary = useMemo(() => {
    return getLinterSummary(linterDiagnostics);
  }, [linterDiagnostics]);

  const [isLinterDrawerOpen, setIsLinterDrawerOpen] = useState(false);
  const [linterFilterCategory, setLinterFilterCategory] = useState<'all' | 'syntax' | 'unused_package' | 'redundant'>('all');

  const filteredLinterItems = useMemo(() => {
    if (linterFilterCategory === 'all') return linterDiagnostics;
    return linterDiagnostics.filter((d) => d.category === linterFilterCategory);
  }, [linterDiagnostics, linterFilterCategory]);

  const handleAutoFixLinterItem = (diag: CompileDiagnostic) => {
    if (!activeFile) return;
    const lines = activeFile.content.split('\n');
    if (diag.line > 0 && diag.line <= lines.length) {
      const lineIdx = diag.line - 1;
      let lineText = lines[lineIdx];

      // Fix typos
      const typoCommands = [
        { typo: /\\docomentclass\b/g, correct: '\\documentclass' },
        { typo: /\\usepacakge\b/g, correct: '\\usepackage' },
        { typo: /\\sectionn\b/g, correct: '\\section' },
        { typo: /\\subection\b/g, correct: '\\subsection' },
        { typo: /\\maketitlle\b/g, correct: '\\maketitle' },
        { typo: /\\tableofcontnets\b/g, correct: '\\tableofcontents' },
        { typo: /\\bibliographystyll\b/g, correct: '\\bibliographystyle' },
        { typo: /\\equatcion\b/g, correct: '\\equation' },
      ];
      typoCommands.forEach((t) => {
        lineText = lineText.replace(t.typo, t.correct);
      });
      lines[lineIdx] = lineText;
      handleContentChange(lines.join('\n'));
    }
  };

  // Detect room ID from URL for easy joining
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomFromUrl = params.get('room');
    if (roomFromUrl && roomFromUrl !== syncSettings.roomId) {
      handleUpdateSyncSettings({
        ...syncSettings,
        enabled: true,
        roomId: roomFromUrl
      });
    }
  }, []);

  const handleUpdateSyncSettings = (settings: { enabled: boolean; roomId: string; userName: string }) => {
    setSyncSettings(settings);
    saveStoredSyncSettings(settings);
  };

  const handleToggleZenMode = () => {
    const nextZen = !isZenMode;
    setIsZenMode(nextZen);
    if (nextZen) {
      setIsSidebarOpen(false);
      setIsAIDrawerOpen(false);
    }
  };

  // Keyboard shortcut: Escape exits Zen Mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isZenMode) {
        setIsZenMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isZenMode]);

  // Jump to line target
  const [jumpTargetLine, setJumpTargetLine] = useState<number | null>(null);

  // Snapshots State
  const [snapshots, setSnapshots] = useState<VersionSnapshot[]>(() =>
    getStoredSnapshots(activeProject?.id)
  );

  // Online status
  const isOnline = useOnlineStatus();
  
  // Auto-save
  useAutoSave(activeFile?.content || '', () => handleCreateSnapshot('Auto-save'));

  // Compilation & Parsing State
  const [isCompiling, setIsCompiling] = useState(false);
  const [parsedDoc, setParsedDoc] = useState<ParsedDocument>(() => {
    const bibFile = activeProject?.files.find((f) => f.type === 'bib');
    return parseLatexDocument(activeFile?.content || '', bibFile?.content || '');
  });

  const progressPercentage = useMemo(() => {
    if (targetWordCount <= 0) return 0;
    return Math.min(100, Math.round((analysis.wordCount / targetWordCount) * 100));
  }, [analysis.wordCount, targetWordCount]);

  const readingTime = useMemo(() => {
    return Math.max(1, Math.ceil(analysis.wordCount / 200));
  }, [analysis.wordCount]);

  // Re-compile / parse document
  const triggerCompile = useCallback(() => {
    if (!activeFile) return;
    setIsCompiling(true);
    const bibFile = activeProject?.files.find((f) => f.type === 'bib');
    const res = parseLatexDocument(activeFile.content, bibFile?.content || '', activeProject?.metadata);
    setParsedDoc(res);
    setTimeout(() => setIsCompiling(false), 150);
  }, [activeFile, activeProject]);

  // Debounced auto-compilation
  useEffect(() => {
    if (!autoCompile) return;
    const timer = setTimeout(() => {
      triggerCompile();
    }, 350);
    return () => clearTimeout(timer);
  }, [activeFile?.content, autoCompile, triggerCompile]);

  // Save projects to storage on change
  useEffect(() => {
    saveStoredProjects(projects);
  }, [projects]);

  // Handle file content change
  const handleContentChange = (newContent: string) => {
    if (!activeFile || !activeProject) return;

    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== activeProject.id) return p;
        return {
          ...p,
          updatedAt: Date.now(),
          files: p.files.map((f) => {
            if (f.id !== activeFile.id) return f;
            return {
              ...f,
              content: newContent,
              updatedAt: Date.now(),
            };
          }),
        };
      })
    );
  };

  // Update project metadata
  const handleUpdateMetadata = (metadata: DocMetadata) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, metadata, updatedAt: Date.now() } : p))
    );
  };

  // Switch Active Project
  const handleSelectProject = (id: string) => {
    setActiveProjectId(id);
    saveActiveProjectId(id);
    setSnapshots(getStoredSnapshots(id));
  };

  // Switch Active File
  const handleSelectFile = (fileId: string) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, activeFileId: fileId } : p))
    );
  };

  // Add new file to current project
  const handleAddFile = (name: string, type: ProjectFile['type']) => {
    if (!activeProject) return;
    const now = Date.now();
    const newFile: ProjectFile = {
      id: `file_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      content: type === 'bib' ? '% BibTeX references\n' : '% New LaTeX file\n',
      type,
      updatedAt: now,
    };

    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== activeProject.id) return p;
        return {
          ...p,
          updatedAt: now,
          files: [...p.files, newFile],
          activeFileId: newFile.id,
        };
      })
    );
  };

  // Delete file from current project
  const handleDeleteFile = (fileId: string) => {
    if (!activeProject || activeProject.files.length <= 1) return;
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== activeProject.id) return p;
        const nextFiles = p.files.filter((f) => f.id !== fileId);
        return {
          ...p,
          updatedAt: Date.now(),
          files: nextFiles,
          activeFileId: nextFiles[0]?.id || '',
        };
      })
    );
  };

  // Create Project
  const handleCreateProject = (newProject: Project) => {
    setProjects((prev) => [newProject, ...prev]);
    handleSelectProject(newProject.id);
  };

  // Delete Project
  const handleDeleteProject = (id: string) => {
    const remaining = projects.filter((p) => p.id !== id);
    if (remaining.length > 0) {
      setProjects(remaining);
      handleSelectProject(remaining[0].id);
    }
  };

  // Rename Project
  const handleRenameProject = (id: string, newName: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name: newName, updatedAt: Date.now() } : p))
    );
  };

  // Insert snippet at editor cursor
  const handleInsertSnippet = (snippet: string) => {
    if (!activeFile) return;
    handleContentChange(activeFile.content + '\n' + snippet);
  };

  // Restore snapshot
  const handleRestoreSnapshot = (snapshot: VersionSnapshot) => {
    handleContentChange(snapshot.content);
  };

  const handleDropZip = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingZip(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await handleImportProject(files[0]);
    }
  };

  // Handle Import Project (ZIP or individual .tex/.bib/.txt files)
  const handleImportProject = async (file: File) => {
    try {
      if (file.name.endsWith('.zip')) {
        const importedProjects = await importProjectFromZip(file);
        if (importedProjects.length > 0) {
          setProjects((prev) => [...importedProjects, ...prev]);
          handleSelectProject(importedProjects[0].id);
          setImportToastMsg(`Successfully uploaded & imported project "${importedProjects[0].name}"!`);
          setTimeout(() => setImportToastMsg(null), 4000);
        }
      } else {
        // Individual file import (.tex, .bib, .sty, .cls, .txt, etc.)
        const content = await file.text();
        const now = Date.now();
        const ext = file.name.split('.').pop()?.toLowerCase();
        let fileType: ProjectFile['type'] = 'txt';
        if (ext === 'tex') fileType = 'tex';
        else if (ext === 'bib') fileType = 'bib';
        else if (ext === 'sty') fileType = 'sty';
        else if (ext === 'cls') fileType = 'cls';

        const newFile: ProjectFile = {
          id: `file_${now}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          content,
          type: fileType,
          updatedAt: now,
        };

        if (activeProject) {
          // Add into current active project and activate it
          setProjects((prev) =>
            prev.map((p) => {
              if (p.id !== activeProject.id) return p;
              const exists = p.files.some((f) => f.name === newFile.name);
              const nextFiles = exists
                ? p.files.map((f) => (f.name === newFile.name ? newFile : f))
                : [...p.files, newFile];
              return {
                ...p,
                updatedAt: now,
                files: nextFiles,
                activeFileId: newFile.id,
              };
            })
          );
        } else {
          // Create new project with this file
          const newProj: Project = {
            id: `proj_${now}`,
            name: file.name.replace(/\.[^/.]+$/, ''),
            description: 'Imported LaTeX Document',
            createdAt: now,
            updatedAt: now,
            files: [newFile],
            activeFileId: newFile.id,
          };
          setProjects((prev) => [newProj, ...prev]);
          handleSelectProject(newProj.id);
        }
      }
    } catch (error) {
      console.error('Failed to import file/project:', error);
      alert('Failed to import: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }
  };

  // Save revision snapshot with automatic GitHub commit management
  const handleCreateSnapshot = useCallback((label: string = 'Manual checkpoint') => {
    if (!activeProject || !activeFile) return;
    const snap: VersionSnapshot = {
      id: `snap_${Date.now()}`,
      projectId: activeProject.id,
      fileId: activeFile.id,
      fileName: activeFile.name,
      timestamp: Date.now(),
      label,
      content: activeFile.content,
    };
    saveSnapshot(snap);
    setSnapshots((prev) => [snap, ...prev]);

    // Automatic commit management for snapshots directly to repository
    const ghConfig = getStoredGitHubConfig();
    if (ghConfig.autoCommitSnapshots && ghConfig.token && ghConfig.repo) {
      commitSnapshotToGitHub(ghConfig, activeProject, snap)
        .then(() => {
          console.log(`[GitHub Sync] Automatically committed snapshot "${label}" to ${ghConfig.repo}`);
        })
        .catch((err) => {
          console.warn('[GitHub Sync] Auto-commit to GitHub failed:', err);
        });
    }
  }, [activeProject, activeFile, setSnapshots]);

  const handleUpdateProjectFiles = useCallback((newFiles: ProjectFile[]) => {
    if (activeProject) {
      const updatedProject = { ...activeProject, files: newFiles };
      setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? updatedProject : p)));
    }
  }, [activeProject]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      // Ctrl+Enter or Cmd+Enter: Compile
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        triggerCompile();
      }
      // Ctrl+S or Cmd+S: Snapshot
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        handleCreateSnapshot('Saved version');
      }
      // Ctrl+B: Toggle sidebar
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [triggerCompile]);

  // Jump to Line Handler
  const handleJumpToLine = (line: number) => {
    setJumpTargetLine(line);
    // If on mobile preview, switch to editor so line is visible
    if (viewMode === 'preview') {
      setViewMode('both');
    }
  };

  // 1-Click Print to PDF Handler
  const handlePrintPdf = () => {
    window.print();
  };

  const handleExportDocx = async () => {
    if (!activeFile) return;
    try {
      await exportToDocx(parsedDoc, activeFile.content, activeProject?.name);
    } catch (err) {
      console.error('Failed to export DOCX:', err);
      alert('Failed to export Microsoft Word document. Please check console for details.');
    }
  };

  return (
    <div
      className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDropZip}
    >
      {/* Top Application Header */}
      <Header
        project={activeProject}
        projects={projects}
        onSelectProject={handleSelectProject}
        onOpenProjectModal={() => setIsProjectModalOpen(true)}
        onImportProject={handleImportProject}
        onCompile={triggerCompile}
        isCompiling={isCompiling}
        diagnostics={parsedDoc.diagnostics}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        isAIDrawerOpen={isAIDrawerOpen}
        onToggleAIDrawer={() => setIsAIDrawerOpen(!isAIDrawerOpen)}
        isZenMode={isZenMode}
        onToggleZenMode={handleToggleZenMode}
        theme={theme}
        onChangeTheme={(t) => {
          setTheme(t);
          saveStoredTheme(t);
        }}
        isOnline={isOnline}
        onPrintPdf={handlePrintPdf}
        onExportDocx={handleExportDocx}
        onOpenMetadata={() => setIsMetadataModalOpen(true)}
        onOpenTemplateModal={() => setIsTemplateModalOpen(true)}
        onOpenHelp={() => setIsHelpModalOpen(true)}
        onOpenSettings={(tab) => handleOpenSettings(tab)}
        fontSize={fontSize}
        onChangeFontSize={(size) => {
          setFontSize(size);
          saveStoredFontSize(size);
        }}
        paperSize={paperSize}
        onChangePaperSize={handleUpdatePaperSize}
        pdfPreset={pdfPreset}
        onChangePdfPreset={handleUpdatePdfPreset}
        watermark={watermark}
        onChangeWatermark={handleUpdateWatermark}
        snapshots={snapshots}
      />

      {/* Main Workspace: Sidebar + Split Editor & Preview */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Project Explorer & Outline Sidebar - Hidden in Zen Mode */}
        {!isZenMode && (
          <Sidebar
            isOpen={isSidebarOpen}
            onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
            project={activeProject}
            onSelectFile={handleSelectFile}
            onAddFile={handleAddFile}
            onDeleteFile={handleDeleteFile}
            outline={parsedDoc.outline}
            onJumpToLine={handleJumpToLine}
            snapshots={snapshots}
            onRestoreSnapshot={handleRestoreSnapshot}
            onInsertSnippet={handleInsertSnippet}
            onUpdateBib={handleContentChange}
            wordHistory={wordHistory}
            theme={theme}
            onChangeTheme={(t) => {
              setTheme(t);
              saveStoredTheme(t);
            }}
            isSpellCheckEnabled={isSpellCheckEnabled}
            onToggleSpellCheck={handleToggleSpellCheck}
            onImportFile={handleImportProject}
            onUpdateProjectFiles={handleUpdateProjectFiles}
          />
        )}

        {/* Central Workspace Split */}
        <div className="flex-1 flex overflow-hidden">
          {/* Code Editor Panel */}
          {(viewMode === 'both' || viewMode === 'editor') && activeFile && (
            <div className={`h-full flex flex-col ${viewMode === 'both' ? 'w-full md:w-1/2' : 'w-full'}`}>
              <div className="flex-1 overflow-hidden relative">
                <CodeEditor
                  value={activeFile.content}
                  onChange={handleContentChange}
                  fileName={activeFile.name}
                  diagnostics={parsedDoc.diagnostics}
                  theme={theme}
                  onThemeChange={(t) => {
                    setTheme(t);
                    saveStoredTheme(t);
                  }}
                  fontSize={fontSize}
                  onAskAIToFix={() => setIsAIDrawerOpen(true)}
                  onJumpTargetLine={jumpTargetLine}
                  isSpellCheckEnabled={isSpellCheckEnabled}
                  onToggleSpellCheck={handleToggleSpellCheck}
                  syncSettings={syncSettings}
                />
              </div>
              
              {/* Sleek Status Bar - Hidden in Zen Mode */}
              {!isZenMode && (
                <div className="h-8 bg-slate-900 border-t border-slate-800 flex items-center justify-between px-4 text-[10px] text-slate-400 font-medium shrink-0 z-20">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <TypeIcon className="w-3 h-3 text-slate-500" />
                      <span>Characters: <span className="text-slate-200">{analysis.charCount.toLocaleString()}</span></span>
                    </div>
                    <div className="h-3 w-px bg-slate-800"></div>
                    <div className="flex items-center gap-1.5">
                      <BarChart3 className="w-3 h-3 text-slate-500" />
                      <span>Words: <span className="text-slate-200">{analysis.wordCount.toLocaleString()}</span></span>
                      {targetWordCount > 0 && (
                        <div className="flex items-center gap-1 ml-1.5 pl-1.5 border-l border-slate-800" title={`Goal Progress: ${progressPercentage}%`}>
                          <div className="relative flex items-center justify-center w-3.5 h-3.5">
                            <svg className="w-full h-full transform -rotate-90">
                              <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="2" fill="transparent" className="text-slate-800" />
                              <circle 
                                cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="2" fill="transparent" 
                                strokeDasharray={2 * Math.PI * 5.5} 
                                strokeDashoffset={2 * Math.PI * 5.5 * (1 - Math.min(1, progressPercentage / 100))} 
                                strokeLinecap="round"
                                className={`transition-all duration-500 ${progressPercentage >= 100 ? 'text-emerald-500' : 'text-indigo-500'}`} 
                              />
                            </svg>
                            {progressPercentage >= 100 && <Check className="absolute w-2 h-2 text-emerald-500" />}
                          </div>
                          <span className={`text-[9px] font-bold ${progressPercentage >= 100 ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {progressPercentage}%
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="h-3 w-px bg-slate-800"></div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-slate-500" />
                      <span>Read time: <span className="text-slate-200">{readingTime} min</span></span>
                    </div>
                    <div className="h-3 w-px bg-slate-800 hidden md:block"></div>
                    <div className="hidden md:block">
                      <WordSparkline history={wordHistory} />
                    </div>
                    {analysis.topWords.length > 0 && (
                      <>
                        <div className="h-3 w-px bg-slate-800"></div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 italic hidden lg:inline">Frequency:</span>
                          <WordFrequencyChart data={analysis.topWords} />
                          <div className="flex gap-1">
                            {analysis.topWords.slice(0, 3).map(item => (
                              <span key={item.name} className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                {item.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Clickable Real-Time LaTeX Linter Status Badge */}
                    <button
                      onClick={() => setIsLinterDrawerOpen(!isLinterDrawerOpen)}
                      className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full transition border font-sans font-medium text-[10px] cursor-pointer shadow-xs ${
                        linterSummary.errors > 0
                          ? 'bg-rose-950/80 border-rose-500/50 text-rose-300 hover:bg-rose-900/90 animate-pulse'
                          : linterSummary.warnings > 0
                          ? 'bg-amber-950/80 border-amber-500/50 text-amber-300 hover:bg-amber-900/90'
                          : linterSummary.redundant > 0
                          ? 'bg-sky-950/80 border-sky-500/50 text-sky-300 hover:bg-sky-900/90'
                          : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/70'
                      }`}
                      title="Real-time LaTeX Linter: Click to inspect syntax errors, unused packages, and code improvements"
                    >
                      {linterSummary.errors > 0 ? (
                        <ShieldAlert className="w-3 h-3 text-rose-400" />
                      ) : linterSummary.warnings > 0 ? (
                        <AlertTriangle className="w-3 h-3 text-amber-400" />
                      ) : (
                        <ShieldCheck className="w-3 h-3 text-emerald-400" />
                      )}

                      <span className="font-semibold">LaTeX Lint:</span>
                      {linterSummary.total === 0 ? (
                        <span className="text-emerald-400 font-bold">Clean</span>
                      ) : (
                        <div className="flex items-center gap-1 font-mono">
                          {linterSummary.errors > 0 && (
                            <span className="text-rose-400 font-bold">{linterSummary.errors} Err</span>
                          )}
                          {linterSummary.warnings > 0 && (
                            <span className="text-amber-400">{linterSummary.warnings} Warn</span>
                          )}
                          {linterSummary.redundant > 0 && (
                            <span className="text-sky-400">{linterSummary.redundant} Opt</span>
                          )}
                        </div>
                      )}
                    </button>

                    <div className="h-3 w-px bg-slate-800"></div>

                    {/* Focus Timer Mini-Widget */}
                    <div className="flex items-center gap-2 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800">
                      <Timer className={`w-3 h-3 ${isFocusActive ? 'text-indigo-400 animate-pulse' : 'text-slate-500'}`} />
                      <div className="flex items-center gap-1.5 font-mono text-[10px]">
                        <span className={isFocusActive ? 'text-white font-bold' : 'text-slate-400'}>
                          {formatTime(focusTimeLeft)}
                        </span>
                        <div className="flex items-center gap-1 border-l border-slate-800 pl-1.5">
                          <button 
                            onClick={handleToggleFocus}
                            className={`p-0.5 rounded hover:bg-slate-800 transition ${isFocusActive ? 'text-amber-400' : 'text-emerald-400'}`}
                          >
                            {isFocusActive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          </button>
                          <button 
                            onClick={handleResetFocus}
                            className="p-0.5 rounded hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 border-l border-slate-800 pl-1.5 ml-0.5">
                        <input
                          type="number"
                          value={focusDuration}
                          onChange={(e) => handleUpdateFocusDuration(parseInt(e.target.value) || 25)}
                          className="w-7 bg-transparent text-[9px] text-slate-400 focus:text-white focus:outline-hidden text-center"
                          title="Minutes"
                        />
                        <span className={`w-1.5 h-1.5 rounded-full ${focusSessionType === 'work' ? 'bg-indigo-500' : 'bg-emerald-500'}`} title={focusSessionType === 'work' ? 'Work Session' : 'Break Session'}></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Target className="w-3 h-3 text-slate-500" />
                      <span className="hidden sm:inline text-slate-500 uppercase tracking-wider text-[9px]">Target:</span>
                      <input
                        type="number"
                        placeholder="Goal"
                        value={targetWordCount || ''}
                        onChange={(e) => handleUpdateWordGoal(parseInt(e.target.value) || 0)}
                        className="w-14 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-slate-200 focus:outline-hidden focus:border-indigo-500 transition"
                      />
                    </div>
                    {targetWordCount > 0 && (
                      <div className="flex items-center gap-2">
                        <span className={`${progressPercentage >= 100 ? 'text-emerald-400 font-bold' : 'text-slate-300'}`}>
                          {progressPercentage}%
                        </span>
                        {progressPercentage >= 100 && (
                          <div className="flex items-center gap-1.5 text-emerald-400 ml-1">
                            <CheckCircle2 className="w-3.5 h-3.5 fill-emerald-400/10" />
                            <span className="text-[10px] font-bold tracking-tight animate-pulse">GOAL REACHED</span>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="h-4 w-px bg-slate-800 mx-1"></div>
                    <button
                      onClick={handlePrintPdf}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition shadow-sm shadow-emerald-600/20 active:scale-95"
                      title="Quick Export PDF (designed for LaTeX)"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline text-[9px] uppercase tracking-wider">Export PDF</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

          {/* Live Document / PDF Preview Panel */}
          {(viewMode === 'both' || viewMode === 'preview') && (
            <div
              className={`h-full ${
                viewMode === 'both' ? 'hidden md:block md:w-1/2' : 'w-full'
              }`}
            >
              <PreviewPanel
                parsed={parsedDoc}
                onJumpToLine={handleJumpToLine}
                onPrintPdf={handlePrintPdf}
                isCompiling={isCompiling}
                onRecompile={triggerCompile}
                paperSize={paperSize}
                onChangePaperSize={handleUpdatePaperSize}
                pdfPreset={pdfPreset}
                watermark={watermark}
                annotations={currentAnnotations}
                onUpdateAnnotations={handleUpdateAnnotations}
              />
            </div>
          )}
        </div>

        {/* AI Co-pilot Drawer - Disabled in Zen Mode */}
        <AIAssistantDrawer
          isOpen={!isZenMode && isAIDrawerOpen}
          onClose={() => setIsAIDrawerOpen(false)}
          latexCode={activeFile?.content || ''}
          diagnostics={parsedDoc.diagnostics}
          onApplyFix={(newLatex) => {
            handleContentChange(newLatex);
            handleCreateSnapshot('AI Applied Fix');
          }}
          onInsertSnippet={handleInsertSnippet}
          aiSettings={aiSettings}
          onSaveAISettings={(newSettings) => {
            setAiSettings(newSettings);
            saveStoredAISettings(newSettings);
          }}
          isOnline={isOnline}
          project={activeProject}
          onUpdateProjectFiles={(newFiles) => {
            if (activeProject) {
              const updatedProject = { ...activeProject, files: newFiles };
              setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? updatedProject : p)));
            }
          }}
          syncSettings={syncSettings}
          onUpdateSyncSettings={handleUpdateSyncSettings}
          focusHistory={focusHistory}
          currentFocusSession={{
            isActive: isFocusActive,
            timeLeft: focusTimeLeft,
            duration: focusDuration,
            type: focusSessionType
          }}
        />
      </div>

      {/* Floating Zen Mode Exit Pill */}
      {isZenMode && (
        <div className="fixed top-3 right-4 z-50 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <button
            onClick={handleToggleZenMode}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/95 hover:bg-slate-850 text-indigo-400 hover:text-indigo-300 border border-indigo-500/40 text-xs font-semibold shadow-2xl backdrop-blur-md transition active:scale-95 group"
            title="Exit Zen Mode (Esc)"
          >
            <Minimize2 className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
            <span>Exit Zen Mode</span>
            <kbd className="text-[9px] bg-slate-800 px-1 py-0.2 rounded text-slate-400 font-mono border border-slate-700">Esc</kbd>
          </button>
        </div>
      )}

      {/* Template Manager Modal */}
      <TemplateManagerModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        activeProject={activeProject}
      />

      {/* Project & Template Management Modal */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        projects={projects}
        activeProjectId={activeProject.id}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onDeleteProject={handleDeleteProject}
        onRenameProject={handleRenameProject}
      />

      {/* Keyboard Shortcuts Help Modal */}
      <HelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
      />

      {/* Document Metadata Modal */}
      <DocMetadataModal
        isOpen={isMetadataModalOpen}
        onClose={() => setIsMetadataModalOpen(false)}
        project={activeProject}
        onUpdateMetadata={handleUpdateMetadata}
        currentContent={activeFile?.content || ''}
        onApplyToFile={handleContentChange}
      />

      {/* Global Application & GitHub Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        initialTab={settingsInitialTab}
        project={activeProject}
        snapshots={snapshots}
        onUpdateProjectFiles={handleUpdateProjectFiles}
        theme={theme}
        onChangeTheme={(t) => {
          setTheme(t);
          saveStoredTheme(t);
        }}
        fontSize={fontSize}
        onChangeFontSize={(size) => {
          setFontSize(size);
          saveStoredFontSize(size);
        }}
        paperSize={paperSize}
        onChangePaperSize={handleUpdatePaperSize}
        isSpellCheckEnabled={isSpellCheckEnabled}
        onToggleSpellCheck={handleToggleSpellCheck}
        aiSettings={aiSettings}
        onUpdateAISettings={(newSettings) => {
          setAiSettings(newSettings);
          saveStoredAISettings(newSettings);
        }}
        watermark={watermark}
        onUpdateWatermark={handleUpdateWatermark}
      />

      {/* Word Goal Reached Celebration Toast */}
      {showGoalToast && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-3 bg-gradient-to-r from-emerald-900/95 to-slate-900 border border-emerald-500/50 p-3.5 px-4 rounded-2xl shadow-2xl backdrop-blur-md animate-in slide-in-from-top-4 duration-300 text-white">
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
            <Trophy className="w-5 h-5 text-amber-300 animate-bounce" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-300">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Word Goal Reached!</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Congratulations! You hit <span className="font-bold text-white">{analysis.wordCount.toLocaleString()}</span> words (Goal: {targetWordCount.toLocaleString()}).
            </p>
          </div>
          <button
            onClick={() => setShowGoalToast(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition ml-2 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Interactive Real-Time LaTeX Linter Inspector Popover */}
      {isLinterDrawerOpen && (
        <div className="fixed bottom-10 left-4 md:left-12 z-50 w-[490px] max-w-[95vw] max-h-[480px] rounded-2xl bg-slate-900/95 border border-slate-700 shadow-2xl flex flex-col overflow-hidden text-xs text-slate-200 animate-in fade-in slide-in-from-bottom-3 duration-200 backdrop-blur-md">
          {/* Popover Header */}
          <div className="p-3 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className={`p-1.5 rounded-lg ${
                  linterSummary.errors > 0
                    ? 'bg-rose-500/20 text-rose-400'
                    : linterSummary.warnings > 0
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-emerald-500/20 text-emerald-400'
                }`}
              >
                {linterSummary.errors > 0 ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="font-bold text-slate-100 flex items-center gap-2">
                  <span>LaTeX Real-Time Linter</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded font-mono bg-slate-800 text-slate-400">
                    {linterDiagnostics.length} {linterDiagnostics.length === 1 ? 'issue' : 'issues'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400">
                  Syntax diagnostics, package optimization, and clean formatting
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsLinterDrawerOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Close linter"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Category Filter Chips */}
          <div className="px-3 py-1.5 bg-slate-950/40 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All Issues', count: linterDiagnostics.length },
              { id: 'syntax', label: 'Syntax', count: linterSummary.syntaxErrors },
              { id: 'unused_package', label: 'Unused Packages', count: linterSummary.unusedPackages },
              { id: 'redundant', label: 'Redundant', count: linterSummary.redundant },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setLinterFilterCategory(tab.id as any)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-medium transition whitespace-nowrap ${
                  linterFilterCategory === tab.id
                    ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.1 rounded-full bg-black/30 text-[9px] font-mono">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Diagnostics Item List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {filteredLinterItems.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <ShieldCheck className="w-8 h-8 mx-auto text-emerald-400 mb-2" />
                <p className="font-semibold text-slate-200">No issues found in this category!</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Your document syntax, package imports, and structure are completely clean.
                </p>
              </div>
            ) : (
              filteredLinterItems.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-700 transition"
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                          item.type === 'error'
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            : item.type === 'warning'
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span className="text-[10px] text-slate-400 capitalize">
                        {item.category?.replace('_', ' ')}
                      </span>
                    </div>

                    {/* Jump to Line Button */}
                    <button
                      onClick={() => {
                        handleJumpToLine(item.line);
                        setIsLinterDrawerOpen(false);
                      }}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white font-mono text-[10px] transition"
                      title={`Jump to line ${item.line} in code editor`}
                    >
                      <span>Line {item.line}</span>
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  </div>

                  <p className="font-medium text-slate-200 text-[11px] leading-snug">
                    {item.message}
                  </p>

                  {item.hint && (
                    <p className="text-[10px] text-slate-400 mt-1 leading-relaxed bg-slate-900/60 p-1.5 rounded-md border border-slate-800/60">
                      💡 {item.hint}
                    </p>
                  )}

                  {item.autoFix && (
                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={() => handleAutoFixLinterItem(item)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[10px] shadow-xs transition"
                      >
                        <Wand2 className="w-2.5 h-2.5" />
                        <span>{item.autoFix.label}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Full-screen Drag & Drop ZIP Overlay */}
      {isDraggingZip && (
        <div className="fixed inset-0 z-50 bg-indigo-950/90 border-4 border-dashed border-sky-400 backdrop-blur-md flex flex-col items-center justify-center text-white p-6 animate-in fade-in duration-150 pointer-events-none">
          <div className="w-16 h-16 rounded-2xl bg-sky-500/20 text-sky-400 border border-sky-400/40 flex items-center justify-center mb-4 animate-bounce">
            <Upload className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white mb-1">
            Drop ZIP Archive to Upload LaTeX Project Directly
          </h2>
          <p className="text-sm text-sky-200">
            TeXPad Pro will automatically extract all .tex files, .bib bibliographies & subfolders
          </p>
        </div>
      )}

      {/* ZIP Upload Success Notification Toast */}
      {importToastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-slate-900 border border-emerald-500/60 p-3 px-5 rounded-2xl shadow-2xl backdrop-blur-md text-white text-xs font-semibold animate-in slide-in-from-top-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{importToastMsg}</span>
          <button onClick={() => setImportToastMsg(null)} className="p-1 text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Offline Mode Floating Banner when disconnected */}
      {!isOnline && (
        <div className="fixed bottom-3 left-4 z-40 flex items-center gap-2 rounded-lg bg-amber-600/90 text-white px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-xs">
          <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
          <span>Offline Mode Active • Client-Side KaTeX & Local Rules running</span>
        </div>
      )}
    </div>
  );
}
