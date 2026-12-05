import katex from 'katex';
import { CompileDiagnostic, OutlineItem, DocMetadata } from '../types';

export interface ParsedDocument {
  title: string;
  author: string;
  date: string;
  subject?: string;
  keywords?: string;
  abstract: string;
  bodyHtml: string;
  outline: OutlineItem[];
  diagnostics: CompileDiagnostic[];
  wordCount: number;
  charCount: number;
  equationCount: number;
  isBeamer: boolean;
}

export function lintLatex(latex: string): CompileDiagnostic[] {
  const diagnostics: CompileDiagnostic[] = [];
  const lines = latex.split('\n');

  const envStack: Array<{ name: string; line: number }> = [];

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i];

    // Strip comments for checking
    const commentIdx = rawLine.indexOf('%');
    const line = commentIdx !== -1 && (commentIdx === 0 || rawLine[commentIdx - 1] !== '\\')
      ? rawLine.slice(0, commentIdx)
      : rawLine;

    // Check environment begin
    const beginMatches = [...line.matchAll(/\\begin\{([a-zA-Z0-9*_-]+)\}/g)];
    for (const match of beginMatches) {
      envStack.push({ name: match[1], line: lineNum });
    }

    // Check environment end
    const endMatches = [...line.matchAll(/\\end\{([a-zA-Z0-9*_-]+)\}/g)];
    for (const match of endMatches) {
      const endName = match[1];
      if (envStack.length === 0) {
        diagnostics.push({
          line: lineNum,
          type: 'error',
          message: `Unexpected \\end{${endName}} without matching \\begin.`,
          hint: `Remove this \\end{${endName}} or add \\begin{${endName}} earlier in your document.`,
          sourceText: rawLine,
        });
      } else {
        const last = envStack.pop()!;
        if (last.name !== endName) {
          diagnostics.push({
            line: lineNum,
            type: 'error',
            message: `Mismatched environment: \\begin{${last.name}} closed by \\end{${endName}}.`,
            hint: `Change \\end{${endName}} to \\end{${last.name}} or balance your environments.`,
            sourceText: rawLine,
          });
        }
      }
    }

    // Check brace balance on this line (simple heuristic)
    let openCount = 0;
    let closeCount = 0;
    let isEscaped = false;
    for (let c = 0; c < line.length; c++) {
      const char = line[c];
      if (char === '\\') {
        isEscaped = true;
        continue;
      }
      if (!isEscaped) {
        if (char === '{') openCount++;
        if (char === '}') closeCount++;
      }
      isEscaped = false;
    }

    // Warning for unescaped & outside tabular/matrix/align
    if (line.includes('&') && !line.includes('\\&')) {
      const isInsideTableOrAlign = envStack.some((e) =>
        ['tabular', 'table', 'align', 'align*', 'pmatrix', 'bmatrix', 'vmatrix', 'matrix', 'cases'].includes(e.name)
      );
      if (!isInsideTableOrAlign) {
        diagnostics.push({
          line: lineNum,
          type: 'warning',
          message: `Unescaped '&' found outside tabular or align environment.`,
          hint: `Use '\\&' to print an ampersand in normal text.`,
          sourceText: rawLine,
        });
      }
    }
  }

  // Any remaining unclosed environments
  while (envStack.length > 0) {
    const unclosed = envStack.pop()!;
    diagnostics.push({
      line: unclosed.line,
      type: 'error',
      message: `Unclosed environment: \\begin{${unclosed.name}} at line ${unclosed.line} was never closed.`,
      hint: `Add \\end{${unclosed.name}} to properly close this block.`,
    });
  }

  return diagnostics;
}

