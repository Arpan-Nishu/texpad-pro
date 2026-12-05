import JSZip from 'jszip';
import { Project, ProjectFile, VersionSnapshot } from '../types';

export async function exportProjectToZip(project: Project, snapshots: VersionSnapshot[] = []): Promise<void> {
  const zip = new JSZip();

  // Create project folder
  const projectFolder = zip.folder(project.name.replace(/[^a-zA-Z0-9_-]/g, '_'));
  
  if (projectFolder) {
    // 1. Export actual project source files
    const sourceFolder = projectFolder.folder('src');
    if (sourceFolder) {
      for (const file of project.files) {
        sourceFolder.file(file.name, file.content);
      }
    }

    // 2. Export project metadata
    const metadata = {
      id: project.id,
      name: project.name,
      description: project.description,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      activeFileId: project.activeFileId,
      metadata: project.metadata,
      tags: project.tags,
    };
    projectFolder.file('project_metadata.json', JSON.stringify(metadata, null, 2));

    // 3. Export revision history (snapshots)
    if (snapshots.length > 0) {
      const snapshotsFolder = projectFolder.folder('history');
      if (snapshotsFolder) {
        snapshots.forEach((snap, idx) => {
          const timestamp = new Date(snap.timestamp).toISOString().replace(/[:.]/g, '-');
          const filename = `${idx + 1}_${snap.label.replace(/[^a-zA-Z0-9_-]/g, '_')}_${timestamp}.tex`;
          snapshotsFolder.file(filename, snap.content);
        });
        
        // Also a summary index for snapshots
        const historyIndex = snapshots.map(s => ({
          label: s.label,
          timestamp: s.timestamp,
          fileName: s.fileName
        }));
        snapshotsFolder.file('history_index.json', JSON.stringify(historyIndex, null, 2));
      }
    }
  }

  // Generate zip blob
  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `${project.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_Full_Archive.zip`;

  downloadBlob(blob, filename);
}

/**
 * Export clean .tex source bundle preserving all relative folder paths
 */
export async function exportProjectSourceBundle(project: Project): Promise<void> {
  const zip = new JSZip();

  for (const file of project.files) {
    // Preserve folder structure: if file name is "chapters/intro.tex", zip.file handles subdirectories automatically
    const cleanPath = file.name.replace(/^\/+/, '');
    zip.file(cleanPath, file.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const cleanName = project.name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  downloadBlob(blob, `${cleanName}_source_bundle.zip`);
}

export async function exportAllProjectsToZip(projects: Project[]): Promise<void> {
  const zip = new JSZip();
  
  for (const project of projects) {
    const projectFolder = zip.folder(project.name.replace(/[^a-zA-Z0-9_-]/g, '_'));
    if (projectFolder) {
      for (const file of project.files) {
        projectFolder.file(file.name, file.content);
      }
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, 'TeXPad_All_Projects_Backup.zip');
}

export function downloadSingleFile(file: ProjectFile): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, file.name);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importProjectFromZip(file: File): Promise<Project[]> {
  const zip = new JSZip();
  const loadedZip = await zip.loadAsync(file);

  const now = Date.now();
  const fileEntries = Object.entries(loadedZip.files).filter(
    ([path, entry]) => !entry.dir && !path.startsWith('__MACOSX/') && !path.split('/').pop()?.startsWith('.')
  );

  if (fileEntries.length === 0) {
    throw new Error('ZIP archive is empty or contains no valid files.');
  }

  let projectMetadata: any = null;
  const files: ProjectFile[] = [];

  for (const [path, entry] of fileEntries) {
    if (path.endsWith('project_metadata.json')) {
      try {
        projectMetadata = JSON.parse(await entry.async('string'));
      } catch (e) {
        console.warn('Failed to parse metadata in ZIP', e);
      }
      continue;
    }

    // Skip history folder for the main project files
    if (path.includes('/history/')) continue;

    const rawFilename = path.split('/').pop() || 'file.txt';
    const content = await entry.async('string');

    const ext = rawFilename.split('.').pop()?.toLowerCase() || '';
    const type = ext === 'tex' ? 'tex' : ext === 'bib' ? 'bib' : ext === 'sty' ? 'sty' : ext === 'cls' ? 'cls' : 'txt';

    // Strip common single root folder prefix if all files share it
    // And strip "src/" prefix if it was exported in the source folder
    const parts = path.split('/');
    let cleanPath = parts.length > 1 ? parts.slice(1).join('/') : rawFilename;
    if (cleanPath.startsWith('src/')) {
      cleanPath = cleanPath.substring(4);
    }

    files.push({
      id: `file_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanPath || rawFilename,
      content,
      type: type as any,
      updatedAt: now,
    });
  }

  if (files.length === 0) {
    throw new Error('No readable files found in this ZIP archive.');
  }

  // Ensure active file points to main.tex or first .tex file
  const mainTex = files.find((f) => f.name.toLowerCase().endsWith('main.tex') || f.name.endsWith('.tex')) || files[0];

  const project: Project = {
    id: projectMetadata?.id || `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: projectMetadata?.name || file.name.replace(/\.zip$/i, '') || 'Imported_Project',
    description: projectMetadata?.description || 'Directly Imported LaTeX Project',
    createdAt: projectMetadata?.createdAt || now,
    updatedAt: now,
    files,
    activeFileId: projectMetadata?.activeFileId || mainTex.id,
    metadata: projectMetadata?.metadata,
    tags: projectMetadata?.tags,
  };

  return [project];
}

