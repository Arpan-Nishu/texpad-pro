import { Project, ProjectFile } from '../types';
import { downloadBlob } from './zipUtils';

/**
 * Generate and download a macOS executable .command script
 */
export function downloadMacCommandLauncher(projectName: string, appUrl: string = window.location.href): void {
  const cleanName = projectName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const scriptContent = `#!/bin/bash
# TeXPad Pro macOS Desktop Launcher for ${projectName}
echo "================================================"
echo " Launching TeXPad Pro - Offline LaTeX Studio"
echo " Project: ${projectName}"
echo "================================================"

APP_URL="${appUrl}"

# Attempt to open in standalone web app mode with Chrome, Brave, or Safari
if [ -d "/Applications/Google Chrome.app" ]; then
    open -a "Google Chrome" --args --app="$APP_URL"
elif [ -d "/Applications/Brave Browser.app" ]; then
    open -a "Brave Browser" --args --app="$APP_URL"
elif [ -d "/Applications/Microsoft Edge.app" ]; then
    open -a "Microsoft Edge" --args --app="$APP_URL"
else
    open "$APP_URL"
fi
exit 0
`;

  const blob = new Blob([scriptContent], { type: 'application/x-sh;charset=utf-8' });
  downloadBlob(blob, `Launch_${cleanName}_Mac.command`);
}

/**
 * Generate and download a Windows .bat shortcut launcher
 */
export function downloadWindowsBatLauncher(projectName: string, appUrl: string = window.location.href): void {
  const cleanName = projectName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const scriptContent = `@echo off
title TeXPad Pro Launcher - ${projectName}
echo Launching TeXPad Pro Desktop Mode...

set APP_URL=${appUrl}

start msedge --app="%APP_URL%" 2>nul || start chrome --app="%APP_URL%" 2>nul || start %APP_URL%
exit
`;

  const blob = new Blob([scriptContent], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, `Launch_${cleanName}_Windows.bat`);
}

/**
 * Generate and download a Linux FreeDesktop .desktop shortcut file
 */
export function downloadLinuxDesktopLauncher(projectName: string, appUrl: string = window.location.href): void {
  const cleanName = projectName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const scriptContent = `[Desktop Entry]
Version=1.0
Type=Application
Name=TeXPad Pro - ${projectName}
Comment=Offline LaTeX & Scientific Document Studio
Exec=xdg-open "${appUrl}"
Icon=document-edit
Terminal=false
Categories=Office;Publishing;TextEditor;
`;

  const blob = new Blob([scriptContent], { type: 'application/x-desktop;charset=utf-8' });
  downloadBlob(blob, `TeXPadPro_${cleanName}.desktop`);
}

/**
 * Generate and download a local pdflatex/latexmk CLI bash script for MacTeX & TeXLive
 */
export function downloadLocalCompileScript(projectName: string, mainFileName: string = 'main.tex'): void {
  const cleanName = projectName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const targetFile = mainFileName.endsWith('.tex') ? mainFileName : `${mainFileName}.tex`;
  const scriptContent = `#!/bin/bash
# Local LaTeX Compiler Script for MacTeX / TeXLive
# Usage: ./compile_mactex.sh

echo "Compiling ${targetFile} with latexmk / pdflatex..."

if command -v latexmk &> /dev/null; then
    latexmk -pdf -synctex=1 -interaction=nonstopmode "${targetFile}"
    echo "Compilation complete! PDF output generated."
elif command -v pdflatex &> /dev/null; then
    pdflatex -synctex=1 -interaction=nonstopmode "${targetFile}"
    pdflatex -synctex=1 -interaction=nonstopmode "${targetFile}"
    echo "Compiled with pdflatex!"
else
    echo "Error: Neither latexmk nor pdflatex found on PATH."
    echo "Please install MacTeX (macOS) or TeXLive (Linux/Windows)."
    exit 1
fi
`;

  const blob = new Blob([scriptContent], { type: 'application/x-sh;charset=utf-8' });
  downloadBlob(blob, `compile_${cleanName}.sh`);
}

/**
 * Download a VS Code LaTeX Workshop configuration file (.vscode/settings.json)
 */
