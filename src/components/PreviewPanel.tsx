import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Printer,
  Layout,
  Eye,
  StickyNote,
  Highlighter,
  MessageSquare,
  CheckCircle,
  Trash2,
  X,
  Edit3,
  Check,
  ChevronRight,
  Filter,
  PenTool,
  Pencil,
  Eraser,
  RotateCcw,
  MousePointer,
  Sparkles,
} from 'lucide-react';
import { ParsedDocument } from '../utils/latexParser';
import { PdfPreset, PdfAnnotation, PdfAnnotationPoint, PdfWatermarkSettings } from '../types';

interface PreviewPanelProps {
  parsed: ParsedDocument;
  onJumpToLine: (line: number) => void;
  onPrintPdf: () => void;
  isCompiling: boolean;
  onRecompile: () => void;
  paperSize: 'letter' | 'a4';
  onChangePaperSize: (size: 'letter' | 'a4') => void;
  pdfPreset: PdfPreset;
  watermark?: PdfWatermarkSettings;
  annotations?: PdfAnnotation[];
  onUpdateAnnotations?: (annotations: PdfAnnotation[]) => void;
}

const COLOR_MAP: Record<PdfAnnotation['color'], {
  bg: string;
  border: string;
  tint: string;
  text: string;
  dot: string;
  pin: string;
  ring: string;
}> = {
  yellow: {
    bg: 'bg-amber-400',
    border: 'border-amber-400',
    tint: 'bg-amber-400/25',
    text: 'text-amber-800 dark:text-amber-300',
    dot: 'bg-amber-400',
    pin: 'bg-amber-500 text-amber-950',
    ring: 'ring-amber-400',
  },
  green: {
    bg: 'bg-emerald-400',
    border: 'border-emerald-400',
    tint: 'bg-emerald-400/25',
    text: 'text-emerald-800 dark:text-emerald-300',
    dot: 'bg-emerald-400',
    pin: 'bg-emerald-500 text-white',
    ring: 'ring-emerald-400',
  },
  blue: {
    bg: 'bg-sky-400',
    border: 'border-sky-400',
    tint: 'bg-sky-400/25',
    text: 'text-sky-800 dark:text-sky-300',
    dot: 'bg-sky-400',
    pin: 'bg-sky-500 text-white',
    ring: 'ring-sky-400',
  },
  pink: {
    bg: 'bg-rose-400',
    border: 'border-rose-400',
    tint: 'bg-rose-400/25',
    text: 'text-rose-800 dark:text-rose-300',
    dot: 'bg-rose-400',
    pin: 'bg-rose-500 text-white',
    ring: 'ring-rose-400',
  },
  purple: {
    bg: 'bg-purple-400',
    border: 'border-purple-400',
    tint: 'bg-purple-400/25',
    text: 'text-purple-800 dark:text-purple-300',
    dot: 'bg-purple-400',
    pin: 'bg-purple-500 text-white',
    ring: 'ring-purple-400',
  },
  red: {
    bg: 'bg-rose-500',
    border: 'border-rose-500',
    tint: 'bg-rose-500/25',
    text: 'text-rose-800 dark:text-rose-300',
    dot: 'bg-rose-500',
    pin: 'bg-rose-600 text-white',
    ring: 'ring-rose-500',
  },
  black: {
    bg: 'bg-slate-900',
    border: 'border-slate-700',
    tint: 'bg-slate-900/25',
    text: 'text-slate-900 dark:text-slate-100',
    dot: 'bg-slate-900',
    pin: 'bg-slate-900 text-white',
    ring: 'ring-slate-700',
  },
};

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
  parsed,
  onJumpToLine,
  onPrintPdf,
  isCompiling: _isCompiling,
  onRecompile: _onRecompile,
  paperSize,
  onChangePaperSize,
  pdfPreset,
  watermark,
  annotations = [],
  onUpdateAnnotations,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [isPageView, setIsPageView] = useState<boolean>(true);

  // PDF Annotation & Freehand Canvas Ink state
  const [annotationTool, setAnnotationTool] = useState<'none' | 'note' | 'highlight' | 'pen' | 'highlighter_pen' | 'eraser'>('none');
  const [inkColor, setInkColor] = useState<string>('#ef4444');
  const [inkWidth, setInkWidth] = useState<number>(3);
  const [currentInkPoints, setCurrentInkPoints] = useState<PdfAnnotationPoint[]>([]);
  const [isDrawingInk, setIsDrawingInk] = useState<boolean>(false);

  const [isAnnotationsDrawerOpen, setIsAnnotationsDrawerOpen] = useState<boolean>(false);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'resolved'>('all');

  // Draft annotation creation state
  const [draftNote, setDraftNote] = useState<{
    x: number;
    y: number;
    width?: number;
    height?: number;
    type: 'note' | 'highlight';
    comment: string;
    color: PdfAnnotation['color'];
    author: string;
  } | null>(null);

  // Dragging state for highlight box
  const [isDraggingHighlight, setIsDraggingHighlight] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);

  // Inline comment editing
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState<string>('');

  const paperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Canvas stroke drawing helper
  const drawInkStroke = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      points: PdfAnnotationPoint[],
      color: string,
      width: number,
      opacity: number,
      canvasWidth: number,
      canvasHeight: number
    ) => {
      if (!points || points.length === 0) return;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.globalAlpha = opacity;

      ctx.beginPath();
      const firstX = (points[0].x / 100) * canvasWidth;
      const firstY = (points[0].y / 100) * canvasHeight;
      ctx.moveTo(firstX, firstY);

      if (points.length === 1) {
        ctx.arc(firstX, firstY, width / 2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        for (let i = 1; i < points.length - 1; i++) {
          const p1 = points[i];
          const p2 = points[i + 1];
          const midX = ((p1.x + p2.x) / 2 / 100) * canvasWidth;
          const midY = ((p1.y + p2.y) / 2 / 100) * canvasHeight;
          const p1X = (p1.x / 100) * canvasWidth;
          const p1Y = (p1.y / 100) * canvasHeight;
          ctx.quadraticCurveTo(p1X, p1Y, midX, midY);
        }
        const last = points[points.length - 1];
        ctx.lineTo((last.x / 100) * canvasWidth, (last.y / 100) * canvasHeight);
        ctx.stroke();
      }

      ctx.restore();
    },
    []
  );

  // Sync canvas size and draw all ink annotations
  useEffect(() => {
    const canvas = canvasRef.current;
    const paper = paperRef.current;
    if (!canvas || !paper) return;

    const width = paper.clientWidth;
    const height = paper.clientHeight;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    // Draw saved ink annotations
    const inkAnns = annotations.filter((a) => a.type === 'ink' && a.points && a.points.length > 0);
    for (const ann of inkAnns) {
      drawInkStroke(
        ctx,
        ann.points!,
        ann.strokeColor || '#ef4444',
        ann.strokeWidth || 3,
        ann.opacity ?? 1.0,
        width,
        height
      );
    }

    // Draw live stroke being created
    if (currentInkPoints.length > 0) {
      const isHighlighter = annotationTool === 'highlighter_pen';
      const strokeColor = inkColor;
      const strokeWidth = isHighlighter ? Math.max(inkWidth * 3, 14) : inkWidth;
      const opacity = isHighlighter ? 0.4 : 1.0;
      drawInkStroke(ctx, currentInkPoints, strokeColor, strokeWidth, opacity, width, height);
    }
  }, [annotations, currentInkPoints, annotationTool, inkColor, inkWidth, paperSize, zoom, isPageView, drawInkStroke]);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 25, 200));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 25, 25));
  const handleResetZoom = () => setZoom(100);

  // Convert client coordinates to relative percentages (0-100%)
  const getRelativePercent = (clientX: number, clientY: number) => {
    if (!paperRef.current) return { x: 0, y: 0 };
    const rect = paperRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    return {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    };
  };

  // Freehand Ink Drawing Handlers
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (annotationTool === 'pen' || annotationTool === 'highlighter_pen') {
      e.stopPropagation();
      e.preventDefault();
      const pos = getRelativePercent(e.clientX, e.clientY);
      setIsDrawingInk(true);
      setCurrentInkPoints([pos]);
    } else if (annotationTool === 'eraser') {
      handleEraseAtPos(e.clientX, e.clientY);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDrawingInk && (annotationTool === 'pen' || annotationTool === 'highlighter_pen')) {
      e.stopPropagation();
      e.preventDefault();
      const pos = getRelativePercent(e.clientX, e.clientY);
      setCurrentInkPoints((prev) => [...prev, pos]);
    } else if (e.buttons === 1 && annotationTool === 'eraser') {
      handleEraseAtPos(e.clientX, e.clientY);
    }
  };

  const handleCanvasMouseUp = () => {
    if (isDrawingInk && (annotationTool === 'pen' || annotationTool === 'highlighter_pen')) {
      setIsDrawingInk(false);
      if (currentInkPoints.length > 0) {
        const isHighlighter = annotationTool === 'highlighter_pen';
        const newAnn: PdfAnnotation = {
          id: `ann_ink_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          x: currentInkPoints[0].x,
          y: currentInkPoints[0].y,
          type: 'ink',
          color: 'red',
          strokeColor: inkColor,
          strokeWidth: isHighlighter ? Math.max(inkWidth * 3, 14) : inkWidth,
          opacity: isHighlighter ? 0.4 : 1.0,
          points: currentInkPoints,
          comment: isHighlighter ? 'Ink Highlight' : 'Freehand Ink Annotation',
          author: 'Reviewer',
          createdAt: Date.now(),
        };

        if (onUpdateAnnotations) {
          onUpdateAnnotations([...annotations, newAnn]);
        }
      }
      setCurrentInkPoints([]);
    }
  };

  const handleEraseAtPos = (clientX: number, clientY: number) => {
    if (!onUpdateAnnotations || annotations.length === 0) return;
    const pos = getRelativePercent(clientX, clientY);

    const filtered = annotations.filter((a) => {
      if (a.type === 'ink' && a.points) {
        return !a.points.some((pt) => Math.abs(pt.x - pos.x) < 3.5 && Math.abs(pt.y - pos.y) < 3.5);
      }
      return !(Math.abs(a.x - pos.x) < 4 && Math.abs(a.y - pos.y) < 4);
    });

    if (filtered.length !== annotations.length) {
      onUpdateAnnotations(filtered);
    }
  };

  const handleUndoLastInk = () => {
    if (!onUpdateAnnotations) return;
    const inkIndices = annotations
      .map((a, i) => (a.type === 'ink' ? i : -1))
      .filter((i) => i !== -1);
    if (inkIndices.length > 0) {
      const lastInkIndex = inkIndices[inkIndices.length - 1];
      const updated = annotations.filter((_, idx) => idx !== lastInkIndex);
      onUpdateAnnotations(updated);
    }
  };

  const handlePaperMouseDown = (e: React.MouseEvent) => {
    if (annotationTool === 'highlight') {
      const pos = getRelativePercent(e.clientX, e.clientY);
      setIsDraggingHighlight(true);
      setDragStart(pos);
      setDragCurrent(pos);
    }
  };

  const handlePaperMouseMove = (e: React.MouseEvent) => {
    if (isDraggingHighlight && dragStart) {
      const pos = getRelativePercent(e.clientX, e.clientY);
      setDragCurrent(pos);
    }
  };

  const handlePaperMouseUp = () => {
    if (isDraggingHighlight && dragStart && dragCurrent) {
      const minX = Math.min(dragStart.x, dragCurrent.x);
      const minY = Math.min(dragStart.y, dragCurrent.y);
      const width = Math.abs(dragCurrent.x - dragStart.x);
      const height = Math.abs(dragCurrent.y - dragStart.y);

      setIsDraggingHighlight(false);
      setDragStart(null);
      setDragCurrent(null);

      // Only create highlight if user dragged a meaningful region (> 1% size)
      if (width > 1.5 || height > 0.8) {
        setDraftNote({
          x: minX,
          y: minY,
          width,
          height,
          type: 'highlight',
          comment: '',
          color: 'yellow',
          author: 'Reviewer',
        });
      }
    }
  };

  // SyncTeX click on preview: extracts data-line attribute and notifies editor
  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (annotationTool !== 'none') return;

    let target = e.target as HTMLElement | null;
    while (target && target !== e.currentTarget) {
      const lineAttr = target.getAttribute('data-line');
      if (lineAttr) {
        const line = parseInt(lineAttr, 10);
        if (!isNaN(line)) {
          onJumpToLine(line);
          break;
        }
      }
      target = target.parentElement;
    }
  };

  const handlePaperClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (annotationTool === 'note') {
      const pos = getRelativePercent(e.clientX, e.clientY);
      setDraftNote({
        x: pos.x,
        y: pos.y,
        type: 'note',
        comment: '',
        color: 'yellow',
        author: 'Reviewer',
      });
      return;
    }

    if (annotationTool === 'none') {
      handlePreviewClick(e);
    }
  };

  const handleSaveDraft = () => {
    if (!draftNote || !draftNote.comment.trim()) return;

    const newAnnotation: PdfAnnotation = {
      id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      x: draftNote.x,
      y: draftNote.y,
      width: draftNote.width,
      height: draftNote.height,
      type: draftNote.type,
      color: draftNote.color,
      comment: draftNote.comment.trim(),
      author: draftNote.author.trim() || 'Reviewer',
      createdAt: Date.now(),
      resolved: false,
    };

    const next = [...annotations, newAnnotation];
    onUpdateAnnotations?.(next);
    setDraftNote(null);
    setAnnotationTool('none');
    setSelectedAnnotationId(newAnnotation.id);
  };

  const handleToggleResolve = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = annotations.map((a) => (a.id === id ? { ...a, resolved: !a.resolved } : a));
    onUpdateAnnotations?.(next);
  };

  const handleDeleteAnnotation = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = annotations.filter((a) => a.id !== id);
    onUpdateAnnotations?.(next);
    if (selectedAnnotationId === id) setSelectedAnnotationId(null);
  };

  const handleSaveEditComment = (id: string) => {
    if (!editingCommentText.trim()) return;
    const next = annotations.map((a) =>
      a.id === id ? { ...a, comment: editingCommentText.trim() } : a
    );
    onUpdateAnnotations?.(next);
    setEditingCommentId(null);
    setEditingCommentText('');
  };

  const filteredAnnotations = useMemo(() => {
    if (filterStatus === 'active') return annotations.filter((a) => !a.resolved);
    if (filterStatus === 'resolved') return annotations.filter((a) => a.resolved);
    return annotations;
  }, [annotations, filterStatus]);

  const selectedAnnotation = useMemo(() => {
    return annotations.find((a) => a.id === selectedAnnotationId) || null;
  }, [annotations, selectedAnnotationId]);

  return (
    <div className="flex flex-col h-full w-full bg-slate-950 border-l border-slate-800 select-none overflow-hidden relative">
      <style>{`
        /* Draft Mode: Line Numbers */
        .pdf-preset-draft .prose {
          counter-reset: line;
        }
        .pdf-preset-draft .prose > * {
          position: relative;
          padding-left: 2.5rem;
        }
        .pdf-preset-draft .prose > *:before {
          counter-increment: line;
          content: counter(line);
          position: absolute;
          left: 0;
          top: 0;
          color: #94a3b8;
          font-family: monospace;
          font-size: 0.75rem;
          width: 2rem;
          text-align: right;
          border-right: 1px solid #e2e8f0;
          padding-right: 0.5rem;
          user-select: none;
        }

        /* Final Mode: Academic Formatting */
        .pdf-preset-final .latex-paper {
          font-family: "Times New Roman", Times, serif !important;
        }
        .pdf-preset-final .prose {
          font-size: 11pt !important;
          line-height: 1.5 !important;
          text-align: justify !important;
        }
        
        /* Diagonal Watermark Overlay */
        .watermark-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          z-index: 10;
          user-select: none;
        }
        .watermark-text {
          font-size: 5rem;
          font-weight: 900;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: rgba(239, 68, 68, 0.12);
          transform: rotate(-30deg);
          white-space: nowrap;
          user-select: none;
        }

        @media print {
          .pdf-preset-final .latex-paper {
            margin: 1in !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          .pdf-preset-draft .prose > *:before {
            display: block !important;
          }
          .watermark-layer {
            position: absolute !important;
            inset: 0 !important;
            z-index: 9999 !important;
            pointer-events: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .watermark-text {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print-annotation {
            display: none !important;
          }
        }
      `}</style>

      {/* Top Controls Toolbar */}
      <div className="h-10 bg-slate-900 border-b border-slate-800 px-3 flex items-center justify-between shrink-0 text-xs">
        {/* Left: Document stats */}
        <div className="flex items-center gap-3 text-slate-400">
          <span className="flex items-center gap-1 font-medium text-slate-300">
            <Eye className="w-3.5 h-3.5 text-sky-400" />
            <span>PDF Preview</span>
          </span>
          <span className="h-3 w-px bg-slate-800"></span>
          <span className="hidden sm:inline font-mono text-[11px]">
            {parsed.wordCount} words
          </span>
          <span className="hidden md:inline font-mono text-[11px]">
            {parsed.equationCount} equations
          </span>
        </div>

        {/* Center: PDF Annotation & Freehand Ink Tools */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
          {/* Pointer Tool */}
          <button
            onClick={() => {
              setAnnotationTool('none');
              setDraftNote(null);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] font-medium ${
              annotationTool === 'none'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
            title="Pointer Mode (Click text to jump to code line)"
          >
            <MousePointer className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Select</span>
          </button>

          {/* Sticky Note Tool */}
          <button
            onClick={() => {
              setAnnotationTool(annotationTool === 'note' ? 'none' : 'note');
              setDraftNote(null);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] font-medium ${
              annotationTool === 'note'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
            title="Sticky Note Tool (Click anywhere on document to drop note pin)"
          >
            <StickyNote className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Note</span>
          </button>

          {/* Highlight Box Tool */}
          <button
            onClick={() => {
              setAnnotationTool(annotationTool === 'highlight' ? 'none' : 'highlight');
              setDraftNote(null);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] font-medium ${
              annotationTool === 'highlight'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
            title="Highlight Region Box (Drag over area)"
          >
            <Highlighter className="w-3.5 h-3.5 text-indigo-300" />
            <span className="hidden sm:inline">Box</span>
          </button>

          {/* Freehand Pen Tool */}
          <button
            onClick={() => {
              setAnnotationTool(annotationTool === 'pen' ? 'none' : 'pen');
              setDraftNote(null);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] font-medium ${
              annotationTool === 'pen'
                ? 'bg-rose-600 text-white shadow-xs font-semibold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
            title="Freehand Ink Pen (Draw smooth ink strokes directly on paper)"
          >
            <PenTool className="w-3.5 h-3.5 text-rose-300" />
            <span className="hidden sm:inline">Ink Pen</span>
          </button>

          {/* Ink Highlighter Tool */}
          <button
            onClick={() => {
              setAnnotationTool(annotationTool === 'highlighter_pen' ? 'none' : 'highlighter_pen');
              setDraftNote(null);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] font-medium ${
              annotationTool === 'highlighter_pen'
                ? 'bg-amber-500 text-slate-950 shadow-xs font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
            title="Freehand Marker Highlighter (Draw semi-transparent highlight strokes)"
          >
            <Pencil className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Marker</span>
          </button>

          {/* Eraser Tool */}
          <button
            onClick={() => {
              setAnnotationTool(annotationTool === 'eraser' ? 'none' : 'eraser');
              setDraftNote(null);
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] font-medium ${
              annotationTool === 'eraser'
                ? 'bg-slate-700 text-rose-400 border border-rose-500/50 shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
            title="Eraser (Click or drag over ink strokes to erase)"
          >
            <Eraser className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden sm:inline">Eraser</span>
          </button>

          {/* Undo Ink Stroke */}
          <button
            onClick={handleUndoLastInk}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Undo Last Freehand Stroke"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Drawer Toggle */}
          <button
            onClick={() => setIsAnnotationsDrawerOpen(!isAnnotationsDrawerOpen)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg transition text-[11px] font-medium ${
              isAnnotationsDrawerOpen
                ? 'bg-slate-800 text-sky-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
            title="View All Notes & Annotations List"
          >
            <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
            <span>{annotations.length}</span>
          </button>
        </div>

        {/* Right: Zoom & Paper & Print */}
        <div className="flex items-center gap-1.5">
          {/* Page view toggle */}
          <button
            onClick={() => setIsPageView(!isPageView)}
            className={`p-1.5 rounded transition ${
              isPageView ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
            title={isPageView ? 'Switch to Continuous Flow' : 'Switch to Page Sheet View'}
          >
            <Layout className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-slate-800"></span>

          {/* Zoom controls */}
          <button
            onClick={handleZoomOut}
            className="p-1.5 rounded text-slate-400 hover:bg-slate-800 hover:text-white transition"
            title="Zoom out (-25%)"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleResetZoom}
            className="px-1.5 py-0.5 rounded text-[11px] font-mono text-slate-300 hover:bg-slate-800"
            title="Reset zoom to 100%"
          >
            {zoom}%
          </button>
          <button
            onClick={handleZoomIn}
            className="p-1.5 rounded text-slate-400 hover:bg-slate-800 hover:text-white transition"
            title="Zoom in (+25%)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-slate-800"></span>

          {/* Paper Size selector */}
          <div className="flex items-center bg-slate-800 rounded p-0.5 border border-slate-700">
            <button
              onClick={() => onChangePaperSize('letter')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition ${
                paperSize === 'letter' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="US Letter Paper"
            >
              Letter
            </button>
            <button
              onClick={() => onChangePaperSize('a4')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition ${
                paperSize === 'a4' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="A4 Paper"
            >
              A4
            </button>
          </div>

          <span className="h-4 w-px bg-slate-800"></span>

          {/* 1-Click Print to PDF Button */}
          <button
            onClick={onPrintPdf}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition shadow-sm shadow-emerald-600/20 active:scale-95"
            title="Print to PDF / Export offline PDF"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export PDF</span>
          </button>
        </div>
      </div>

      {/* Sub-toolbar: Active Pen & Marker Options Bar */}
      {(annotationTool === 'pen' || annotationTool === 'highlighter_pen') && (
        <div className="h-9 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0 text-xs text-slate-300 animate-in slide-in-from-top-1 duration-150">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-200 text-[11px] flex items-center gap-1">
              <PenTool className="w-3 h-3 text-rose-400" />
              <span>{annotationTool === 'pen' ? 'Ink Pen Color:' : 'Marker Color:'}</span>
            </span>
            <div className="flex items-center gap-1.5">
              {[
                { hex: '#ef4444', name: 'Red' },
                { hex: '#3b82f6', name: 'Blue' },
                { hex: '#10b981', name: 'Green' },
                { hex: '#f59e0b', name: 'Yellow' },
                { hex: '#a855f7', name: 'Purple' },
                { hex: '#000000', name: 'Black' },
              ].map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => setInkColor(swatch.hex)}
                  className={`w-4 h-4 rounded-full border transition ${
                    inkColor === swatch.hex
                      ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-slate-900 border-white scale-110'
                      : 'border-white/20 hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                  title={swatch.name}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 font-medium">Stroke Width:</span>
              {[
                { px: 2, label: 'Thin' },
                { px: 4, label: 'Med' },
                { px: 8, label: 'Thick' },
              ].map((w) => (
                <button
                  key={w.px}
                  type="button"
                  onClick={() => setInkWidth(w.px)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border transition ${
                    inkWidth === w.px
                      ? 'bg-indigo-600 text-white border-indigo-500 font-bold'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <button
              onClick={handleUndoLastInk}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white text-[10px] font-medium border border-slate-700 transition"
              title="Undo Last Stroke"
            >
              <RotateCcw className="w-3 h-3 text-amber-400" />
              <span>Undo</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Preview Scrollport */}
      <div className="flex-1 relative flex overflow-hidden">
        <div
          className="flex-1 overflow-auto p-4 md:p-8 flex justify-center bg-slate-950/80"
          onClick={() => {
            if (selectedAnnotationId) setSelectedAnnotationId(null);
          }}
        >
          <div
            ref={paperRef}
            style={{
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease-out',
            }}
            onMouseDown={handlePaperMouseDown}
            onMouseMove={handlePaperMouseMove}
            onMouseUp={handlePaperMouseUp}
            onClick={handlePaperClick}
            className={`relative ${
              isPageView
                ? `w-full ${
                    paperSize === 'letter'
                      ? 'max-w-[800px] min-h-[1050px]'
                      : 'max-w-[794px] min-h-[1123px]'
                  } bg-white text-slate-900 shadow-2xl rounded-sm p-8 md:p-14 border border-slate-300`
                : 'w-full max-w-3xl bg-white text-slate-900 shadow-lg rounded-xl p-6 md:p-10'
            } latex-paper select-text print-only-target ${
              paperSize === 'letter' ? 'print-letter' : 'print-a4'
            } pdf-preset-${pdfPreset} ${
              annotationTool === 'pen' || annotationTool === 'highlighter_pen' || annotationTool === 'note' || annotationTool === 'highlight'
                ? 'cursor-crosshair'
                : annotationTool === 'eraser'
                ? 'cursor-pointer'
                : 'cursor-text'
            }`}
          >
            {/* Freehand Canvas Ink Overlay Layer */}
            <canvas
              ref={canvasRef}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              onTouchStart={(e) => {
                if (e.touches[0]) {
                  const touch = e.touches[0];
                  handleCanvasMouseDown({
                    clientX: touch.clientX,
                    clientY: touch.clientY,
                    stopPropagation: () => {},
                    preventDefault: () => {},
                  } as any);
                }
              }}
              onTouchMove={(e) => {
                if (e.touches[0]) {
                  const touch = e.touches[0];
                  handleCanvasMouseMove({
                    clientX: touch.clientX,
                    clientY: touch.clientY,
                    stopPropagation: () => {},
                    preventDefault: () => {},
                  } as any);
                }
              }}
              onTouchEnd={handleCanvasMouseUp}
              className={`absolute inset-0 z-30 ${
                annotationTool === 'pen' || annotationTool === 'highlighter_pen'
                  ? 'cursor-crosshair pointer-events-auto'
                  : annotationTool === 'eraser'
                  ? 'cursor-pointer pointer-events-auto'
                  : 'pointer-events-none'
              }`}
            />

            {/* Watermark Overlay (both in preview and printed output) */}
            {watermark?.enabled && watermark.text && (
              <div
                className="watermark-layer pointer-events-none absolute inset-0 z-20 flex overflow-hidden select-none"
                aria-hidden="true"
                style={{
                  alignItems:
                    watermark.position === 'top-left' || watermark.position === 'top-right'
                      ? 'flex-start'
                      : watermark.position === 'bottom-left' || watermark.position === 'bottom-right'
                      ? 'flex-end'
                      : 'center',
                  justifyContent:
                    watermark.position === 'top-left' || watermark.position === 'bottom-left'
                      ? 'flex-start'
                      : watermark.position === 'top-right' || watermark.position === 'bottom-right'
                      ? 'flex-end'
                      : 'center',
                  padding: watermark.position && watermark.position !== 'center' && watermark.position !== 'tiled' ? '3rem' : '0',
                }}
              >
                {watermark.position === 'tiled' ? (
                  <div className="w-full h-full grid grid-cols-2 grid-rows-3 gap-8 items-center justify-items-center">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <span
                        key={i}
                        className="watermark-text tracking-widest whitespace-nowrap"
                        style={{
                          color: watermark.color || '#dc2626',
                          opacity: watermark.opacity ?? 0.15,
                          transform: `rotate(${watermark.rotation ?? -45}deg)`,
                          fontSize: `${Math.max(16, (watermark.fontSize ?? 48) * 0.75)}px`,
                          fontWeight: watermark.fontWeight === 'black' ? 900 : watermark.fontWeight === 'normal' ? 400 : 700,
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                        }}
                      >
                        {watermark.text}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span
                    className="watermark-text tracking-widest whitespace-nowrap"
                    style={{
                      color: watermark.color || '#dc2626',
                      opacity: watermark.opacity ?? 0.15,
                      transform: `rotate(${watermark.rotation ?? -45}deg)`,
                      fontSize: `${watermark.fontSize ?? 48}px`,
                      fontWeight: watermark.fontWeight === 'black' ? 900 : watermark.fontWeight === 'normal' ? 400 : 700,
                      WebkitPrintColorAdjust: 'exact',
                      printColorAdjust: 'exact',
                    }}
                  >
                    {watermark.text}
                  </span>
                )}
              </div>
            )}

            {/* Live Highlight Dragging Preview Rectangle */}
            {isDraggingHighlight && dragStart && dragCurrent && (
              <div
                style={{
                  left: `${Math.min(dragStart.x, dragCurrent.x)}%`,
                  top: `${Math.min(dragStart.y, dragCurrent.y)}%`,
                  width: `${Math.abs(dragCurrent.x - dragStart.x)}%`,
                  height: `${Math.abs(dragCurrent.y - dragStart.y)}%`,
                }}
                className="absolute pointer-events-none border-2 border-indigo-500 bg-indigo-500/20 rounded z-30"
              />
            )}

            {/* Persistent PDF Annotations Layer */}
            {annotations.map((ann) => {
              const colors = COLOR_MAP[ann.color] || COLOR_MAP.yellow;
              const isSelected = selectedAnnotationId === ann.id;

              if (ann.type === 'highlight') {
                return (
                  <div
                    key={ann.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedAnnotationId(ann.id);
                    }}
                    style={{
                      left: `${ann.x}%`,
                      top: `${ann.y}%`,
                      width: `${ann.width || 10}%`,
                      height: `${ann.height || 3}%`,
                    }}
                    className={`absolute cursor-pointer rounded-xs transition z-20 no-print-annotation ${
                      colors.tint
                    } border ${colors.border} ${
                      isSelected
                        ? 'ring-2 ring-indigo-500 ring-offset-1 shadow-md'
                        : 'hover:opacity-90'
                    } ${ann.resolved ? 'opacity-40 line-through' : ''}`}
                    title={`${ann.author}: ${ann.comment}`}
                  >
                    {/* Small badge icon in top corner */}
                    <span className="absolute -top-2 -right-2 w-3.5 h-3.5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[8px] font-bold shadow-xs">
                      {ann.author.charAt(0).toUpperCase()}
                    </span>
                  </div>
                );
              }

              // Sticky Note Pin
              return (
                <div
                  key={ann.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedAnnotationId(ann.id);
                  }}
                  style={{
                    left: `${ann.x}%`,
                    top: `${ann.y}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer z-25 group no-print-annotation`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shadow-lg transition-transform ${
                      colors.pin
                    } ${
                      isSelected
                        ? 'scale-125 ring-2 ring-slate-900 shadow-xl'
                        : 'group-hover:scale-110'
                    } ${ann.resolved ? 'opacity-50' : ''}`}
                  >
                    <StickyNote className="w-3.5 h-3.5" />
                  </div>
                  {/* Subtle hover comment preview */}
                  <div className="hidden group-hover:block absolute left-full ml-2 top-0 bg-slate-900 text-white text-[10px] rounded px-2 py-1 whitespace-nowrap shadow-xl z-30 pointer-events-none">
                    <span className="font-bold text-amber-300">{ann.author}: </span>
                    <span>{ann.comment}</span>
                  </div>
                </div>
              );
            })}

            {/* Active Selected Annotation Popover Card */}
            {selectedAnnotation && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: `${Math.min(70, Math.max(5, selectedAnnotation.x))}%`,
                  top: `${Math.min(85, Math.max(5, selectedAnnotation.y + 2))}%`,
                }}
                className="absolute z-40 w-72 rounded-xl bg-slate-900/95 border border-slate-700 shadow-2xl p-3 text-xs text-white backdrop-blur-md animate-in fade-in zoom-in-95 duration-150 no-print-annotation"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        COLOR_MAP[selectedAnnotation.color]?.dot || 'bg-amber-400'
                      }`}
                    />
                    <span className="font-semibold text-slate-200">
                      {selectedAnnotation.author}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {selectedAnnotation.type === 'note' ? 'Sticky Note' : 'Highlight'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => handleToggleResolve(selectedAnnotation.id, e)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition ${
                        selectedAnnotation.resolved
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                      title={selectedAnnotation.resolved ? 'Reopen annotation' : 'Mark as resolved'}
                    >
                      {selectedAnnotation.resolved ? 'Resolved' : 'Resolve'}
                    </button>
                    <button
                      onClick={(e) => handleDeleteAnnotation(selectedAnnotation.id, e)}
                      className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
                      title="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setSelectedAnnotationId(null)}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {editingCommentId === selectedAnnotation.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={editingCommentText}
                      onChange={(e) => setEditingCommentText(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded p-1.5 text-xs text-slate-100 focus:outline-hidden focus:border-indigo-500 resize-none h-16"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setEditingCommentId(null)}
                        className="px-2 py-0.5 rounded text-[10px] text-slate-400 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSaveEditComment(selectedAnnotation.id)}
                        className="px-2 py-0.5 rounded text-[10px] bg-indigo-600 text-white font-medium"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="group relative">
                    <p className="text-slate-300 leading-relaxed font-sans text-xs">
                      {selectedAnnotation.comment}
                    </p>
                    <button
                      onClick={() => {
                        setEditingCommentId(selectedAnnotation.id);
                        setEditingCommentText(selectedAnnotation.comment);
                      }}
                      className="mt-2 text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
                    >
                      <Edit3 className="w-2.5 h-2.5" />
                      <span>Edit comment</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Creation Dialog for New Annotation */}
            {draftNote && (
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: `${Math.min(70, Math.max(5, draftNote.x))}%`,
                  top: `${Math.min(85, Math.max(5, draftNote.y + 2))}%`,
                }}
                className="absolute z-50 w-72 rounded-xl bg-slate-900 border border-indigo-500/60 shadow-2xl p-3 text-xs text-white backdrop-blur-md animate-in fade-in zoom-in-95 duration-150 no-print-annotation"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                    {draftNote.type === 'note' ? (
                      <StickyNote className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Highlighter className="w-3.5 h-3.5 text-indigo-400" />
                    )}
                    <span>{draftNote.type === 'note' ? 'New Sticky Note' : 'New Highlight Note'}</span>
                  </div>
                  <button
                    onClick={() => setDraftNote(null)}
                    className="p-1 rounded text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  <textarea
                    autoFocus
                    placeholder="Write your note or feedback here..."
                    value={draftNote.comment}
                    onChange={(e) => setDraftNote({ ...draftNote, comment: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 resize-none h-18"
                  />

                  <div className="flex items-center justify-between">
                    {/* Color picker */}
                    <div className="flex items-center gap-1">
                      {(['yellow', 'green', 'blue', 'pink', 'purple'] as const).map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setDraftNote({ ...draftNote, color: col })}
                          className={`w-4 h-4 rounded-full transition-transform ${
                            COLOR_MAP[col].bg
                          } ${draftNote.color === col ? 'scale-125 ring-2 ring-white shadow-xs' : 'opacity-70 hover:opacity-100'}`}
                        />
                      ))}
                    </div>

                    <input
                      type="text"
                      placeholder="Author"
                      value={draftNote.author}
                      onChange={(e) => setDraftNote({ ...draftNote, author: e.target.value })}
                      className="w-24 bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-slate-300 focus:outline-hidden focus:border-indigo-500 text-right"
                    />
                  </div>

                  <div className="flex justify-end gap-1.5 pt-1 border-t border-slate-800">
                    <button
                      onClick={() => setDraftNote(null)}
                      className="px-2.5 py-1 rounded text-[11px] text-slate-400 hover:text-white hover:bg-slate-800 transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveDraft}
                      disabled={!draftNote.comment.trim()}
                      className="flex items-center gap-1 px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-semibold text-[11px] transition shadow-xs"
                    >
                      <Check className="w-3 h-3" />
                      <span>Save Note</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Header Title Section */}
            {parsed.title && (
              <div className="text-center mb-8 border-b border-slate-200 pb-6">
                <h1 className="text-2xl md:text-3xl font-serif font-black tracking-tight text-slate-950 mb-3 leading-snug">
                  {parsed.title}
                </h1>
                {parsed.author && (
                  <div className="text-sm font-medium text-slate-700 mb-1 leading-relaxed">
                    {parsed.author}
                  </div>
                )}
                {parsed.date && (
                  <div className="text-xs text-slate-500 font-serif italic mb-1">{parsed.date}</div>
                )}
                {parsed.subject && (
                  <div className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">
                    {parsed.subject}
                  </div>
                )}
              </div>
            )}

            {/* Abstract Block */}
            {parsed.abstract && (
              <div className="mx-4 md:mx-8 mb-8 p-4 bg-slate-50 border-y border-slate-200 text-sm leading-relaxed">
                <span className="font-bold text-xs uppercase tracking-wider block text-center mb-1 text-slate-800">
                  Abstract
                </span>
                <p className="text-slate-700 text-justify italic">{parsed.abstract}</p>
              </div>
            )}

            {/* Rendered Document Body */}
            <div
              className="prose prose-slate max-w-none text-slate-900 leading-relaxed text-sm md:text-base"
              dangerouslySetInnerHTML={{ __html: parsed.bodyHtml }}
            />

            {/* Page Footer (in Page View mode) */}
            {isPageView && (
              <div className="mt-16 pt-6 border-t border-slate-200 text-center text-xs text-slate-400 font-serif">
                — Page 1 —
              </div>
            )}
          </div>
        </div>

        {/* Annotations Drawer (Sidebar) */}
        {isAnnotationsDrawerOpen && (
          <div className="w-80 h-full bg-slate-900 border-l border-slate-800 flex flex-col z-30 shrink-0 text-xs animate-in slide-in-from-right-4 duration-200">
            <div className="p-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-sky-400" />
                <span className="font-semibold text-slate-100">Document Annotations</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-400 font-mono">
                  {annotations.length}
                </span>
              </div>
              <button
                onClick={() => setIsAnnotationsDrawerOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Filter pills */}
            <div className="px-3 py-2 bg-slate-950/60 border-b border-slate-800 flex items-center gap-1.5 text-[10px]">
              <Filter className="w-3 h-3 text-slate-500" />
              {(['all', 'active', 'resolved'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-2 py-0.5 rounded capitalize transition ${
                    filterStatus === status
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {/* List of annotations */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredAnnotations.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <StickyNote className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="font-medium">No annotations yet</p>
                  <p className="text-[11px] mt-1 text-slate-600">
                    Use the Note or Highlight tool in the toolbar to pin comments on the PDF.
                  </p>
                </div>
              ) : (
                filteredAnnotations.map((ann) => {
                  const colors = COLOR_MAP[ann.color] || COLOR_MAP.yellow;
                  const isSelected = selectedAnnotationId === ann.id;

                  return (
                    <div
                      key={ann.id}
                      onClick={() => setSelectedAnnotationId(ann.id)}
                      className={`p-2.5 rounded-lg border transition cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800/90 border-indigo-500 shadow-md'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      } ${ann.resolved ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${colors.dot}`} />
                          <span className="font-semibold text-slate-200">{ann.author}</span>
                          <span className="text-[10px] text-slate-500 capitalize">
                            • {ann.type}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => handleToggleResolve(ann.id, e)}
                            className={`p-1 rounded text-[10px] ${
                              ann.resolved ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
                            }`}
                            title={ann.resolved ? 'Mark active' : 'Mark resolved'}
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteAnnotation(ann.id, e)}
                            className="p-1 rounded text-slate-500 hover:text-rose-400"
                            title="Delete"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed line-clamp-3">
                        {ann.comment}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[9px] text-slate-500">
                        <span>
                          {new Date(ann.createdAt).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <span className="text-indigo-400 flex items-center gap-0.5 group-hover:underline">
                          <span>Focus note</span>
                          <ChevronRight className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
