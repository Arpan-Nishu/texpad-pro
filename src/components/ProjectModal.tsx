import React, { useState } from 'react';
import {
  X,
  Plus,
  Upload,
  FolderPlus,
  Trash2,
  Copy,
  Edit2,
  FileText,
  BookOpen,
  Presentation,
  GraduationCap,
  UserCheck,
  Check,
  FileArchive,
  Save,
} from 'lucide-react';
import { Project } from '../types';
import { TEMPLATES, createProjectFromTemplate, saveProjectAsTemplate } from '../utils/templates';
import { importProjectFromZip, exportAllProjectsToZip } from '../utils/zipUtils';
import { ProjectTemplateManager } from './ProjectTemplateManager';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onRenameProject,
}) => {
  const [activeTab, setActiveTab] = useState<'templates' | 'my-projects'>('templates');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  if (!isOpen) return null;

  const handleImportZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const imported = await importProjectFromZip(file);
      imported.forEach(p => onCreateProject(p));
      onSelectProject(imported[0].id);
      onClose();
    } catch (err: any) {
      alert(`Import failed: ${err.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const handleExportAll = () => {
    exportAllProjectsToZip(projects);
  };

  const handleTemplateSelect = (templateId: string) => {
    const tmpl = TEMPLATES.find((t) => t.id === templateId);
    if (!tmpl) return;
    const newProj = createProjectFromTemplate(tmpl);
    onCreateProject(newProj);
    onSelectProject(newProj.id);
    onClose();
  };

  const handleStartRename = (project: Project) => {
    setEditingId(project.id);
    setEditName(project.name);
  };

  const handleSaveRename = (id: string) => {
    if (editName.trim()) {
      onRenameProject(id, editName.trim());
    }
    setEditingId(null);
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden text-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="h-14 border-b border-slate-800 px-5 flex items-center justify-between bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-sky-400" />
            <h2 className="text-base font-bold text-white">Project Manager & Templates</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-2 bg-slate-950/30 shrink-0">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('templates')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'templates'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              Start from Template
            </button>
            <button
              onClick={() => setActiveTab('my-projects')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'my-projects'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              My Projects ({projects.length})
            </button>
          </div>

          <div className="flex gap-2">
            {activeTab === 'my-projects' && projects.length > 0 && (
              <button
                onClick={handleExportAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold border border-slate-700 transition"
              >
                <FileArchive className="w-3.5 h-3.5 text-indigo-400" />
                <span>Export All</span>
              </button>
            )}
            <input
              type="file"
              accept=".zip"
              id="zip-upload-input"
              onChange={handleImportZip}
              className="hidden"
            />
            <label
              htmlFor="zip-upload-input"
              className="cursor-pointer flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span>{isImporting ? 'Importing...' : 'Import .zip'}</span>
            </label>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'templates' && (
            <ProjectTemplateManager onSelectTemplate={handleTemplateSelect} />
          )}

          {activeTab === 'my-projects' && (
            <div className="space-y-2">
              {projects.map((p) => {
                const isActive = p.id === activeProjectId;
                return (
                  <div
                    key={p.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between transition ${
                      isActive
                        ? 'bg-indigo-950/50 border-indigo-500/60 text-white'
                        : 'bg-slate-950 border-slate-800/80 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className="flex-1 cursor-pointer truncate mr-4"
                      onClick={() => {
                        onSelectProject(p.id);
                        onClose();
                      }}
                    >
                      {editingId === p.id ? (
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-hidden"
                            autoFocus
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveRename(p.id)}
                          />
                          <button
                            onClick={() => handleSaveRename(p.id)}
                            className="p-1 rounded bg-indigo-600 text-white hover:bg-indigo-500"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-100">{p.name}</span>
                            {isActive && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-semibold uppercase tracking-wider">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {p.files.length} files • Last modified {new Date(p.updatedAt).toLocaleDateString()}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          if (confirm('Save this project as a template?')) {
                            saveProjectAsTemplate(p, 'academic', `User template: ${p.name}`);
                            alert('Project saved as template!');
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-slate-800 transition"
                        title="Save as Template"
                      >
                        <Save className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleStartRename(p)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                        title="Rename Project"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {projects.length > 1 && (
                        <button
                          onClick={() => {
                            if (confirm(`Delete project "${p.name}"?`)) {
                              onDeleteProject(p.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
                          title="Delete Project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
