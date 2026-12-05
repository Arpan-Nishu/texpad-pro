import { Project, VersionSnapshot, AISettings, EditorTheme, WordCountHistory, FocusSession, PdfPreset, PdfWatermarkSettings } from '../types';
import { TEMPLATES, createProjectFromTemplate } from './templates';

const STORAGE_KEYS = {
  PROJECTS: 'texpad_pro_projects_v2',
  ACTIVE_PROJECT_ID: 'texpad_pro_active_project_id',
  SNAPSHOTS: 'texpad_pro_snapshots',
  AI_SETTINGS: 'texpad_pro_ai_settings',
  EDITOR_THEME: 'texpad_pro_editor_theme',
  EDITOR_FONT_SIZE: 'texpad_pro_editor_font_size',
  AUTO_COMPILE: 'texpad_pro_auto_compile',
  WORD_GOAL: 'texpad_pro_word_goal',
  PAPER_SIZE: 'texpad_pro_paper_size',
  WORD_COUNT_HISTORY: 'texpad_pro_word_history',
  SPELL_CHECK: 'texpad_pro_spell_check',
  FOCUS_HISTORY: 'texpad_pro_focus_history',
  SYNC_SETTINGS: 'texpad_pro_sync_settings',
  PDF_PRESET: 'texpad_pro_pdf_preset',
  WATERMARK: 'texpad_pro_watermark',
  USER_TEMPLATES: 'texpad_pro_user_templates',
};

// ... existing code ...

export function getStoredUserTemplates(): any[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_TEMPLATES);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading user templates:', e);
  }
  return [];
}

export function saveStoredUserTemplates(templates: any[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.USER_TEMPLATES, JSON.stringify(templates));
  } catch (e) {
    console.error('Error saving user templates:', e);
  }
}

// ... existing DEFAULT_AI_SETTINGS and other functions ...

export function getStoredFocusHistory(): FocusSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FOCUS_HISTORY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading focus history:', e);
  }
  return [];
}

export function saveStoredFocusHistory(history: FocusSession[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FOCUS_HISTORY, JSON.stringify(history));
  } catch (e) {
    console.error('Error saving focus history:', e);
  }
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  mode: 'cloud',
  ollamaEndpoint: 'http://localhost:11434',
  ollamaModel: 'qwen2.5-coder:7b',
  autoFixOnCompile: false,
};

export function getStoredProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Error loading projects from storage:', e);
  }

  // Seed default templates if first run
  const defaultProj = createProjectFromTemplate(TEMPLATES[0]); // Academic Research Paper
  const homeworkProj = createProjectFromTemplate(TEMPLATES[3]); // Math Homework Problem Set
  const initial = [defaultProj, homeworkProj];
  saveStoredProjects(initial);
  saveActiveProjectId(defaultProj.id);
  return initial;
}

export function saveStoredProjects(projects: Project[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
  } catch (e) {
    console.error('Error saving projects to storage:', e);
  }
}

export function getActiveProjectId(projects: Project[]): string {
  try {
    const id = localStorage.getItem(STORAGE_KEYS.ACTIVE_PROJECT_ID);
    if (id && projects.some((p) => p.id === id)) {
      return id;
    }
  } catch (e) {
    console.error('Error getting active project id:', e);
  }
  return projects[0]?.id || '';
}

export function saveActiveProjectId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PROJECT_ID, id);
  } catch (e) {
    console.error('Error saving active project id:', e);
  }
}

export function getStoredSnapshots(projectId?: string): VersionSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SNAPSHOTS);
    if (raw) {
      const all: VersionSnapshot[] = JSON.parse(raw);
      if (projectId) {
        return all.filter((s) => s.projectId === projectId);
      }
      return all;
    }
  } catch (e) {
    console.error('Error reading snapshots:', e);
  }
  return [];
}

export function saveSnapshot(snapshot: VersionSnapshot): void {
  try {
    const all = getStoredSnapshots();
    all.unshift(snapshot);
    // Keep last 50 snapshots
    const trimmed = all.slice(0, 50);
    localStorage.setItem(STORAGE_KEYS.SNAPSHOTS, JSON.stringify(trimmed));
  } catch (e) {
    console.error('Error saving snapshot:', e);
  }
}

export function getStoredAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AI_SETTINGS);
    if (raw) {
      return { ...DEFAULT_AI_SETTINGS, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.error('Error reading AI settings:', e);
  }
  return DEFAULT_AI_SETTINGS;
}