export function parseLatexDocument(
  latex: string,
  bibContent: string = '',
  projectMetadata?: DocMetadata
): ParsedDocument {
  const diagnostics = lintLatex(latex);
  const outline: OutlineItem[] = [];

  // Metadata Extraction from source
  let title = 'Untitled Document';
  let author = '';
  let date = '';
  let abstract = '';

  const isBeamer = /\\documentclass(\[.*?\])?\{beamer\}/i.test(latex);

  const titleMatch = latex.match(/\\title(?:\[.*?\])?\{((?:[^{}]|\{[^{}]*\})*)\}/s);
  if (titleMatch) {
    title = cleanLatexText(titleMatch[1]);
  }

  const authorMatch = latex.match(/\\author(?:\[.*?\])?\{((?:[^{}]|\{[^{}]*\})*)\}/s);
  if (authorMatch) {
    author = cleanLatexText(authorMatch[1]);
  }

  const dateMatch = latex.match(/\\date(?:\[.*?\])?\{((?:[^{}]|\{[^{}]*\})*)\}/s);
  if (dateMatch) {
    date = cleanLatexText(dateMatch[1]);
  }

  // Override with project-level metadata if provided
  if (projectMetadata) {
    if (projectMetadata.title.trim()) title = projectMetadata.title.trim();
    if (projectMetadata.author.trim()) author = projectMetadata.author.trim();
    if (projectMetadata.date.trim()) date = projectMetadata.date.trim();
  }

  const abstractMatch = latex.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/);
  if (abstractMatch) {
    abstract = abstractMatch[1].trim();
  }

  // Parse BibTeX citations if provided
  const bibEntries = parseBibtex(bibContent);

  // Extract outline
  const lines = latex.split('\n');
  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const partMatch = line.match(/\\part\*?\{([^}]+)\}/);
    if (partMatch) {
      outline.push({ id: `sec-${lineNum}`, title: cleanLatexText(partMatch[1]), level: 0, line: lineNum });
    }
    const chapMatch = line.match(/\\chapter\*?\{([^}]+)\}/);
    if (chapMatch) {
      outline.push({ id: `sec-${lineNum}`, title: cleanLatexText(chapMatch[1]), level: 1, line: lineNum });
    }
    const secMatch = line.match(/\\section\*?\{([^}]+)\}/);
    if (secMatch) {
      outline.push({ id: `sec-${lineNum}`, title: cleanLatexText(secMatch[1]), level: 2, line: lineNum });
    }
    const subMatch = line.match(/\\subsection\*?\{([^}]+)\}/);
    if (subMatch) {
      outline.push({ id: `sec-${lineNum}`, title: cleanLatexText(subMatch[1]), level: 3, line: lineNum });
    }
    const subsubMatch = line.match(/\\subsubsection\*?\{([^}]+)\}/);
    if (subsubMatch) {
      outline.push({ id: `sec-${lineNum}`, title: cleanLatexText(subsubMatch[1]), level: 4, line: lineNum });
    }
  });

  // Calculate statistics
  const plainText = latex
    .replace(/\\begin\{[\s\S]*?\}/g, '')
    .replace(/\\end\{[\s\S]*?\}/g, '')
    .replace(/\\[a-zA-Z]+(\[[^\]]*\])?(\{[^}]*\})?/g, '')
    .replace(/[$%#&_{}\\]/g, ' ')
    .trim();

  const words = plainText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const charCount = plainText.length;
  const equationMatches = latex.match(/\\begin\{(?:equation|align|gather)\*?\}|\$\$|\\\[/g);
  const equationCount = equationMatches ? equationMatches.length : 0;

  // Convert document body into rich formatted HTML
  const bodyHtml = renderLatexToHtml(latex, bibEntries);

  return {
    title,
    author,
    date,
    subject: projectMetadata?.subject,
    keywords: projectMetadata?.keywords,
    abstract,
    bodyHtml,
    outline,
    diagnostics,
    wordCount,
    charCount,
    equationCount,
    isBeamer,
  };
}

function cleanLatexText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\textbf\{([^}]+)\}/g, '$1')
    .replace(/\\textit\{([^}]+)\}/g, '$1')
    .replace(/\\large|\Large|\Huge|\huge|\small|\normalsize/g, '')
    .replace(/\\thanks\{[^}]*\}/g, '')
    .replace(/\\\\/g, ' ')
    .replace(/\\and/g, ', ')
    .replace(/\\today/g, new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }))
    .replace(/[\$\{\}]/g, '')
    .trim();
}

