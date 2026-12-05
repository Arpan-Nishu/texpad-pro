import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  Search,
  X,
  Replace,
  Undo2,
  Redo2,
  Sparkles,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  FileText,
  Hash,
  Type,
  Clock,
  Sigma,
  Volume2,
  VolumeX,
  Table as TableIcon,
} from 'lucide-react';
import { EquationPalette } from './EquationPalette';
import { ReadAloudOverlay } from './ReadAloudOverlay';
import { MathQuickInsert } from './MathQuickInsert';
import { TableBuilderModal } from './TableBuilderModal';
import { CompileDiagnostic, EditorTheme, RemotePeerCursor } from '../types';
import { themeConfig } from '../utils/themeConfig';
import { LATEX_SYMBOLS, COMMON_SNIPPETS } from '../utils/latexData';
import { MATH_SHORTCUTS } from '../utils/mathShortcutsData';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { cleanLatexForSpeech } from '../utils/speechUtils';
import Prism from 'prismjs';
import 'prismjs/components/prism-latex';
import { checkSpelling } from '../utils/spellChecker';
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { diffChars } from 'diff';

// Extend Prism LaTeX grammar with a custom "spell-error" pattern
const latexGrammar = Prism.languages.latex as unknown as Record<string, any>;
if (latexGrammar) {
  latexGrammar['spell-error'] = {
    pattern: /\\(?:docomentclass|usepacakge|sectionn|subection|maketitlle|tableofcontnets|bibliographystyll|citee|reff|labell|vpace|hpace|textitt|textbb|textttt|vfilll|hfilll|newlinee|alignn|equatcion)\b|(?:\b(?:teh|recieve|adress|occured|accomodate|definately|goverment|enviroment|truely|untill|wich|beleive|arguement|transfered|refered|commited|wether|writting|beggining|occurence|sucess|tommorrow|neccessary)\b)/i
  };
}


