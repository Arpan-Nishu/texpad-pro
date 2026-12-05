import React, { useState } from 'react';
import {
  X,
  Settings,
  Github,
  Sliders,
  Sparkles,
  Type,
  Palette,
  FileCheck2,
  Stamp,
  RotateCcw,
  Check,
  Layers,
  LayoutGrid,
} from 'lucide-react';
import { Project, ProjectFile, VersionSnapshot, EditorTheme, AISettings, PdfWatermarkSettings } from '../types';
import { DEFAULT_WATERMARK_SETTINGS } from '../utils/storage';
import { GitHubSyncPanel } from './GitHubSyncPanel';
import { SyntaxThemeCustomizer } from './SyntaxThemeCustomizer';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  project?: Project | null;
  snapshots?: VersionSnapshot[];
  onUpdateProjectFiles?: (files: ProjectFile[]) => void;
  theme: EditorTheme;
  onChangeTheme: (theme: EditorTheme) => void;
  fontSize: number;
  onChangeFontSize: (size: number) => void;
  paperSize: 'letter' | 'a4';
  onChangePaperSize: (size: 'letter' | 'a4') => void;
  isSpellCheckEnabled: boolean;
  onToggleSpellCheck: () => void;
  aiSettings?: AISettings;
  onUpdateAISettings?: (settings: AISettings) => void;
  initialTab?: 'github' | 'editor' | 'watermark' | 'ai';
  watermark?: PdfWatermarkSettings;
  onUpdateWatermark?: (settings: PdfWatermarkSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  project,
  snapshots = [],
  onUpdateProjectFiles,
  theme,
  onChangeTheme,
  fontSize,
  onChangeFontSize,
  paperSize,
  onChangePaperSize,
  isSpellCheckEnabled,
  onToggleSpellCheck,
  aiSettings,
  onUpdateAISettings,
  watermark,
  onUpdateWatermark,
  initialTab = 'github',
}) => {
  const [activeTab, setActiveTab] = useState<'github' | 'editor' | 'watermark' | 'ai'>(initialTab);

  const currentWm: PdfWatermarkSettings = {
    ...DEFAULT_WATERMARK_SETTINGS,
    ...(watermark || {}),
  };

  const updateWm = (patch: Partial<PdfWatermarkSettings>) => {
    if (onUpdateWatermark) {
      onUpdateWatermark({
        ...currentWm,
        ...patch,
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-3 md:p-6 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">Application Settings</h2>
              <p className="text-xs text-slate-400">Configure GitHub OAuth sync, editor preferences & PDF watermark</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Close Settings (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/30 px-6 gap-2 pt-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('github')}
            className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center gap-2 border-t border-x whitespace-nowrap ${
              activeTab === 'github'
                ? 'bg-slate-900 text-indigo-400 border-slate-800 border-b-slate-900 -mb-px'
                : 'text-slate-400 hover:text-slate-200 border-transparent'
            }`}
          >
            <Github className="w-4 h-4" />
            <span>GitHub Sync</span>
            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300">
              OAuth 2.0
            </span>
          </button>

          <button
            onClick={() => setActiveTab('editor')}
            className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center gap-2 border-t border-x whitespace-nowrap ${
              activeTab === 'editor'
                ? 'bg-slate-900 text-indigo-400 border-slate-800 border-b-slate-900 -mb-px'
                : 'text-slate-400 hover:text-slate-200 border-transparent'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Editor & Appearance</span>
          </button>

          <button
            onClick={() => setActiveTab('watermark')}
            className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center gap-2 border-t border-x whitespace-nowrap ${
              activeTab === 'watermark'
                ? 'bg-slate-900 text-indigo-400 border-slate-800 border-b-slate-900 -mb-px'
                : 'text-slate-400 hover:text-slate-200 border-transparent'
            }`}
          >
            <Stamp className="w-4 h-4 text-emerald-400" />
            <span>PDF Watermark</span>
            <span
              className={`text-[9px] font-mono px-1.5 py-0.2 rounded ${
                currentWm.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-500'
              }`}
            >
              {currentWm.enabled ? 'Active' : 'Off'}
            </span>
          </button>

          {aiSettings && (
            <button
              onClick={() => setActiveTab('ai')}
              className={`px-4 py-2.5 rounded-t-xl text-xs font-bold transition flex items-center gap-2 border-t border-x whitespace-nowrap ${
                activeTab === 'ai'
                  ? 'bg-slate-900 text-indigo-400 border-slate-800 border-b-slate-900 -mb-px'
                  : 'text-slate-400 hover:text-slate-200 border-transparent'
              }`}
            >
              <Sparkles className="w-4 h-4 text-sky-400" />
              <span>AI Assistant</span>
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'github' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-indigo-950/20 border border-indigo-500/20 text-xs text-indigo-200 leading-relaxed">
                <span className="font-bold text-indigo-300">GitHub OAuth Integration:</span> Synchronize LaTeX papers, thesis documents, and graphics directly to public or private GitHub repositories. Includes client-side token encryption using 256-bit AES-GCM IndexedDB storage and automatic commit snapshots.
              </div>
              <GitHubSyncPanel
                project={project}
                snapshots={snapshots}
                onUpdateProjectFiles={onUpdateProjectFiles}
                compact={false}
              />
            </div>
          )}

          {activeTab === 'editor' && (
            <div className="space-y-6 text-xs text-slate-300">
              {/* Syntax Theme */}
              <div className="space-y-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Palette className="w-4 h-4 text-indigo-400" />
                  <span>Editor Syntax Theme</span>
                </h3>
                <SyntaxThemeCustomizer currentTheme={theme} onThemeChange={onChangeTheme} />
              </div>

              {/* Typography & Layout */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Type className="w-4 h-4 text-sky-400" />
                  <span>Typography & Document Setup</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 block mb-1">
                      Editor Font Size ({fontSize}px)
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="24"
                      value={fontSize}
                      onChange={(e) => onChangeFontSize(parseInt(e.target.value, 10))}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                      <span>10px</span>
                      <span>14px</span>
                      <span>18px</span>
                      <span>24px</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-400 block mb-1">
                      Paper Size Format
                    </label>
                    <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800">
                      <button
                        type="button"
                        onClick={() => onChangePaperSize('letter')}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition ${
                          paperSize === 'letter'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        US Letter (8.5" × 11")
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangePaperSize('a4')}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition ${
                          paperSize === 'a4'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        A4 Standard (210 × 297mm)
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quality Control & Spell Check */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-emerald-400" />
                  <span>Quality Control & Validation</span>
                </h3>

                <button
                  type="button"
                  onClick={onToggleSpellCheck}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border transition ${
                    isSpellCheckEnabled
                      ? 'bg-indigo-600/10 border-indigo-500 text-indigo-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-left">
                    <div className="font-bold text-white text-xs">Real-time Spell Check</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Highlight LaTeX typos and grammar errors as you write
                    </div>
                  </div>
                  <div
                    className={`w-10 h-5 rounded-full relative transition ${
                      isSpellCheckEnabled ? 'bg-indigo-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${
                        isSpellCheckEnabled ? 'right-1' : 'left-1'
                      }`}
                    />
                  </div>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'watermark' && (
            <div className="space-y-6 text-xs text-slate-300">
              {/* Header Banner & Master Toggle */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <Stamp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">Document PDF Watermark</h3>
                    <p className="text-slate-400 text-xs">
                      Overlay text stamps onto live preview and generated PDF exports
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updateWm(DEFAULT_WATERMARK_SETTINGS)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 transition text-xs font-medium"
                    title="Reset to default settings"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>

                  <label className="flex items-center gap-2 cursor-pointer bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
                    <span className="font-bold text-white text-xs">
                      {currentWm.enabled ? 'Watermark ON' : 'Watermark OFF'}
                    </span>
                    <input
                      type="checkbox"
                      checked={currentWm.enabled}
                      onChange={(e) => updateWm({ enabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-800 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>
              </div>

              {/* Grid: Settings Controls & Live Interactive Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Controls Column */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Watermark Text Content */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <label className="text-xs font-bold text-white block">Watermark Text Content</label>
                    <input
                      type="text"
                      value={currentWm.text}
                      onChange={(e) => updateWm({ text: e.target.value.toUpperCase() })}
                      placeholder="e.g. CONFIDENTIAL, DRAFT"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono tracking-wider focus:outline-hidden focus:border-indigo-500"
                    />

                    <div>
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Quick Preset Badges
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'CONFIDENTIAL',
                          'DRAFT',
                          'PREPRINT',
                          'DO NOT DISTRIBUTE',
                          'INTERNAL USE',
                          'SAMPLE',
                          'COPYRIGHT 2026',
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => updateWm({ text: preset })}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono border transition ${
                              currentWm.text === preset
                                ? 'bg-indigo-600 text-white border-indigo-500 font-bold shadow-xs'
                                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Opacity & Rotation Angle Sliders */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                    {/* Opacity Slider */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-bold text-white">Watermark Opacity</label>
                        <span className="font-mono text-xs text-indigo-400 font-bold">
                          {Math.round((currentWm.opacity ?? 0.15) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.05"
                        max="1"
                        step="0.05"
                        value={currentWm.opacity ?? 0.15}
                        onChange={(e) => updateWm({ opacity: parseFloat(e.target.value) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                      <div className="flex justify-between gap-1 mt-1">
                        {[0.1, 0.15, 0.25, 0.5, 0.75].map((op) => (
                          <button
                            key={op}
                            type="button"
                            onClick={() => updateWm({ opacity: op })}
                            className={`px-2 py-0.5 rounded text-[9px] font-mono border transition ${
                              Math.abs((currentWm.opacity ?? 0.15) - op) < 0.02
                                ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500 font-bold'
                                : 'bg-slate-900 text-slate-500 border-slate-800'
                            }`}
                          >
                            {Math.round(op * 100)}%
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Rotation Angle Slider */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-bold text-white">Rotation Angle</label>
                        <span className="font-mono text-xs text-indigo-400 font-bold">
                          {currentWm.rotation ?? -45}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        step="5"
                        value={currentWm.rotation ?? -45}
                        onChange={(e) => updateWm({ rotation: parseInt(e.target.value, 10) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                      <div className="flex justify-between gap-1 mt-1">
                        {[
                          { deg: -45, label: '-45° Diagonal' },
                          { deg: 0, label: '0° Horizontal' },
                          { deg: 45, label: '45° Down' },
                          { deg: 90, label: '90° Vertical' },
                        ].map((rot) => (
                          <button
                            key={rot.deg}
                            type="button"
                            onClick={() => updateWm({ rotation: rot.deg })}
                            className={`px-2 py-0.5 rounded text-[9px] font-mono border transition ${
                              (currentWm.rotation ?? -45) === rot.deg
                                ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500 font-bold'
                                : 'bg-slate-900 text-slate-500 border-slate-800'
                            }`}
                          >
                            {rot.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Font Size & Weight */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-bold text-white">Font Size (pt/px)</label>
                        <span className="font-mono text-xs text-indigo-400 font-bold">
                          {currentWm.fontSize ?? 48}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min="12"
                        max="140"
                        step="2"
                        value={currentWm.fontSize ?? 48}
                        onChange={(e) => updateWm({ fontSize: parseInt(e.target.value, 10) })}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                      <div className="flex justify-between gap-1 mt-1">
                        {[24, 36, 48, 72, 96].map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => updateWm({ fontSize: sz })}
                            className={`px-2 py-0.5 rounded text-[9px] font-mono border transition ${
                              (currentWm.fontSize ?? 48) === sz
                                ? 'bg-indigo-600/30 text-indigo-300 border-indigo-500 font-bold'
                                : 'bg-slate-900 text-slate-500 border-slate-800'
                            }`}
                          >
                            {sz}px
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Font Weight */}
                    <div>
                      <label className="text-xs font-bold text-white block mb-1.5">Font Weight</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'normal', label: 'Normal (400)' },
                          { id: 'bold', label: 'Bold (700)' },
                          { id: 'black', label: 'Black (900)' },
                        ].map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => updateWm({ fontWeight: w.id as any })}
                            className={`py-1.5 rounded-lg text-xs font-medium border transition text-center ${
                              (currentWm.fontWeight || 'bold') === w.id
                                ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                                : 'bg-slate-900 text-slate-400 border-slate-800'
                            }`}
                          >
                            {w.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Text Color & Palette Swatches */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-white">Watermark Text Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={currentWm.color || '#dc2626'}
                          onChange={(e) => updateWm({ color: e.target.value })}
                          className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                        />
                        <span className="font-mono text-xs text-slate-300 uppercase">
                          {currentWm.color || '#dc2626'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {[
                        { hex: '#dc2626', name: 'Crimson' },
                        { hex: '#475569', name: 'Slate' },
                        { hex: '#2563eb', name: 'Royal Blue' },
                        { hex: '#059669', name: 'Emerald' },
                        { hex: '#d97706', name: 'Amber' },
                        { hex: '#7c3aed', name: 'Purple' },
                        { hex: '#000000', name: 'Black' },
                      ].map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => updateWm({ color: swatch.hex })}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-mono transition ${
                            (currentWm.color || '#dc2626').toLowerCase() === swatch.hex.toLowerCase()
                              ? 'border-white text-white font-bold bg-slate-800'
                              : 'border-slate-800 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span>{swatch.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Alignment & Grid Layout */}
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <label className="text-xs font-bold text-white block">Watermark Position & Layout</label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {[
                        { id: 'center', label: 'Center Single' },
                        { id: 'top-left', label: 'Top-Left' },
                        { id: 'top-right', label: 'Top-Right' },
                        { id: 'bottom-left', label: 'Bottom-Left' },
                        { id: 'bottom-right', label: 'Bottom-Right' },
                        { id: 'tiled', label: 'Tiled (Grid Pattern)' },
                      ].map((pos) => (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => updateWm({ position: pos.id as any })}
                          className={`p-2 rounded-xl border text-xs font-medium transition text-center ${
                            (currentWm.position || 'center') === pos.id
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-xs'
                              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                          }`}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Interactive Live Document Preview Column */}
                <div className="lg:col-span-5 flex flex-col">
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex-1 flex flex-col justify-between space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-sky-400" />
                        <span>Live Paper Watermark Preview</span>
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">A4 Paper View</span>
                    </div>

                    {/* Mini Paper Container */}
                    <div className="relative w-full aspect-3/4 bg-white rounded-lg shadow-xl p-6 border border-slate-300 overflow-hidden text-[8px] text-slate-600 leading-tight select-none">
                      {/* Fake Academic Paper Text Content */}
                      <div className="space-y-2 opacity-50 pointer-events-none">
                        <div className="h-3 bg-slate-800 rounded w-3/4 mx-auto mb-3"></div>
                        <div className="h-1.5 bg-slate-400 rounded w-1/2 mx-auto mb-4"></div>
                        <div className="h-2 bg-slate-300 rounded w-full"></div>
                        <div className="h-2 bg-slate-300 rounded w-11/12"></div>
                        <div className="h-2 bg-slate-300 rounded w-4/5"></div>
                        <div className="h-2 bg-slate-300 rounded w-full"></div>
                        <div className="h-2 bg-slate-300 rounded w-10/12"></div>

                        <div className="h-2.5 bg-slate-700 rounded w-1/3 mt-4 mb-2"></div>
                        <div className="h-2 bg-slate-300 rounded w-full"></div>
                        <div className="h-2 bg-slate-300 rounded w-full"></div>
                        <div className="h-2 bg-slate-300 rounded w-9/12"></div>
                      </div>

                      {/* Live Watermark Overlay in Mini Paper */}
                      {currentWm.enabled && currentWm.text && (
                        <div
                          className="absolute inset-0 pointer-events-none flex overflow-hidden"
                          style={{
                            alignItems:
                              currentWm.position === 'top-left' || currentWm.position === 'top-right'
                                ? 'flex-start'
                                : currentWm.position === 'bottom-left' || currentWm.position === 'bottom-right'
                                ? 'flex-end'
                                : 'center',
                            justifyContent:
                              currentWm.position === 'top-left' || currentWm.position === 'bottom-left'
                                ? 'flex-start'
                                : currentWm.position === 'top-right' || currentWm.position === 'bottom-right'
                                ? 'flex-end'
                                : 'center',
                            padding: currentWm.position && currentWm.position !== 'center' && currentWm.position !== 'tiled' ? '1.5rem' : '0',
                          }}
                        >
                          {currentWm.position === 'tiled' ? (
                            <div className="w-full h-full grid grid-cols-2 grid-rows-3 gap-4 items-center justify-items-center opacity-80">
                              {Array.from({ length: 6 }).map((_, i) => (
                                <span
                                  key={i}
                                  style={{
                                    color: currentWm.color || '#dc2626',
                                    opacity: currentWm.opacity ?? 0.15,
                                    transform: `rotate(${currentWm.rotation ?? -45}deg)`,
                                    fontSize: `${Math.max(12, (currentWm.fontSize ?? 48) * 0.35)}px`,
                                    fontWeight: currentWm.fontWeight === 'black' ? 900 : currentWm.fontWeight === 'normal' ? 400 : 700,
                                    fontFamily: 'sans-serif',
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {currentWm.text}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span
                              style={{
                                color: currentWm.color || '#dc2626',
                                opacity: currentWm.opacity ?? 0.15,
                                transform: `rotate(${currentWm.rotation ?? -45}deg)`,
                                fontSize: `${Math.max(14, (currentWm.fontSize ?? 48) * 0.45)}px`,
                                fontWeight: currentWm.fontWeight === 'black' ? 900 : currentWm.fontWeight === 'normal' ? 400 : 700,
                                fontFamily: 'sans-serif',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {currentWm.text}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="text-[10px] text-slate-400 leading-relaxed bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                      💡 <strong>PDF Export Ready:</strong> Watermark settings apply automatically to both live browser preview and final printed PDF exports.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ai' && aiSettings && onUpdateAISettings && (
            <div className="space-y-4 text-xs text-slate-300">
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  <span>AI Assistant Configuration</span>
                </h3>

                <div>
                  <label className="text-xs font-semibold text-slate-400 block mb-1">AI Service Mode</label>
                  <select
                    value={aiSettings.mode}
                    onChange={(e) => onUpdateAISettings({ ...aiSettings, mode: e.target.value as any })}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  >
                    <option value="cloud">Cloud Gemini AI (Server-Side Proxy)</option>
                    <option value="offline_rules">100% Offline Rule Engine (No Network)</option>
                    <option value="local_ollama">Local Ollama API (Self-Hosted)</option>
                  </select>
                </div>

                {aiSettings.mode === 'local_ollama' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-xs font-semibold text-slate-400 block mb-1">Ollama Endpoint</label>
                      <input
                        type="text"
                        value={aiSettings.ollamaEndpoint}
                        onChange={(e) => onUpdateAISettings({ ...aiSettings, ollamaEndpoint: e.target.value })}
                        placeholder="http://localhost:11434"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-400 block mb-1">Ollama Model</label>
                      <input
                        type="text"
                        value={aiSettings.ollamaModel}
                        onChange={(e) => onUpdateAISettings({ ...aiSettings, ollamaModel: e.target.value })}
                        placeholder="llama3"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 font-mono"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer">
                  <div>
                    <div className="font-semibold text-white">Auto-Fix LaTeX Diagnostics</div>
                    <div className="text-[11px] text-slate-400">Automatically offer one-click fixes when compilation errors occur</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={aiSettings.autoFixOnCompile}
                    onChange={(e) => onUpdateAISettings({ ...aiSettings, autoFixOnCompile: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/50 flex items-center justify-between text-xs">
          <div className="text-slate-500 text-[11px] font-mono">TeXPad Pro v2.4 • Client-Side Encrypted</div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition shadow-md shadow-indigo-600/20"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