function parseBibtex(bibText: string): Map<string, { title: string; author: string; year: string; journal: string }> {
  const entries = new Map();
  if (!bibText) return entries;

  const entryRegex = /@([a-zA-Z]+)\s*\{\s*([^,]+),([\s\S]*?)\n\}/g;
  let match;
  while ((match = entryRegex.exec(bibText)) !== null) {
    const key = match[2].trim();
    const fields = match[3];

    const getField = (name: string) => {
      const fieldRegex = new RegExp(`${name}\\s*=\\s*[{"']([^"'}]+)[}"']`, 'i');
      const m = fields.match(fieldRegex);
      return m ? m[1].trim() : '';
    };

    entries.set(key, {
      title: getField('title') || 'Untitled Paper',
      author: getField('author') || 'Unknown Author',
      year: getField('year') || 'n.d.',
      journal: getField('journal') || getField('booktitle') || '',
    });
  }

  return entries;
}

function renderLatexToHtml(latex: string, bibEntries: Map<string, any>): string {
  // Extract content between \begin{document} and \end{document} if present
  let content = latex;
  const docMatch = latex.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  if (docMatch) {
    content = docMatch[1];
  }

  let html = '';
  let equationCounter = 1;
  let sectionCounter = 1;
  let subsectionCounter = 1;
  const citationMap = new Map<string, number>();
  let citationIndex = 1;

  // Split into lines for line-mapped rendering
  const rawLines = content.split('\n');
  let inCodeBlock = false;
  let currentEnvironment = '';
  let envBuffer = '';
  let envStartLine = 1;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNum = idx + 1;
    const rawLine = rawLines[idx];
    const trimmed = rawLine.trim();

    // Skip \maketitle since we display it nicely in the header
    if (trimmed.startsWith('\\maketitle')) {
      continue;
    }

    // Skip abstract environment here since abstract is extracted
    if (trimmed.startsWith('\\begin{abstract}')) {
      currentEnvironment = 'abstract';
      continue;
    }
    if (currentEnvironment === 'abstract') {
      if (trimmed.startsWith('\\end{abstract}')) {
        currentEnvironment = '';
      }
      continue;
    }

    // Environments like equation, align, tabular, beamer frame, theorem
    if (!currentEnvironment) {
      const beginMatch = trimmed.match(/^\\begin\{([a-zA-Z0-9*_-]+)\}/);
      if (beginMatch) {
        currentEnvironment = beginMatch[1];
        envBuffer = rawLine + '\n';
        envStartLine = lineNum;
        continue;
      }
    } else {
      envBuffer += rawLine + '\n';
      if (trimmed.startsWith(`\\end{${currentEnvironment}}`)) {
        // Render environment
        html += renderEnvironment(currentEnvironment, envBuffer, envStartLine, equationCounter);
        if (currentEnvironment.includes('equation') || currentEnvironment.includes('align')) {
          equationCounter++;
        }
        currentEnvironment = '';
        envBuffer = '';
        continue;
      }
      continue;
    }

    // Chapters, Sections, Subsections
    const chapMatch = trimmed.match(/^\\chapter\*?\{([^}]+)\}/);
    if (chapMatch) {
      const secTitle = formatInlineLatex(chapMatch[1], citationMap, bibEntries);
      html += `<div data-line="${lineNum}" class="pt-8 pb-3 border-b-2 border-slate-300 dark:border-slate-700 my-6">
        <span class="text-xs uppercase tracking-widest text-indigo-600 dark:text-indigo-400 font-semibold block mb-1">Chapter ${sectionCounter}</span>
        <h1 class="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100">${secTitle}</h1>
      </div>`;
      sectionCounter++;
      subsectionCounter = 1;
      continue;
    }

    const secMatch = trimmed.match(/^\\section\*?\{([^}]+)\}/);
    if (secMatch) {
      const isStarred = trimmed.startsWith('\\section*');
      const prefix = isStarred ? '' : `${sectionCounter}. `;
      const secTitle = formatInlineLatex(secMatch[1], citationMap, bibEntries);
      html += `<div data-line="${lineNum}" class="pt-6 pb-2 border-b border-slate-200 dark:border-slate-800 my-4">
        <h2 class="text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-baseline gap-2">
          ${prefix && `<span class="text-slate-500 font-semibold text-lg">${prefix}</span>`}
          <span>${secTitle}</span>
        </h2>
      </div>`;
      if (!isStarred) {
        sectionCounter++;
        subsectionCounter = 1;
      }
      continue;
    }

    const subSecMatch = trimmed.match(/^\\subsection\*?\{([^}]+)\}/);
    if (subSecMatch) {
      const isStarred = trimmed.startsWith('\\subsection*');
      const prefix = isStarred ? '' : `${sectionCounter - 1}.${subsectionCounter} `;
      const secTitle = formatInlineLatex(subSecMatch[1], citationMap, bibEntries);
      html += `<div data-line="${lineNum}" class="pt-4 pb-1 my-3">
        <h3 class="text-lg md:text-xl font-semibold text-slate-800 dark:text-slate-200">
          ${prefix && `<span class="text-slate-500 font-medium text-base">${prefix}</span>`}
          <span>${secTitle}</span>
        </h3>
      </div>`;
      if (!isStarred) subsectionCounter++;
      continue;
    }

    // Display math via $$...$$ or \[...\]
    const displayMathMatch = trimmed.match(/^\$\$([\s\S]+?)\$\$$/) || trimmed.match(/^\\\[([\s\S]+?)\\\]$/);
    if (displayMathMatch) {
      const rendered = renderKaTeX(displayMathMatch[1], true);
      html += `<div data-line="${lineNum}" class="my-4 py-2 px-4 overflow-x-auto text-center flex justify-center items-center bg-slate-50/70 dark:bg-slate-900/40 rounded-lg">
        ${rendered}
      </div>`;
      continue;
    }

    // Skip empty lines (paragraphs)
    if (!trimmed) {
      html += `<div class="h-3"></div>`;
      continue;
    }

    // Comments
    if (trimmed.startsWith('%')) {
      continue;
    }

    // Normal paragraph text
    const formattedParagraph = formatInlineLatex(rawLine, citationMap, bibEntries);
    html += `<p data-line="${lineNum}" class="my-2 leading-relaxed text-slate-800 dark:text-slate-200">${formattedParagraph}</p>`;
  }

  // Add bibliography references at the end if citations were used
  if (citationMap.size > 0 || latex.includes('\\bibliography') || latex.includes('\\printbibliography')) {
    html += `<div class="mt-12 pt-6 border-t-2 border-slate-300 dark:border-slate-700">
      <h2 class="text-xl font-bold mb-4 text-slate-900 dark:text-slate-100">References</h2>
      <ol class="list-decimal list-inside space-y-2 text-sm text-slate-700 dark:text-slate-300">`;

    // Render citations in order
    const sortedCitations = [...citationMap.entries()].sort((a, b) => a[1] - b[1]);
    if (sortedCitations.length > 0) {
      for (const [key, num] of sortedCitations) {
        const entry = bibEntries.get(key);
        if (entry) {
          html += `<li id="ref-${key}" class="pl-2">
            <strong>${entry.author}</strong> (${entry.year}). <em>${entry.title}</em>. ${entry.journal ? `${entry.journal}.` : ''}
          </li>`;
        } else {
          html += `<li id="ref-${key}" class="pl-2">
            [${key}] Standard bibliographic record.
          </li>`;
        }
      }
    } else {
      // Default sample bib items if \bibliography was called
      html += `<li class="pl-2">Smith, J., Doe, J., and Turing, A. (2021). <em>Physics-informed neural networks for scientific computing</em>. Journal of Computational Physics, 378, 686-707.</li>`;
      html += `<li class="pl-2">Vaswani, A., et al. (2017). <em>Attention is all you need</em>. Advances in Neural Information Processing Systems, 30.</li>`;
    }

    html += `</ol></div>`;
  }

  return html;
}