interface CodeEditorProps {
  value: string;
  onChange: (newValue: string) => void;
  fileName: string;
  diagnostics: CompileDiagnostic[];
  theme: EditorTheme;
  onThemeChange: (theme: EditorTheme) => void;
  fontSize: number;
  onAskAIToFix?: () => void;
  onJumpTargetLine?: number | null;
  isSpellCheckEnabled: boolean;
  onToggleSpellCheck: () => void;
  syncSettings?: { enabled: boolean; roomId: string; userName: string };
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  fileName,
  diagnostics,
  theme,
  onThemeChange,
  fontSize,
  onAskAIToFix,
  onJumpTargetLine,
  isSpellCheckEnabled,
  onToggleSpellCheck,
  syncSettings,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);

  // Search & Replace state
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [copied, setCopied] = useState(false);

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; selection: string } | null>(null);

  // History stack for undo/redo
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Cursor position state (Line / Column)
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });

  // Word count goal state
  const [targetWordCount, setTargetWordCount] = useState<number>(0);
  const [hasTextSelection, setHasTextSelection] = useState<boolean>(false);

  const [isPaletteOpen, setIsPaletteOpen] = useState<boolean>(false);
  const [isMathQuickInsertOpen, setIsMathQuickInsertOpen] = useState<boolean>(false);
  const [isTableBuilderOpen, setIsTableBuilderOpen] = useState<boolean>(false);
  const [copiedDoc, setCopiedDoc] = useState<boolean>(false);

  // Collaboration State
  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<any>(null);
  const isSyncingRef = useRef<boolean>(false);
  const [remotePeers, setRemotePeers] = useState<RemotePeerCursor[]>([]);
  const [scrollOffset, setScrollOffset] = useState({ top: 0, left: 0 });
  const mirrorRef = useRef<HTMLDivElement>(null);
  const localColorRef = useRef<string>(
    '#' + ['4f46e5', '06b6d4', '10b981', 'f59e0b', 'ec4899', '8b5cf6'][Math.floor(Math.random() * 6)]
  );
  const [peerOverlays, setPeerOverlays] = useState<
    Array<{
      clientId: number;
      name: string;
      color: string;
      line: number;
      caret: { top: number; left: number };
      selectionRects: Array<{ top: number; left: number; width: number; height: number }>;
    }>
  >([]);
  const [suggestionPosition, setSuggestionPosition] = useState({ top: 0, left: 0 });

  // Initialize Yjs for collaboration & presence awareness
  useEffect(() => {
    if (!syncSettings?.enabled || !syncSettings?.roomId) {
      if (providerRef.current) {
        providerRef.current.destroy();
        providerRef.current = null;
      }
      if (ydocRef.current) {
        ydocRef.current.destroy();
        ydocRef.current = null;
      }
      setRemotePeers([]);
      return;
    }

    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    const provider = new WebrtcProvider(syncSettings.roomId, ydoc, {
      signaling: ['wss://signaling.yjs.dev', 'wss://y-webrtc-signaling-eu.herokuapp.com'],
    });
    providerRef.current = provider;

    // Presence / Awareness: identify local user
    provider.awareness.setLocalStateField('user', {
      name: syncSettings.userName || 'Anonymous',
      color: localColorRef.current,
    });

    // Listen to remote users joining, leaving, and moving cursors
    const awarenessHandler = () => {
      const states = provider.awareness.getStates();
      const peers: RemotePeerCursor[] = [];
      states.forEach((state: any, clientId: number) => {
        if (clientId !== provider.awareness.clientID && state.user && state.cursor) {
          peers.push({
            clientId,
            name: state.user.name || `User ${clientId}`,
            color: state.user.color || '#ec4899',
            line: state.cursor.line || 1,
            col: state.cursor.col || 1,
            start: state.cursor.start ?? 0,
            end: state.cursor.end ?? 0,
            lastActive: state.cursor.updatedAt || Date.now(),
          });
        }
      });
      setRemotePeers(peers);
    };

    provider.awareness.on('change', awarenessHandler);

    const ytext = ydoc.getText('latex');

    // Handle remote updates
    const observeHandler = (_event: Y.YTextEvent) => {
      if (isSyncingRef.current) return;
      
      const newVal = ytext.toString();
      if (newVal !== value) {
        // Update local state without triggering Yjs again
        isSyncingRef.current = true;
        onChange(newVal);
        setTimeout(() => {
          isSyncingRef.current = false;
        }, 0);
      }
    };

    ytext.observe(observeHandler);

    // Initial sync: if local has content and Yjs is empty, seed it
    if (value && ytext.length === 0) {
      ytext.insert(0, value);
    }

    return () => {
      provider.awareness.off('change', awarenessHandler);
      ytext.unobserve(observeHandler);
      provider.destroy();
      ydoc.destroy();
      providerRef.current = null;
      ydocRef.current = null;
      setRemotePeers([]);
    };
  }, [syncSettings?.enabled, syncSettings?.roomId]);

  // Auto-completion state
  const [autocompleteSelectedIndex, setAutocompleteSelectedIndex] = useState<number>(0);

  const autocompleteSuggestions = useMemo(() => {
    const textarea = textareaRef.current;
    if (!textarea) return [];
    const pos = textarea.selectionStart;
    const textBefore = value.substring(0, pos);
    
    const lastBackslashIdx = textBefore.lastIndexOf('\\');
    if (lastBackslashIdx === -1 || pos - lastBackslashIdx > 30) return [];
    
    const query = textBefore.substring(lastBackslashIdx);
    if (query.includes(' ') || query.includes('\n') || query.length < 2) return [];

    const matches: { label: string; code: string; type: string; description?: string; renderCommand?: string }[] = [];

    LATEX_SYMBOLS.forEach((sym) => {
      if (
        sym.command.toLowerCase().startsWith(query.toLowerCase()) ||
        sym.name.toLowerCase().includes(query.toLowerCase().slice(1))
      ) {
        matches.push({
          label: `${sym.command} (${sym.symbol})`,
          code: sym.command,
          type: 'Symbol',
          description: sym.name,
          renderCommand: sym.command,
        });
      }
    });

    MATH_SHORTCUTS.forEach((sc) => {
      if (
        sc.command.toLowerCase().includes(query.toLowerCase()) ||
        sc.name.toLowerCase().includes(query.toLowerCase().slice(1))
      ) {
        matches.push({
          label: `${sc.name} (${sc.command.length > 20 ? sc.command.slice(0, 18) + '...' : sc.command})`,
          code: sc.code,
          type: sc.category === 'complex' ? 'Complex' : 'Math',
          description: sc.description || sc.name,
          renderCommand: sc.command,
        });
      }
    });

    COMMON_SNIPPETS.forEach((snip) => {
      if (
        snip.prefix.toLowerCase().startsWith(query.toLowerCase()) ||
        snip.name.toLowerCase().includes(query.toLowerCase().slice(1))
      ) {
        matches.push({
          label: `${snip.prefix} — ${snip.name}`,
          code: snip.code,
          type: 'Snippet',
          description: snip.description,
          renderCommand: snip.prefix.includes('\\') ? snip.prefix : undefined,
        });
      }
    });

    return matches.slice(0, 8);
  }, [value, cursorPos]);

  // Compute positions of remote peer cursors, selections, and suggestion dropdown
  useEffect(() => {
    if (!mirrorRef.current || !textareaRef.current) {
      setPeerOverlays([]);
      return;
    }

    const mirror = mirrorRef.current;
    const textarea = textareaRef.current;
    const scrollTop = textarea.scrollTop;
    const scrollLeft = textarea.scrollLeft;

    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

    // 1. Calculate local cursor position for autocomplete
    const selectionStart = textarea.selectionStart;
    mirror.style.width = `${textarea.clientWidth}px`;
    mirror.innerHTML =
      escapeHtml(value.slice(0, selectionStart)) + '<span id="local-caret">|</span>';
    const localMarker = mirror.querySelector('#local-caret') as HTMLElement | null;
    if (localMarker) {
      setSuggestionPosition({
        top: localMarker.offsetTop - scrollTop + 20,
        left: localMarker.offsetLeft - scrollLeft + 10,
      });
    }

    // 2. Compute remote peer overlays
    if (remotePeers.length === 0) {
      setPeerOverlays([]);
      return;
    }

    const overlays = remotePeers.map((peer) => {
      const safeStart = Math.max(0, Math.min(value.length, peer.start));
      const safeEnd = Math.max(0, Math.min(value.length, peer.end));

      // Caret position
      mirror.innerHTML =
        escapeHtml(value.slice(0, safeStart)) + '<span id="caret-marker">|</span>';
      const marker = mirror.querySelector('#caret-marker') as HTMLElement | null;
      const caretTop = (marker?.offsetTop ?? 12) - scrollTop;
      const caretLeft = (marker?.offsetLeft ?? 12) - scrollLeft;

      // Selection rects
      const selectionRects: Array<{ top: number; left: number; width: number; height: number }> = [];
      if (safeStart !== safeEnd) {
        const minPos = Math.min(safeStart, safeEnd);
        const maxPos = Math.max(safeStart, safeEnd);
        mirror.innerHTML =
          escapeHtml(value.slice(0, minPos)) +
          '<span id="sel-marker">' +
          escapeHtml(value.slice(minPos, maxPos)) +
          '</span>';
        const selSpan = mirror.querySelector('#sel-marker') as HTMLElement | null;
        if (selSpan) {
          const rects = selSpan.getClientRects();
          const mirrorRect = mirror.getBoundingClientRect();
          for (let i = 0; i < rects.length; i++) {
            const r = rects[i];
            selectionRects.push({
              top: r.top - mirrorRect.top - scrollTop + 12,
              left: r.left - mirrorRect.left - scrollLeft + 12,
              width: r.width,
              height: r.height,
            });
          }
        }
      }

      return {
        clientId: peer.clientId,
        name: peer.name,
        color: peer.color,
        line: peer.line,
        caret: { top: caretTop, left: caretLeft },
        selectionRects,
      };
    });

    setPeerOverlays(overlays);
  }, [remotePeers, value, scrollOffset, fontSize, autocompleteSuggestions]);

  // Handle window resize to keep overlays synced
  useEffect(() => {
    const handleResize = () => {
      handleScroll(); // Trigger update via scrollOffset change
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync local changes to Yjs
  useEffect(() => {
    if (!syncSettings?.enabled || !ydocRef.current || isSyncingRef.current) return;

    const ytext = ydocRef.current.getText('latex');
    const currentYText = ytext.toString();

    if (value !== currentYText) {
      const changes = diffChars(currentYText, value);
      let index = 0;
      ydocRef.current.transact(() => {
        changes.forEach((change) => {
          if (change.added) {
            ytext.insert(index, change.value);
            index += change.value.length;
          } else if (change.removed) {
            ytext.delete(index, change.value.length);
          } else {
            index += change.value.length;
          }
        });
      });
    }
  }, [value, syncSettings?.enabled]);

  // Read Aloud Speech State
  const [readAloudData, setReadAloudData] = useState<{
    text: string;
    sourceType: 'selection' | 'document';
  } | null>(null);

  // Syntax highlighting logic
  const highlightedCode = useMemo(() => {
    // Prism's LaTeX component is loaded via the import above
    const latex = Prism.languages.latex as unknown as Record<string, any>;
    const originalPattern = latex ? latex['spell-error'] : null;
    if (!isSpellCheckEnabled && latex) {
      delete latex['spell-error'];
    }
    
    const html = Prism.highlight(value || '', Prism.languages.latex, 'latex');
    
    // Restore pattern
    if (!isSpellCheckEnabled && latex && originalPattern) {
      latex['spell-error'] = originalPattern;
    }
    
    return html;
  }, [value, isSpellCheckEnabled]);

  useEffect(() => {
    setAutocompleteSelectedIndex(0);
  }, [autocompleteSuggestions.length]);

  const insertAutocomplete = (suggestionCode: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const pos = textarea.selectionStart;
    const textBefore = value.substring(0, pos);
    const lastBackslashIdx = textBefore.lastIndexOf('\\');
    if (lastBackslashIdx === -1) return;

    const nextVal = value.substring(0, lastBackslashIdx) + suggestionCode + value.substring(pos);
    handleValueChange(nextVal);
    setTimeout(() => {
      textarea.focus();
      const newCursor = lastBackslashIdx + suggestionCode.length;
      textarea.selectionStart = textarea.selectionEnd = newCursor;
      updateCursorPosition();
    }, 0);
  };

  // Read Aloud Trigger Handler
  const handleTriggerReadAloud = (forcedText?: string) => {
    let rawText = forcedText;
    let isSel = false;

    if (!rawText) {
      const textarea = textareaRef.current;
      if (textarea && textarea.selectionStart !== textarea.selectionEnd) {
        rawText = textarea.value.substring(textarea.selectionStart, textarea.selectionEnd);
        isSel = true;
      } else {
        rawText = value;
        isSel = false;
      }
    } else {
      isSel = true;
    }

    const cleaned = cleanLatexForSpeech(rawText || '', isSel);
    if (!cleaned.trim()) return;

    setReadAloudData({
      text: cleaned,
      sourceType: isSel ? 'selection' : 'document',
    });
  };

  // Split lines
  const lines = value.split('\n');
  const totalLines = lines.length;

  // Real-time word and character count calculation
  const wordCount = useMemo(() => {
    if (!value.trim()) return 0;
    // Strip LaTeX commands for clean word counting
    const cleaned = value
      .replace(/\\begin\{[\s\S]*?\}/g, ' ')
      .replace(/\\end\{[\s\S]*?\}/g, ' ')
      .replace(/\\[a-zA-Z]+/g, ' ')
      .replace(/[%$#&_{}\\]/g, ' ')
      .trim();
    return cleaned.split(/\s+/).filter(Boolean).length;
  }, [value]);

  const charCount = value.length;

  // Academic Writing Analysis: Top 3 most used words (excluding common stop words)
  const topWords = useMemo(() => {
    if (!value.trim()) return [];
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'with', 
      'is', 'are', 'was', 'were', 'of', 'it', 'this', 'that', 'i', 'you', 'he', 
      'she', 'they', 'we', 'my', 'his', 'her', 'their', 'by', 'from', 'as', 'if'
    ]);
    
    const cleaned = value
      .replace(/\\begin\{[\s\S]*?\}/g, ' ')
      .replace(/\\end\{[\s\S]*?\}/g, ' ')
      .replace(/\\[a-zA-Z]+/g, ' ')
      .replace(/[%$#&_{}\\]/g, ' ')
      .toLowerCase();
    
    const words = cleaned.match(/\b\w{3,}\b/g) || [];
    const counts: Record<string, number> = {};
    
    words.forEach(word => {
      if (!stopWords.has(word)) {
        counts[word] = (counts[word] || 0) + 1;
      }
    });
    
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
  }, [value]);

  const wordProgress = useMemo(() => {
    if (targetWordCount <= 0) return 0;
    return Math.min(100, Math.round((wordCount / targetWordCount) * 100));
  }, [wordCount, targetWordCount]);

  // Sync scrolling between line numbers, textarea, highlighting, and remote cursors
  const handleScroll = () => {
    if (textareaRef.current) {
      const top = textareaRef.current.scrollTop;
      const left = textareaRef.current.scrollLeft;
      setScrollOffset({ top, left });
      
      if (lineNumbersRef.current) {
        lineNumbersRef.current.scrollTop = top;
      }
      if (highlightRef.current) {
        highlightRef.current.scrollTop = top;
        highlightRef.current.scrollLeft = left;
      }
    }
  };

  // Track cursor line and column position and broadcast to WebRTC
  const updateCursorPosition = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const selectionStart = textarea.selectionStart;
    const selectionEnd = textarea.selectionEnd;
    setHasTextSelection(selectionStart !== selectionEnd);
    const textBeforeCursor = value.substring(0, selectionStart);
    const lineIndex = textBeforeCursor.split('\n').length;
    const lastNewlineIdx = textBeforeCursor.lastIndexOf('\n');
    const columnIndex = lastNewlineIdx === -1 ? selectionStart + 1 : selectionStart - lastNewlineIdx;

    setCursorPos({ line: lineIndex, col: columnIndex });

    // Broadcast cursor position and selection range to WebRTC awareness
    if (providerRef.current?.awareness) {
      providerRef.current.awareness.setLocalStateField('cursor', {
        start: selectionStart,
        end: selectionEnd,
        line: lineIndex,
        col: columnIndex,
        updatedAt: Date.now(),
      });
    }
  };

  // Jump to line when triggered from outline or diagnostic
  useEffect(() => {
    if (onJumpTargetLine && textareaRef.current) {
      const lineHeight = fontSize * 1.5;
      const targetScroll = (onJumpTargetLine - 1) * lineHeight - 100;
      textareaRef.current.scrollTop = Math.max(0, targetScroll);
      textareaRef.current.focus();

      // Find character position for cursor
      let charIdx = 0;
      for (let i = 0; i < onJumpTargetLine - 1 && i < lines.length; i++) {
        charIdx += lines[i].length + 1;
      }
      textareaRef.current.setSelectionRange(charIdx, charIdx);
      updateCursorPosition();
    }
  }, [onJumpTargetLine]);

  // Push to history when user stops typing
  const handleValueChange = (newVal: string) => {
    setUndoStack((prev) => [...prev.slice(-40), value]);
    setRedoStack([]);
    onChange(newVal);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [...prev, value]);
    setUndoStack((prev) => prev.slice(0, -1));
    onChange(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev, value]);
    setRedoStack((prev) => prev.slice(0, -1));
    onChange(next);
  };

  // Smart Key Down Handlers (Tab indentation, Auto-closing brackets, Enter indent)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    // Autocomplete navigation
    if (autocompleteSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAutocompleteSelectedIndex((prev) => (prev + 1) % autocompleteSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAutocompleteSelectedIndex((prev) => (prev - 1 + autocompleteSuggestions.length) % autocompleteSuggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const selected = autocompleteSuggestions[autocompleteSelectedIndex];
        if (selected) {
          insertAutocomplete(selected.code);
        }
        return;
      }
    }

    // Ctrl+F / Ctrl+H: Open search/replace
    if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      setShowSearch(true);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
      if (e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else {
        e.preventDefault();
        handleUndo();
      }
      return;
    }

    const { selectionStart, selectionEnd } = textarea;

    // Tab: Insert 2 spaces
    if (e.key === 'Tab') {
      e.preventDefault();
      const nextVal = value.substring(0, selectionStart) + '  ' + value.substring(selectionEnd);
      handleValueChange(nextVal);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = selectionStart + 2;
        updateCursorPosition();
      }, 0);
      return;
    }

    // Auto-closing brackets: { }, ( ), [ ], $ $
    const pairs: Record<string, string> = {
      '{': '}',
      '(': ')',
      '[': ']',
      '$': '$',
    };

    if (pairs[e.key]) {
      e.preventDefault();
      const closeChar = pairs[e.key];
      const selectedText = value.substring(selectionStart, selectionEnd);
      const nextVal =
        value.substring(0, selectionStart) +
        e.key +
        selectedText +
        closeChar +
        value.substring(selectionEnd);

      handleValueChange(nextVal);
      setTimeout(() => {
        textarea.selectionStart = selectionStart + 1;
        textarea.selectionEnd = selectionStart + 1 + selectedText.length;
        updateCursorPosition();
      }, 0);
      return;
    }

    // Smart Enter: auto-indent and auto-close \begin{...}
    if (e.key === 'Enter') {
      const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1;
      const currentLine = value.substring(lineStart, selectionStart);
      const indentMatch = currentLine.match(/^(\s*)/);
      const indent = indentMatch ? indentMatch[1] : '';

      // Check if current line contains \begin{env}
      const beginMatch = currentLine.match(/\\begin\{([a-zA-Z0-9*_-]+)\}/);
      if (beginMatch && !value.substring(selectionStart).includes(`\\end{${beginMatch[1]}}`)) {
        e.preventDefault();
        const envName = beginMatch[1];
        const nextVal =
          value.substring(0, selectionStart) +
          '\n' +
          indent +
          '  \n' +
          indent +
          `\\end{${envName}}` +
          value.substring(selectionEnd);

        handleValueChange(nextVal);
        setTimeout(() => {
          const newPos = selectionStart + 1 + indent.length + 2;
          textarea.selectionStart = textarea.selectionEnd = newPos;
          updateCursorPosition();
        }, 0);
        return;
      }
    }
  };

  // Search & Replace Handlers
  const handleFindNext = () => {
    if (!searchQuery || !textareaRef.current) return;
    const startIdx = textareaRef.current.selectionEnd;
    const idx = value.toLowerCase().indexOf(searchQuery.toLowerCase(), startIdx);
    if (idx !== -1) {
      textareaRef.current.setSelectionRange(idx, idx + searchQuery.length);
      textareaRef.current.focus();
    } else {
      // Loop from start
      const firstIdx = value.toLowerCase().indexOf(searchQuery.toLowerCase(), 0);
      if (firstIdx !== -1) {
        textareaRef.current.setSelectionRange(firstIdx, firstIdx + searchQuery.length);
        textareaRef.current.focus();
      }
    }
  };

  const handleReplaceOne = () => {
    if (!searchQuery || !textareaRef.current) return;
    const { selectionStart, selectionEnd } = textareaRef.current;
    const selected = value.substring(selectionStart, selectionEnd);
    if (selected.toLowerCase() === searchQuery.toLowerCase()) {
      const nextVal = value.substring(0, selectionStart) + replaceQuery + value.substring(selectionEnd);
      handleValueChange(nextVal);
      setTimeout(handleFindNext, 0);
    } else {
      handleFindNext();
    }
  };

  const handleReplaceAll = () => {
    if (!searchQuery) return;
    const regex = new RegExp(searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const nextVal = value.replace(regex, replaceQuery);
    handleValueChange(nextVal);
  };

  // Insert snippet helper
  const insertQuickSnippet = (snippet: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const { selectionStart, selectionEnd } = textarea;
    const nextVal = value.substring(0, selectionStart) + snippet + value.substring(selectionEnd);
    handleValueChange(nextVal);
    setTimeout(() => {
      textarea.focus();
      const cursorOffset = snippet.includes('{}')
        ? snippet.indexOf('{}') + 1
        : snippet.length;
      textarea.selectionStart = textarea.selectionEnd = selectionStart + cursorOffset;
      updateCursorPosition();
    }, 0);
  };

  // Right click context menu handler
  const handleContextMenu = (e: React.MouseEvent) => {
    const selection = window.getSelection()?.toString();
    if (selection && selection.trim()) {
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY, selection });
    }
  };

  // Quick Math / Mobile Touch Buttons
  const QUICK_ACTIONS = [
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
  ];

  // Theme configuration styles are now in themeConfig.ts
  const currentTheme = themeConfig[theme] || themeConfig.dark;

  // Diagnostics map for line markers
  const diagnosticsByLine = new Map<number, CompileDiagnostic>();
  diagnostics.forEach((d) => {
    if (!diagnosticsByLine.has(d.line)) {
      diagnosticsByLine.set(d.line, d);
    }
  });

  return (
    <div
      className={`flex flex-col h-full w-full ${currentTheme.bg} overflow-hidden select-none ${theme === 'light' || theme === 'academic-paper' ? 'theme-light' : ''}`}
      onClick={() => setContextMenu(null)}
    >
      {/* Search & Replace Floating Bar */}
      {showSearch && (
        <div className="bg-slate-900 border-b border-slate-800 px-3 py-2 flex flex-wrap items-center gap-2 z-20 text-xs shadow-lg animate-in slide-in-from-top duration-150">
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-700 rounded-md px-2 py-1">
            <Search className="w-3.5 h-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Find..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleFindNext()}
              className="bg-transparent text-white focus:outline-hidden w-28 md:w-36"
              autoFocus
            />
          </div>
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-700 rounded-md px-2 py-1">
            <Replace className="w-3.5 h-3.5 text-slate-500" />
            <input
              type="text"
              placeholder="Replace with..."
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              className="bg-transparent text-white focus:outline-hidden w-28 md:w-36"
            />
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleFindNext}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded font-medium"
            >
              Next
            </button>
            <button
              onClick={handleReplaceOne}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded font-medium"
            >
              Replace
            </button>
            <button
              onClick={handleReplaceAll}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded font-medium"
            >
              All
            </button>
          </div>
          <button
            onClick={() => setShowSearch(false)}
            className="ml-auto p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Editor Subheader & Mobile Quick Math Ribbon */}
      <div className="bg-slate-900/90 border-b border-slate-800/80 px-2.5 py-1.5 flex items-center justify-between overflow-x-auto gap-2 shrink-0">
        {/* Left: File name + Undo/Redo */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-xs font-mono font-semibold text-slate-300 mr-2 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            {fileName}
          </span>
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30 transition"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-1 rounded text-slate-400 hover:text-white disabled:opacity-30 transition"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {/* WebRTC Active Collaborators Indicator */}
          {syncSettings?.enabled && (
            <div 
              className="flex items-center gap-1.5 ml-2 px-2 py-0.5 rounded-full bg-slate-800/90 border border-indigo-500/30 text-[10px] cursor-pointer hover:bg-slate-700/80 transition"
              title={`Live Collaboration Active in room "${syncSettings.roomId}". Click to copy invite link.`}
              onClick={() => {
                const url = new URL(window.location.href);
                url.searchParams.set('room', syncSettings.roomId);
                navigator.clipboard.writeText(url.toString());
                alert('Invite link copied to clipboard!');
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-slate-400 font-mono text-[9px] hidden xl:inline">{syncSettings.roomId}</span>
              <span className="text-slate-200 font-semibold">
                {remotePeers.length + 1} {remotePeers.length === 0 ? 'active' : 'collaborating'}
              </span>
              {remotePeers.map((peer) => (
                <span
                  key={peer.clientId}
                  className="flex items-center gap-1 px-1.5 py-0.2 rounded text-white text-[9px] font-bold shadow-xs"
                  style={{ backgroundColor: peer.color }}
                  title={`${peer.name} is at Line ${peer.line}, Col ${peer.col}`}
                >
                  <span className="w-1 h-1 rounded-full bg-white" />
                  {peer.name}
                  <span className="opacity-80 font-normal">Ln {peer.line}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Center / Right: Android / Mobile Quick Math Toolbar */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          <button
            onClick={() => setIsPaletteOpen(!isPaletteOpen)}
            className={`px-2 py-1 rounded ${isPaletteOpen ? 'bg-indigo-600 text-white' : 'bg-slate-800/90 text-slate-300'} hover:bg-indigo-600 hover:text-white text-[11px] font-mono transition border border-slate-700/60 shrink-0 shadow-2xs`}
          >
            <Sigma className="w-3 h-3" />
          </button>
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.label}
              onClick={() => insertQuickSnippet(action.code)}
              className="px-2 py-1 rounded bg-slate-800/90 hover:bg-indigo-600 text-slate-300 hover:text-white text-[11px] font-mono transition border border-slate-700/60 shrink-0 shadow-2xs"
            >
              {action.label}
            </button>
          ))}
        </div>

        {/* Text-to-Speech / Read Aloud Button */}
        <button
          onClick={() => handleTriggerReadAloud()}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition border shrink-0 ${
            readAloudData
              ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs'
              : hasTextSelection
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30 shadow-xs'
              : 'bg-slate-800/90 hover:bg-slate-800 border-slate-700/60 text-slate-300 hover:text-white'
          }`}
          title={
            hasTextSelection
              ? 'Text-to-Speech: Read aloud selected text with voice, speed & pitch controls'
              : 'Text-to-Speech: Read aloud selected text or document (SpeechSynthesis API)'
          }
        >
          <Volume2 className={`w-3.5 h-3.5 ${readAloudData ? 'text-amber-300 animate-pulse' : hasTextSelection ? 'text-amber-400' : 'text-indigo-400'}`} />
          <span className="hidden sm:inline">
            {hasTextSelection ? 'Read Selection' : 'Text-to-Speech'}
          </span>
          {hasTextSelection && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          )}
        </button>

        {/* Math Quick Insert Button */}
        <button
          onClick={() => setIsMathQuickInsertOpen(!isMathQuickInsertOpen)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition border shrink-0 ${
            isMathQuickInsertOpen
              ? 'bg-indigo-600 border-indigo-500 text-white shadow-xs'
              : 'bg-slate-800/90 hover:bg-slate-800 border-slate-700/60 text-slate-300 hover:text-white'
          }`}
          title="Math Quick Insert - Fractions, Integrals, Matrices, Symbols"
        >
          <Sigma className="w-3.5 h-3.5 text-purple-400" />
          <span className="hidden md:inline">Math Insert</span>
        </button>

        {/* Table Builder Button */}
        <button
          onClick={() => setIsTableBuilderOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition border shrink-0 bg-slate-800/90 hover:bg-slate-800 border-slate-700/60 text-slate-300 hover:text-white"
          title="Visual Table Builder Modal"
        >
          <TableIcon className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden md:inline">Table Builder</span>
        </button>

        {/* Copy code button */}
        <button
          onClick={() => {
            navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="p-1 rounded text-slate-400 hover:text-white transition shrink-0"
          title="Copy code"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Main Editor Body: Line Numbers + Textarea */}
      <div
        className={`relative flex-1 flex overflow-hidden theme-${theme}`}
        onContextMenu={handleContextMenu}
      >
        {/* Line Numbers Gutter */}
        <div
          ref={lineNumbersRef}
          className={`w-12 md:w-14 ${currentTheme.gutterBg} ${currentTheme.border} border-r select-none py-3 text-right pr-2 text-slate-500 font-mono overflow-hidden shrink-0`}
          style={{ fontSize: `${fontSize - 1}px`, lineHeight: `${fontSize * 1.5}px` }}
        >
          {Array.from({ length: totalLines }).map((_, i) => {
            const lineNum = i + 1;
            const diag = diagnosticsByLine.get(lineNum);

            return (
              <div key={lineNum} className="relative flex items-center justify-end h-[21px]">
                {diag && (
                  <span
                    className="absolute left-1.5 cursor-pointer"
                    title={`${diag.type.toUpperCase()}: ${diag.message}`}
                  >
                    {diag.type === 'error' ? (
                      <XCircle className="w-3 h-3 text-rose-500 fill-rose-500/20" />
                    ) : (
                      <AlertTriangle className="w-3 h-3 text-amber-500 fill-amber-500/20" />
                    )}
                  </span>
                )}
                <span className={diag?.type === 'error' ? 'text-rose-400 font-bold' : ''}>{lineNum}</span>
              </div>
            );
          })}
        </div>

        {/* Equation Palette */}
        <EquationPalette isOpen={isPaletteOpen} onClose={() => setIsPaletteOpen(false)} onInsert={insertQuickSnippet} />

        {/* Context-aware Auto-completion Dropdown */}
        {autocompleteSuggestions.length > 0 && (
          <div
            className="absolute z-50 w-96 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl py-1 text-xs overflow-hidden animate-in fade-in zoom-in-95 duration-100"
            style={{
              top: `${suggestionPosition.top}px`,
              left: `${suggestionPosition.left}px`,
            }}
          >
            <div className="px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider text-slate-400 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>LaTeX Context Suggestion</span>
              </span>
              <span className="text-indigo-400 font-mono">Tab / Enter</span>
            </div>
            <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
              {autocompleteSuggestions.map((s, idx) => (
                <button
                  key={s.code + idx}
                  onClick={() => insertAutocomplete(s.code)}
                  className={`w-full text-left px-3 py-2 rounded-lg flex items-center justify-between gap-3 transition ${
                    idx === autocompleteSelectedIndex ? 'bg-indigo-600 text-white font-semibold shadow-xs' : 'text-slate-200 hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {s.renderCommand ? (
                      <div className={`shrink-0 px-2 py-1 rounded border flex items-center justify-center max-w-[90px] overflow-hidden ${idx === autocompleteSelectedIndex ? 'bg-indigo-700/80 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-200'}`}>
                        <span
                          className="text-xs"
                          dangerouslySetInnerHTML={{
                            __html: (() => {
                              try {
                                return katex.renderToString(s.renderCommand, { throwOnError: false, displayMode: false });
                              } catch (e) {
                                return s.renderCommand;
                              }
                            })(),
                          }}
                        />
                      </div>
                    ) : (
                      <div className={`shrink-0 px-2 py-1 rounded text-[10px] font-mono border ${idx === autocompleteSelectedIndex ? 'bg-indigo-700 border-indigo-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-400'}`}>
                        {s.type}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-mono truncate">{s.label}</div>
                      {s.description && <div className={`text-[10px] truncate ${idx === autocompleteSelectedIndex ? 'text-indigo-200' : 'text-slate-400'}`}>{s.description}</div>}
                    </div>
                  </div>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono shrink-0 ${idx === autocompleteSelectedIndex ? 'bg-indigo-700 text-indigo-100' : 'bg-slate-800 text-slate-400'}`}>
                    {s.type}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 relative overflow-hidden">
          {/* Syntax Highlighting Layer */}
          <pre
            ref={highlightRef}
            className="editor-highlight"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: highlightedCode + '\n' }}
            style={{ fontSize: `${fontSize}px` }}
          />

          {/* Remote Peer Cursors & Selection Highlights Layer */}
          <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
            {peerOverlays.map((peer) => (
              <React.Fragment key={peer.clientId}>
                {/* Remote Selection Highlights */}
                {peer.selectionRects.map((rect, idx) => (
                  <div
                    key={idx}
                    className="absolute rounded-xs pointer-events-none"
                    style={{
                      top: `${rect.top}px`,
                      left: `${rect.left}px`,
                      width: `${rect.width}px`,
                      height: `${rect.height}px`,
                      backgroundColor: `${peer.color}35`,
                      border: `1px solid ${peer.color}55`,
                    }}
                  />
                ))}

                {/* Remote Blinking Caret */}
                <div
                  className="absolute w-[2px] pointer-events-none transition-all duration-75 animate-pulse"
                  style={{
                    top: `${peer.caret.top}px`,
                    left: `${peer.caret.left}px`,
                    height: `${fontSize * 1.5}px`,
                    backgroundColor: peer.color,
                    boxShadow: `0 0 6px ${peer.color}`,
                  }}
                >
                  {/* Remote Collaborator Name Tooltip Tag */}
                  <div
                    className="absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[9px] font-sans font-bold text-white shadow-md whitespace-nowrap flex items-center gap-1 select-none pointer-events-none"
                    style={{ backgroundColor: peer.color }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    <span>{peer.name}</span>
                    <span className="opacity-80 text-[8px] font-mono">Ln {peer.line}</span>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>

          {/* Hidden measurement mirror div for calculating exact character pixel coordinates */}
          <div
            ref={mirrorRef}
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: -9999,
              left: -9999,
              visibility: 'hidden',
              pointerEvents: 'none',
              whiteSpace: 'pre-wrap',
              wordWrap: 'break-word',
              fontFamily: '"JetBrains Mono", "Fira Code", Menlo, Monaco, Consolas, monospace',
              fontSize: `${fontSize}px`,
              lineHeight: 1.5,
              tabSize: 2,
              padding: '12px',
              boxSizing: 'border-box',
              width: textareaRef.current ? `${textareaRef.current.clientWidth}px` : '100%',
            }}
          />
          
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => handleValueChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onKeyUp={updateCursorPosition}
            onClick={updateCursorPosition}
            onSelect={updateCursorPosition}
            onScroll={handleScroll}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            className="editor-textarea"
            style={{
              fontSize: `${fontSize}px`,
              caretColor: theme === 'light' || theme === 'academic-paper' ? '#000' : '#fff',
            }}
          />

          {/* Quick Floating Text-to-Speech Pill on Active Selection */}
          {hasTextSelection && !readAloudData && (
            <div className="absolute top-3 right-4 z-20 animate-in fade-in zoom-in-95 duration-100">
              <button
                onClick={() => handleTriggerReadAloud()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-xl shadow-indigo-600/30 border border-indigo-400/40 transition active:scale-95 cursor-pointer"
                title="Read aloud selected text with SpeechSynthesis (controls for voice, speed & pitch)"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                <span>Speak Selection</span>
              </button>
            </div>
          )}
        </div>

        {/* Context Menu on Right Click */}
        {contextMenu && (
          <div
            className="fixed z-50 w-44 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl py-1 text-xs text-slate-200 animate-in fade-in duration-100"
            style={{ top: contextMenu.y, left: contextMenu.x }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-1 text-[10px] uppercase tracking-wider font-semibold text-slate-400 border-b border-slate-800">
              Selection AI Tools
            </div>
            {onAskAIToFix && (
              <button
                onClick={() => {
                  setContextMenu(null);
                  onAskAIToFix();
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-800 transition flex items-center gap-2 text-indigo-300 font-medium"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Fix / Polish Selection</span>
              </button>
            )}
            <button
              onClick={() => {
                const sel = contextMenu.selection;
                setContextMenu(null);
                handleTriggerReadAloud(sel);
              }}
              className="w-full text-left px-3 py-2 hover:bg-slate-800 transition flex items-center gap-2 text-indigo-300 font-medium"
            >
              <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>Read Aloud Selection</span>
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(contextMenu.selection);
                setContextMenu(null);
              }}
              className="w-full text-left px-3 py-2 hover:bg-slate-800 transition flex items-center gap-2"
            >
              <Copy className="w-3.5 h-3.5 text-slate-400" />
              <span>Copy Selection</span>
            </button>
            <button
              onClick={() => setContextMenu(null)}
              className="w-full text-left px-3 py-1.5 hover:bg-slate-800 text-slate-400 border-t border-slate-800 mt-1"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Read Aloud Playback Control Overlay */}
        {readAloudData && (
          <ReadAloudOverlay
            textToRead={readAloudData.text}
            selectedText={readAloudData.sourceType === 'selection' ? readAloudData.text : undefined}
            sourceType={readAloudData.sourceType}
            onClose={() => setReadAloudData(null)}
          />
        )}

        {/* Math Quick Insert Panel */}
        <MathQuickInsert
          isOpen={isMathQuickInsertOpen}
          onClose={() => setIsMathQuickInsertOpen(false)}
          onInsert={insertQuickSnippet}
        />

        {/* Table Builder Modal */}
        <TableBuilderModal
          isOpen={isTableBuilderOpen}
          onClose={() => setIsTableBuilderOpen(false)}
          onInsertTable={insertQuickSnippet}
        />
      </div>

      {/* Real-time Status Bar (Diagnostics + Word & Character Counter + Line/Col Position) */}
      <div className="bg-slate-900 border-t border-slate-800/80 px-3 py-1.5 flex flex-wrap items-center justify-between text-xs gap-2 shrink-0 z-10 select-none">
        {/* Left: Compile Diagnostics or Error Summary */}
        <div className="flex items-center gap-2 truncate">
          {diagnostics.length > 0 ? (
            <>
              {diagnostics[0].type === 'error' ? (
                <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span className="font-semibold text-slate-300 font-mono text-[11px] shrink-0">
                Line {diagnostics[0].line}:
              </span>
              <span className="text-slate-300 truncate text-[11px]">{diagnostics[0].message}</span>
              {onAskAIToFix && (
                <button
                  onClick={onAskAIToFix}
                  className="ml-1.5 flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[10px] shadow-2xs transition shrink-0"
                >
                  <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                  <span>Fix AI</span>
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-medium">
              <Check className="w-3.5 h-3.5" />
              <span>Clean syntax • Ready to compile</span>
            </div>
          )}
          {syncSettings?.enabled && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 animate-in fade-in zoom-in duration-300">
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></div>
              <span className="text-[9px] font-bold uppercase tracking-widest">Live Sync</span>
              <span className="text-[9px] opacity-70">Room: {syncSettings.roomId}</span>
            </div>
          )}
        </div>

        {/* Right: Real-time Word & Character Counter + Line/Column Position */}
        <div className="flex items-center gap-3 text-slate-400 font-mono text-[11px] shrink-0 ml-auto">
          {/* Spell Check Toggle */}
          <button
            onClick={onToggleSpellCheck}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded border transition ${
              isSpellCheckEnabled 
                ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-300 hover:bg-indigo-600/30' 
                : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-300'
            }`}
            title={isSpellCheckEnabled ? "Spell Check Enabled (Wavy underline on errors)" : "Spell Check Disabled"}
          >
            <Sparkles className={`w-3 h-3 ${isSpellCheckEnabled ? 'text-amber-400' : 'text-slate-500'}`} />
            <span className="text-[9px] uppercase font-bold tracking-wider">Spell Check</span>
          </button>

          <div className="h-4 w-px bg-slate-800"></div>

          {/* Word Counter */}
          <div className="flex items-center gap-3 bg-slate-950/60 border border-slate-800 rounded px-2.5 py-1" title="Real-time Word Count & Goal">
            <div className="flex items-center gap-1.5 border-r border-slate-800 pr-2.5 mr-0.5">
              <Type className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-bold text-slate-100">{wordCount.toLocaleString()}</span>
              <span className="text-slate-500 text-[10px] uppercase font-bold tracking-tight">words</span>
              {targetWordCount > 0 && (
                <div className="relative flex items-center justify-center w-3 h-3 ml-1" title={`Goal Progress: ${wordProgress}%`}>
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="2" fill="transparent" className="text-slate-800" />
                    <circle 
                      cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="2" fill="transparent" 
                      strokeDasharray={2 * Math.PI * 5} 
                      strokeDashoffset={2 * Math.PI * 5 * (1 - Math.min(1, wordProgress / 100))} 
                      strokeLinecap="round"
                      className={`transition-all duration-500 ${wordProgress >= 100 ? 'text-emerald-500' : 'text-indigo-500'}`} 
                    />
                  </svg>
                  {wordProgress >= 100 && <Check className="absolute w-2 h-2 text-emerald-500" />}
                </div>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-slate-500 text-[10px] uppercase font-bold tracking-tight">Goal:</span>
              <input
                type="number"
                placeholder="Target..."
                value={targetWordCount || ''}
                onChange={(e) => setTargetWordCount(parseInt(e.target.value, 10) || 0)}
                className="w-16 bg-slate-900/50 border border-slate-700/50 rounded px-1.5 py-0.5 text-slate-200 focus:outline-none focus:border-indigo-500 transition text-[10px] font-bold"
              />
              {targetWordCount > 0 && (
                <div className="flex items-center gap-1.5 ml-1">
                  <span className={`text-[10px] font-bold ${wordProgress >= 100 ? 'text-emerald-400' : 'text-indigo-400'}`}>
                    {wordProgress}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Academic Style: Top Words */}
          {topWords.length > 0 && (
            <div className="hidden lg:flex items-center gap-2 bg-slate-950/60 border border-slate-800 rounded px-2.5 py-1" title="Top 3 Most Used Words (Academic Style)">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-500 text-[10px] uppercase font-bold tracking-tight mr-1">Frequent:</span>
              <div className="flex items-center gap-2">
                {topWords.map(([word, count]) => (
                  <span key={word} className="flex items-center gap-1">
                    <span className="text-slate-200 font-bold">{word}</span>
                    <span className="text-[10px] text-slate-500">({count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Character Counter */}
          <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-800 rounded px-2.5 py-1" title="Real-time Character Count">
            <Hash className="w-3.5 h-3.5 text-purple-400" />
            <span className="font-bold text-slate-100">{charCount.toLocaleString()}</span>
            <span className="text-slate-500 text-[10px] uppercase font-bold tracking-tight">chars</span>
          </div>

          {/* Reading Time */}
          <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-800 rounded px-2.5 py-1" title="Estimated Reading Time">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-bold text-slate-100">{Math.max(1, Math.ceil(wordCount / 200))} min</span>
            <span className="text-slate-500 text-[10px] uppercase font-bold tracking-tight">read</span>
          </div>


          {/* Line and Column Position */}
          <div className="hidden sm:flex items-center gap-1 text-slate-400 font-bold">
            <span>Ln {cursorPos.line}, Col {cursorPos.col}</span>
          </div>

          {/* Copy to Clipboard (Entire Document) */}
          <button
            onClick={() => {
              navigator.clipboard.writeText(value);
              setCopiedDoc(true);
              setTimeout(() => setCopiedDoc(false), 2000);
            }}
            className="flex items-center gap-1.5 px-2 py-1 rounded bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition active:scale-95 text-[11px]"
            title="Copy entire document content to clipboard"
          >
            {copiedDoc ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[10px] text-emerald-400 font-bold">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] hidden sm:inline">Copy All</span>
              </>
            )}
          </button>

          {/* Theme Cycle */}
          <button
            onClick={() => {
              const themes: EditorTheme[] = ['dark', 'light', 'dracula', 'nord', 'monokai', 'solarized-dark', 'academic-paper'];
              const currentIndex = themes.indexOf(theme);
              const nextTheme = themes[(currentIndex + 1) % themes.length];
              onThemeChange(nextTheme);
            }}
            className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-800 rounded px-2.5 py-1 hover:bg-slate-800 cursor-pointer"
            title="Cycle Editor Theme"
          >
            <Type className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-bold text-slate-100 uppercase">{theme}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