export function saveStoredAISettings(settings: AISettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.AI_SETTINGS, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving AI settings:', e);
  }
}

export function getStoredTheme(): EditorTheme {
  try {
    const theme = localStorage.getItem(STORAGE_KEYS.EDITOR_THEME) as EditorTheme;
    if (theme) return theme;
  } catch (e) {
    console.error('Error getting theme:', e);
  }
  return 'dark';
}

export function saveStoredTheme(theme: EditorTheme): void {
  try {
    localStorage.setItem(STORAGE_KEYS.EDITOR_THEME, theme);
  } catch (e) {
    console.error('Error saving theme:', e);
  }
}

export function getStoredFontSize(): number {
  try {
    const size = localStorage.getItem(STORAGE_KEYS.EDITOR_FONT_SIZE);
    if (size) return parseInt(size, 10);
  } catch (e) {
    console.error('Error getting font size:', e);
  }
  return 14;
}

export function saveStoredFontSize(size: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS.EDITOR_FONT_SIZE, size.toString());
  } catch (e) {
    console.error('Error saving font size:', e);
  }
}

export function getStoredAutoCompile(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.AUTO_COMPILE);
    if (val !== null) return val === 'true';
  } catch (e) {
    console.error('Error getting auto-compile preference:', e);
  }
  return true;
}

export function saveStoredAutoCompile(val: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.AUTO_COMPILE, val.toString());
  } catch (e) {
    console.error('Error saving auto compile:', e);
  }
}

export function getStoredWordGoal(): number {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.WORD_GOAL);
    if (val !== null) return parseInt(val, 10) || 0;
  } catch (e) {
    console.error('Error getting word goal:', e);
  }
  return 1000;
}

export function saveStoredWordGoal(goal: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WORD_GOAL, goal.toString());
  } catch (e) {
    console.error('Error saving word goal:', e);
  }
}

export function getStoredPaperSize(): 'letter' | 'a4' {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.PAPER_SIZE);
    if (val === 'letter' || val === 'a4') return val;
  } catch (e) {
    console.error('Error getting paper size:', e);
  }
  return 'letter';
}

export function saveStoredPaperSize(size: 'letter' | 'a4'): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PAPER_SIZE, size);
  } catch (e) {
    console.error('Error saving paper size:', e);
  }
}

export function getStoredWordHistory(): WordCountHistory {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WORD_COUNT_HISTORY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error reading word history:', e);
  }
  return [];
}

export function saveStoredWordHistory(history: WordCountHistory): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WORD_COUNT_HISTORY, JSON.stringify(history));
  } catch (e) {
    console.error('Error saving word history:', e);
  }
}

export function getStoredSpellCheck(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.SPELL_CHECK);
    return val !== 'false'; // Default to true
  } catch (e) {
    return true;
  }
}

export function saveStoredSpellCheck(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SPELL_CHECK, String(enabled));
  } catch (e) {}
}

export function getStoredSyncSettings(): { enabled: boolean; roomId: string; userName: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SYNC_SETTINGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    enabled: false,
    roomId: `room_${Math.random().toString(36).substring(2, 9)}`,
    userName: `Author_${Math.random().toString(36).substring(2, 5)}`,
  };
}

export function saveStoredSyncSettings(settings: { enabled: boolean; roomId: string; userName: string }): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SYNC_SETTINGS, JSON.stringify(settings));
  } catch (e) {}
}

export function getStoredPdfPreset(): PdfPreset {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.PDF_PRESET) as PdfPreset;
    if (val === 'draft' || val === 'final') return val;
  } catch (e) {}
  return 'draft';
}

export function saveStoredPdfPreset(preset: PdfPreset): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PDF_PRESET, preset);
  } catch (e) {}
}

export const DEFAULT_WATERMARK_SETTINGS: PdfWatermarkSettings = {
  enabled: false,
  text: 'CONFIDENTIAL',
  opacity: 0.15,
  rotation: -45,
  fontSize: 48,
  color: '#dc2626',
  position: 'center',
  fontWeight: 'bold',
};

export function getStoredWatermark(): PdfWatermarkSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WATERMARK);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_WATERMARK_SETTINGS, ...parsed };
    }
  } catch (e) {}
  return DEFAULT_WATERMARK_SETTINGS;
}

export function saveStoredWatermark(watermark: PdfWatermarkSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WATERMARK, JSON.stringify(watermark));
  } catch (e) {}
}