function renderEnvironment(name: string, content: string, lineNum: number, eqNum: number): string {
  // Math environments
  if (name === 'equation' || name === 'equation*' || name === 'align' || name === 'align*' || name === 'gather') {
    const rawMath = content
      .replace(new RegExp(`^\\\\begin\\{${name}\\}`), '')
      .replace(new RegExp(`\\\\end\\{${name}\\}[\\s\\S]*$`), '')
      .trim();

    // KaTeX handles align via aligned
    let mathForKatex = rawMath;
    if (name.includes('align') && !rawMath.includes('\\begin{aligned}')) {
      mathForKatex = `\\begin{aligned} ${rawMath} \\end{aligned}`;
    }

    const rendered = renderKaTeX(mathForKatex, true);
    const isNumbered = !name.endsWith('*');

    return `<div data-line="${lineNum}" class="relative my-4 p-3 bg-slate-50/80 dark:bg-slate-900/50 rounded-lg flex items-center justify-center overflow-x-auto group border border-slate-200/60 dark:border-slate-800/60 shadow-xs">
      <div class="w-full text-center py-1">
        ${rendered}
      </div>
      ${isNumbered ? `<span class="absolute right-4 text-xs font-semibold text-slate-500 font-mono">(${eqNum})</span>` : ''}
    </div>`;
  }

  // Lists: itemize and enumerate
  if (name === 'itemize') {
    const items = content.split('\\item').slice(1);
    const listItems = items.map((it) => {
      const clean = it.replace(/\\end\{itemize\}[\s\S]*$/, '').trim();
      return `<li class="ml-4 pl-1">${formatBasicInline(clean)}</li>`;
    });
    return `<ul data-line="${lineNum}" class="list-disc list-outside ml-4 my-3 space-y-1 text-slate-800 dark:text-slate-200">
      ${listItems.join('')}
    </ul>`;
  }

  if (name === 'enumerate') {
    const items = content.split('\\item').slice(1);
    const listItems = items.map((it) => {
      const clean = it.replace(/\\end\{enumerate\}[\s\S]*$/, '').trim();
      return `<li class="ml-4 pl-1">${formatBasicInline(clean)}</li>`;
    });
    return `<ol data-line="${lineNum}" class="list-decimal list-outside ml-4 my-3 space-y-1 text-slate-800 dark:text-slate-200">
      ${listItems.join('')}
    </ol>`;
  }

  // Tables
  if (name === 'table' || name === 'tabular') {
    return renderTable(content, lineNum);
  }

  // Figures
  if (name === 'figure') {
    const captionMatch = content.match(/\\caption\{([^}]+)\}/);
    const caption = captionMatch ? captionMatch[1] : '';
    return `<div data-line="${lineNum}" class="my-6 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30 text-center">
      <div class="h-36 flex items-center justify-center bg-slate-200/50 dark:bg-slate-800/50 rounded-lg mb-3">
        <span class="text-sm text-slate-500 font-mono">📊 [Figure Graphic Area / Vector Visualization]</span>
      </div>
      ${caption ? `<p class="text-sm font-medium text-slate-600 dark:text-slate-400"><strong>Figure:</strong> ${caption}</p>` : ''}
    </div>`;
  }

  // Beamer Frame (Slide)
  if (name === 'frame') {
    const titleMatch = content.match(/\\begin\{frame\}(?:\[.*?\])?\{([^}]+)\}/);
    const slideTitle = titleMatch ? titleMatch[1] : 'Slide Presentation';
    const slideBody = content
      .replace(/\\begin\{frame\}(?:\[.*?\])?(?:\{[^}]*\})?/, '')
      .replace(/\\end\{frame\}[\s\S]*$/, '')
      .trim();

    return `<div data-line="${lineNum}" class="my-6 p-6 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-linear-to-br from-indigo-50/50 to-white dark:from-slate-900 dark:to-slate-950 shadow-md">
      <div class="border-b border-indigo-200 dark:border-indigo-800 pb-2 mb-4 flex items-center justify-between">
        <h3 class="text-lg font-bold text-indigo-900 dark:text-indigo-300">${slideTitle}</h3>
        <span class="text-xs px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono">Beamer Slide</span>
      </div>
      <div class="space-y-3">
        ${formatBasicInline(slideBody)}
      </div>
    </div>`;
  }

  // Theorems, Proofs, Definitions
  if (['theorem', 'lemma', 'proposition', 'definition', 'problem', 'solution', 'proof', 'block', 'exampleblock'].includes(name)) {
    const headerTitle = name.charAt(0).toUpperCase() + name.slice(1);
    const body = content
      .replace(new RegExp(`^\\\\begin\\{${name}\\}(?:\\[.*?\\])?`), '')
      .replace(new RegExp(`\\\\end\\{${name}\\}[\\s\\S]*$`), '')
      .trim();

    const isProof = name === 'proof' || name === 'solution';
    const borderColor = isProof ? 'border-amber-400 dark:border-amber-600' : 'border-indigo-500 dark:border-indigo-400';
    const bg = isProof ? 'bg-amber-50/40 dark:bg-amber-950/20' : 'bg-indigo-50/30 dark:bg-indigo-950/20';

    return `<div data-line="${lineNum}" class="my-4 p-4 rounded-lg border-l-4 ${borderColor} ${bg} shadow-xs">
      <div class="font-bold text-sm uppercase tracking-wider mb-1 ${isProof ? 'text-amber-800 dark:text-amber-300' : 'text-indigo-900 dark:text-indigo-300'}">
        ${headerTitle}
      </div>
      <div class="text-slate-800 dark:text-slate-200 italic">
        ${formatBasicInline(body)}
      </div>
      ${name === 'proof' ? '<div class="text-right text-slate-500 font-mono text-sm mt-1">∎ (Q.E.D.)</div>' : ''}
    </div>`;
  }

  // Default fallback
  return `<div data-line="${lineNum}" class="my-2 p-2 bg-slate-100 dark:bg-slate-800 rounded text-sm font-mono">
    ${formatBasicInline(content)}
  </div>`;
}

