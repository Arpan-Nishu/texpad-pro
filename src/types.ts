export interface ProjectFile {
  id: string;
  name: string;
  content: string;
  type: 'tex' | 'bib' | 'sty' | 'cls' | 'txt' | 'img';
  updatedAt: number;
}

export interface BibEntry {
  id: string;
  citeKey: string;
  type: 'article' | 'book' | 'inproceedings' | 'misc';
  title: string;
  author: string;
  year: string;
  raw: string;
}

export interface PdfAnnotationPoint {
  x: number; // percentage (0-100) relative to page width
  y: number; // percentage (0-100) relative to page height
}

export interface PdfAnnotation {
  id: string;
  fileId?: string;
  x: number; // percentage (0-100) relative to page
  y: number; // percentage (0-100) relative to page
  width?: number; // percentage width for highlights
  height?: number; // percentage height for highlights
  type: 'note' | 'highlight' | 'callout' | 'ink';
  color: 'yellow' | 'green' | 'blue' | 'pink' | 'purple' | 'red' | 'black';
  strokeColor?: string; // custom hex color e.g. '#ef4444'
  strokeWidth?: number; // pen/highlighter width in px
  opacity?: number; // 0.1 to 1.0
  points?: PdfAnnotationPoint[]; // array of relative points for freehand ink drawing
  text?: string; // selected text snippet
  comment: string;
  author: string;
  createdAt: number;
  resolved?: boolean;
}

export interface PdfWatermarkSettings {
  enabled: boolean;
  text: string;
  opacity?: number; // 0.05 - 1.0
  rotation?: number; // -180 to 180 degrees
  fontSize?: number; // 12 - 140 px
  color?: string; // hex color string, e.g. '#dc2626'
  position?: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'tiled';
  fontWeight?: 'normal' | 'bold' | 'black';
}

export interface DocMetadata {
  title: string;
  author: string;
  date: string;
  subject: string;
  keywords: string;
  producer?: string;
  creationDate?: string;
  pdfPreset?: PdfPreset;
  annotations?: PdfAnnotation[];
  watermark?: PdfWatermarkSettings;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  files: ProjectFile[];
  activeFileId: string;
  tags?: string[];
  isTrashed?: boolean;
  metadata?: DocMetadata;
  annotations?: PdfAnnotation[];
}

export interface VersionSnapshot {
  id: string;
  projectId: string;
  fileId: string;
  fileName: string;
  timestamp: number;
  label: string;
  content: string;
}

export interface CompileDiagnostic {
  line: number;
  type: 'error' | 'warning' | 'info';
  category?: 'syntax' | 'unused_package' | 'redundant' | 'general';
  message: string;
  hint?: string;
  sourceText?: string;
  autoFix?: {
    label: string;
    replacement?: string;
  };
}

export interface OutlineItem {
  id: string;
  title: string;
  level: number; // 0: part, 1: chapter, 2: section, 3: subsection, 4: subsubsection
  line: number;
}

export type EditorTheme = 
  | 'dark'
  | 'light'
  | 'dracula'
  | 'nord'
  | 'monokai'
  | 'solarized-dark'
  | 'academic-paper';

export type AIMode = 'cloud' | 'local_ollama' | 'offline_rules';

export interface AISettings {
  mode: AIMode;
  ollamaEndpoint: string;
  ollamaModel: string;
  autoFixOnCompile: boolean;
}

export interface WordCountEntry {
  date: string;
  count: number;
}

export type WordCountHistory = WordCountEntry[];

export interface SyncSettings {
  enabled: boolean;
  roomId: string;
  userName: string;
}

export interface RemotePeerCursor {
  clientId: number;
  name: string;
  color: string;
  line: number;
  col: number;
  start: number;
  end: number;
  lastActive: number;
}

export interface FocusSession {
  id: string;
  timestamp: number;
  duration: number; // minutes
  type: 'work' | 'break';
  label?: string;
}

export type PdfPreset = 'draft' | 'final' | 'presentation';
