import React, { useState, useEffect } from 'react';
import { Project, ProjectFile } from '../types';
import {
  FileText,
  BookOpen,
  Presentation,
  GraduationCap,
  UserCheck,
  Layout,
  ArrowRight,
  Eye,
  Save,
  Plus,
  X,
} from 'lucide-react';
import { TEMPLATES, TemplateDefinition, createProjectFromTemplate } from '../utils/templates';

// Simple localStorage based template persistence
const CUSTOM_TEMPLATES_KEY = 'texpad_pro_custom_templates';

export const getCustomTemplates = (): TemplateDefinition[] => {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

export const saveCustomTemplate = (template: TemplateDefinition) => {
  const current = getCustomTemplates();
  localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify([...current, template]));
};

interface TemplateManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (templateId: string) => void;
  activeProject?: Project | null;
}

export const TemplateManagerModal: React.FC<TemplateManagerModalProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
  activeProject,
}) => {
  const [activeTab, setActiveTab] = useState<'load' | 'save'>('load');
  const [allTemplates, setAllTemplates] = useState<TemplateDefinition[]>([]);
  const [newTemplateName, setNewTemplateName] = useState('');

  useEffect(() => {
    setAllTemplates([...TEMPLATES, ...getCustomTemplates()]);
  }, []);

  if (!isOpen) return null;

  const handleSaveTemplate = () => {
    if (!activeProject || !newTemplateName.trim()) return;
    
    const newTemplate: TemplateDefinition = {
      id: `custom_${Date.now()}`,
      name: newTemplateName,
      category: 'academic',
      description: 'Custom user-defined template.',
      badge: 'Custom',
      iconName: 'FileText',
      files: activeProject.files.map(f => ({ name: f.name, content: f.content, type: f.type })),
    };

    saveCustomTemplate(newTemplate);
    setAllTemplates([...TEMPLATES, ...getCustomTemplates()]);
    setNewTemplateName('');
    setActiveTab('load');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="h-14 border-b border-slate-800 px-5 flex items-center justify-between bg-slate-950/60 shrink-0">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Layout className="w-4 h-4 text-indigo-400" />
            Template Manager
          </h2>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-800">
          <button 
            onClick={() => setActiveTab('load')}
            className={`flex-1 py-3 text-xs font-semibold ${activeTab === 'load' ? 'text-indigo-400 border-b-2 border-indigo-500' : 'text-slate-500 hover:text-slate-300'}`}
          >
            Load Templates
          </button>
          <button 
            onClick={() => setActiveTab('save')}
            className={`flex-1 py-3 text-xs font-semibold ${activeTab === 'save' ? 'text-indigo-400 border-b-2 border-indigo-500' : 'text-slate-500 hover:text-slate-300'}`}
          >
            Save Current Project as Template
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'load' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {allTemplates.map(tmpl => (
                <button
                  key={tmpl.id}
                  onClick={() => { onSelectTemplate(tmpl.id); onClose(); }}
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-indigo-500 transition text-left space-y-2 group"
                >
                  <div className="font-bold text-sm text-slate-100 group-hover:text-indigo-300">{tmpl.name}</div>
                  <div className="text-[10px] text-slate-500">{tmpl.description}</div>
                </button>
              ))}
            </div>
          )}

          {activeTab === 'save' && (
            <div className="max-w-md mx-auto space-y-4">
              <input
                type="text"
                placeholder="Template Name..."
                value={newTemplateName}
                onChange={e => setNewTemplateName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-slate-200"
              />
              <button
                onClick={handleSaveTemplate}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" /> Save as Template
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