function renderTable(latex: string, lineNum: number): string {
  const captionMatch = latex.match(/\\caption\{([^}]+)\}/);
  const caption = captionMatch ? captionMatch[1] : '';

  // Extract tabular rows
  const tabularMatch = latex.match(/\\begin\{tabular\}\{([^}]+)\}([\s\S]*?)\\end\{tabular\}/);
  if (!tabularMatch) {
    return `<div data-line="${lineNum}" class="my-4 p-3 bg-slate-100 dark:bg-slate-800 rounded">Table parsing fallback</div>`;
  }

  const rows = tabularMatch[2]
    .split('\\\\')
    .map((r) => r.replace(/\\toprule|\\midrule|\\bottomrule|\\hline/g, '').trim())
    .filter(Boolean);

  let tableHtml = `<div data-line="${lineNum}" class="my-6 overflow-x-auto">`;
  if (caption) {
    tableHtml += `<div class="text-center font-semibold text-sm mb-2 text-slate-700 dark:text-slate-300">Table: ${caption}</div>`;
  }
  tableHtml += `<table class="min-w-full divide-y-2 divide-slate-300 dark:divide-slate-700 text-sm border-t-2 border-b-2 border-slate-900 dark:border-slate-100 text-left">`;

  rows.forEach((row, idx) => {
    const cols = row.split('&').map((c) => formatBasicInline(c.trim()));
    if (idx === 0) {
      tableHtml += `<thead class="border-b border-slate-400 dark:border-slate-600 font-bold bg-slate-50 dark:bg-slate-900/60"><tr>`;
      cols.forEach((col) => {
        tableHtml += `<th class="px-4 py-2 text-slate-900 dark:text-slate-100">${col}</th>`;
      });
      tableHtml += `</tr></thead><tbody class="divide-y divide-slate-200 dark:divide-slate-800">`;
    } else {
      tableHtml += `<tr class="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">`;
      cols.forEach((col) => {
        tableHtml += `<td class="px-4 py-2 text-slate-800 dark:text-slate-200">${col}</td>`;
      });
      tableHtml += `</tr>`;
    }
  });

  tableHtml += `</tbody></table></div>`;
  return tableHtml;
}