export function downloadVsCodeConfig(projectName: string): void {
  const cleanName = projectName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const vscodeSettings = {
    "latex-workshop.latex.tools": [
      {
        "name": "latexmk",
        "command": "latexmk",
        "args": [
          "-synctex=1",
          "-interaction=nonstopmode",
          "-file-line-error",
          "-pdf",
          "-outdir=%OUTDIR%",
          "%DOC%"
        ],
        "env": {}
      },
      {
        "name": "pdflatex",
        "command": "pdflatex",
        "args": [
          "-synctex=1",
          "-interaction=nonstopmode",
          "-file-line-error",
          "%DOC%"
        ],
        "env": {}
      }
    ],
    "latex-workshop.latex.recipes": [
      {
        "name": "latexmk 🚀",
        "tools": ["latexmk"]
      },
      {
        "name": "pdflatex ➞ bibtex ➞ pdflatex*2",
        "tools": ["pdflatex"]
      }
    ],
    "latex-workshop.view.pdf.viewer": "tab",
    "editor.wordWrap": "on"
  };

  const blob = new Blob([JSON.stringify(vscodeSettings, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `settings_${cleanName}.vscode.json`);
}

/**
 * Export complete project as JSON snapshot backup
 */
export function exportProjectJsonBackup(project: Project): void {
  const cleanName = project.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const data = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    project,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `${cleanName}_snapshot.texpad.json`);
}

/**
 * Export all bibliography files combined into a clean .bib file
 */
export function exportCombinedBibFile(project: Project): void {
  const cleanName = project.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const bibFiles = project.files.filter((f) => f.type === 'bib' || f.name.endsWith('.bib'));
  let combinedBib = `% Combined Bibliography for ${project.name}\n% Exported from TeXPad Pro\n\n`;

  if (bibFiles.length === 0) {
    // Collect any @article / @book blocks found in any file
    project.files.forEach((file) => {
      const matches = file.content.match(/@\w+\s*\{[^@]+/g);
      if (matches) {
        combinedBib += `% From file: ${file.name}\n` + matches.join('\n\n') + '\n\n';
      }
    });
  } else {
    bibFiles.forEach((f) => {
      combinedBib += `% File: ${f.name}\n` + f.content + '\n\n';
    });
  }

  const blob = new Blob([combinedBib], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, `${cleanName}_references.bib`);
}

/**
 * Export project main content as standalone HTML with KaTeX rendering scripts
 */
export function exportToHtmlFile(project: Project): void {
  const cleanName = project.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const activeFile = project.files.find((f) => f.id === project.activeFileId) || project.files[0];
  const rawContent = activeFile ? activeFile.content : '';

  // Simple clean convert LaTeX tags to basic HTML sections
  let htmlBody = rawContent
    .replace(/\\title\{([^}]+)\}/g, '<h1>$1</h1>')
    .replace(/\\author\{([^}]+)\}/g, '<div class="author">$1</div>')
    .replace(/\\date\{([^}]+)\}/g, '<div class="date">$1</div>')
    .replace(/\\section\*?\{([^}]+)\}/g, '<h2>$1</h2>')
    .replace(/\\subsection\*?\{([^}]+)\}/g, '<h3>$1</h3>')
    .replace(/\\subsubsection\*?\{([^}]+)\}/g, '<h4>$1</h4>')
    .replace(/\\textbf\{([^}]+)\}/g, '<strong>$1</strong>')
    .replace(/\\textit\{([^}]+)\}/g, '<em>$1</em>')
    .replace(/\\begin\{document\}/g, '<div class="document-body">')
    .replace(/\\end\{document\}/g, '</div>')
    .replace(/\\maketitle/g, '<hr>');

  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${project.name} - TeXPad Export</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; color: #1e293b; line-height: 1.6; }
    h1 { color: #0f172a; font-size: 2.25rem; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
    h2 { color: #1e293b; margin-top: 2rem; }
    .author, .date { color: #64748b; font-style: italic; }
    code { background: #f1f5f9; padding: 2px 6px; rounded: 4px; font-family: monospace; }
  </style>
</head>
<body>
  ${htmlBody}
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css"></script>
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  downloadBlob(blob, `${cleanName}_document.html`);
}

/**
 * Export document content to Plain Text / Markdown
 */
export function exportToMarkdownFile(project: Project): void {
  const cleanName = project.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  const activeFile = project.files.find((f) => f.id === project.activeFileId) || project.files[0];
  const rawContent = activeFile ? activeFile.content : '';

  let markdown = rawContent
    .replace(/\\title\{([^}]+)\}/g, '# $1\n')
    .replace(/\\author\{([^}]+)\}/g, '*Author: $1*\n')
    .replace(/\\date\{([^}]+)\}/g, '*Date: $1*\n')
    .replace(/\\section\*?\{([^}]+)\}/g, '\n## $1\n')
    .replace(/\\subsection\*?\{([^}]+)\}/g, '\n### $1\n')
    .replace(/\\subsubsection\*?\{([^}]+)\}/g, '\n#### $1\n')
    .replace(/\\textbf\{([^}]+)\}/g, '**$1**')
    .replace(/\\textit\{([^}]+)\}/g, '*$1*')
    .replace(/\\begin\{enumerate\}/g, '')
    .replace(/\\end\{enumerate\}/g, '')
    .replace(/\\begin\{itemize\}/g, '')
    .replace(/\\end\{itemize\}/g, '')
    .replace(/\\item\s+/g, '- ')
    .replace(/\\begin\{document\}/g, '')
    .replace(/\\end\{document\}/g, '')
    .replace(/\\maketitle/g, '---\n')
    .replace(/\\documentclass(\[[^\]]*\])?\{[^}]+\}/g, '')
    .replace(/\\usepackage(\[[^\]]*\])?\{[^}]+\}/g, '');

  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(blob, `${cleanName}_notes.md`);
}