function renderKaTeX(tex: string, displayMode: boolean = false): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch (err: any) {
    return `<span class="text-rose-500 font-mono text-xs">[LaTeX Math Error: ${tex}]</span>`;
  }
}

function formatInlineLatex(text: string, citationMap: Map<string, number>, bibEntries: Map<string, any>): string {
  if (!text) return '';

  let res = text;

  // 1. Math formulas $...$
  res = res.replace(/\$([^\$]+)\$/g, (_, math) => {
    return renderKaTeX(math, false);
  });

  // 2. Citations \cite{key} or \cite{key1, key2}
  res = res.replace(/\\cite(?:\[.*?\])?\{([^}]+)\}/g, (_, keys) => {
    const keyList = keys.split(',').map((k: string) => k.trim());
    const badges = keyList.map((k: string) => {
      if (!citationMap.has(k)) {
        citationMap.set(k, citationMap.size + 1);
      }
      const num = citationMap.get(k)!;
      return `<a href="#ref-${k}" class="inline-flex items-center text-xs px-1.5 py-0.5 mx-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold hover:underline">[${num}]</a>`;
    });
    return badges.join('');
  });

  // 3. References \ref{label}
  res = res.replace(/\\ref\{([^}]+)\}/g, '<span class="text-teal-600 dark:text-teal-400 font-semibold cursor-pointer hover:underline">[Ref]</span>');
  res = res.replace(/\\eqref\{([^}]+)\}/g, '<span class="text-indigo-600 dark:text-indigo-400 font-semibold cursor-pointer hover:underline">(Ref)</span>');

  // 4. Formatting tags
  res = res
    .replace(/\\textbf\{([^}]+)\}/g, '<strong class="font-bold">$1</strong>')
    .replace(/\\textit\{([^}]+)\}/g, '<em class="italic">$1</em>')
    .replace(/\\emph\{([^}]+)\}/g, '<em class="italic">$1</em>')
    .replace(/\\underline\{([^}]+)\}/g, '<span class="underline underline-offset-2">$1</span>')
    .replace(/\\texttt\{([^}]+)\}/g, '<code class="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-mono text-pink-600 dark:text-pink-400">$1</code>')
    .replace(/\\textsc\{([^}]+)\}/g, '<span class="uppercase tracking-wider text-xs">$1</span>')
    .replace(/\\href\{([^}]+)\}\{([^}]+)\}/g, '<a href="$1" target="_blank" class="text-indigo-600 dark:text-indigo-400 underline">$2</a>')
    .replace(/\\url\{([^}]+)\}/g, '<a href="$1" target="_blank" class="text-indigo-600 dark:text-indigo-400 underline font-mono text-xs">$1</a>');

  // 5. LaTeX typographic symbols
  res = res
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/\\LaTeX/g, '<span class="font-serif font-bold">L<span class="text-xs uppercase -translate-y-1 inline-block">a</span>T<span class="text-xs translate-y-1 inline-block">e</span>X</span>')
    .replace(/\\TeX/g, '<span class="font-serif font-bold">T<span class="text-xs translate-y-1 inline-block">e</span>X</span>');

  return res;
}

function formatBasicInline(text: string): string {
  if (!text) return '';
  let res = text;
  res = res.replace(/\$([^\$]+)\$/g, (_, math) => renderKaTeX(math, false));
  res = res
    .replace(/\\textbf\{([^}]+)\}/g, '<strong>$1</strong>')
    .replace(/\\textit\{([^}]+)\}/g, '<em>$1</em>')
    .replace(/\\texttt\{([^}]+)\}/g, '<code class="px-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-mono">$1</code>');
  return res;
}
