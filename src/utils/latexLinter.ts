import { CompileDiagnostic } from '../types';

export interface LinterSummary {
  errors: number;
  warnings: number;
  redundant: number;
  unusedPackages: number;
  syntaxErrors: number;
  total: number;
}

export function runLatexLinter(latex: string): CompileDiagnostic[] {
  const diagnostics: CompileDiagnostic[] = [];
  const lines = latex.split('\n');
  const fullText = latex;

  // ----------------------------------------------------
  // 1. SYNTAX CHECKS
  // ----------------------------------------------------
  const envStack: Array<{ name: string; line: number }> = [];
  const labelsSeen = new Map<string, number>();

  let hasDocumentClass = false;
  let hasBeginDocument = false;
  let hasEndDocument = false;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i];

    // Strip comments (unless escaped \%)
    const commentIdx = rawLine.indexOf('%');
    const isComment = commentIdx !== -1 && (commentIdx === 0 || rawLine[commentIdx - 1] !== '\\');
    const line = isComment ? rawLine.slice(0, commentIdx) : rawLine;

    if (/\\documentclass/i.test(line)) hasDocumentClass = true;
    if (/\\begin\{document\}/i.test(line)) hasBeginDocument = true;
    if (/\\end\{document\}/i.test(line)) hasEndDocument = true;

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
          category: 'syntax',
          message: `Unexpected \\end{${endName}} without matching \\begin.`,
          hint: `Remove this \\end{${endName}} or add \\begin{${endName}} earlier in your document.`,
          sourceText: rawLine.trim(),
        });
      } else {
        const last = envStack.pop()!;
        if (last.name !== endName) {
          diagnostics.push({
            line: lineNum,
            type: 'error',
            category: 'syntax',
            message: `Mismatched environment: \\begin{${last.name}} on line ${last.line} closed by \\end{${endName}}.`,
            hint: `Change \\end{${endName}} to \\end{${last.name}} to match opening block.`,
            sourceText: rawLine.trim(),
          });
        }
      }
    }

    // Check brace balance on this line
    let openBraces = 0;
    let closeBraces = 0;
    let isEscaped = false;
    for (let c = 0; c < line.length; c++) {
      const char = line[c];
      if (char === '\\') {
        isEscaped = true;
        continue;
      }
      if (!isEscaped) {
        if (char === '{') openBraces++;
        if (char === '}') closeBraces++;
      }
      isEscaped = false;
    }

    // Unescaped & outside tabular/align/matrix
    if (line.includes('&') && !line.includes('\\&')) {
      const isInsideTableOrAlign = envStack.some((e) =>
        ['tabular', 'table', 'align', 'align*', 'pmatrix', 'bmatrix', 'vmatrix', 'matrix', 'cases'].includes(e.name)
      );
      if (!isInsideTableOrAlign) {
        diagnostics.push({
          line: lineNum,
          type: 'warning',
          category: 'syntax',
          message: `Unescaped '&' found outside tabular or math align environment.`,
          hint: `Use '\\&' to display an ampersand in body text.`,
          sourceText: rawLine.trim(),
        });
      }
    }

    // Unescaped _ or ^ outside math mode
    if ((line.includes('_') && !line.includes('\\_')) || (line.includes('^') && !line.includes('\\^'))) {
      const isInsideMathEnv = envStack.some((e) =>
        ['equation', 'equation*', 'align', 'align*', 'gather', 'matrix', 'pmatrix', 'bmatrix'].includes(e.name)
      );
      // Check if inside $...$ or $$...$$
      const mathSplit = line.split('$');
      const isOutsideDollarMath = mathSplit.length % 2 !== 0 && !isInsideMathEnv;
      
      if (isOutsideDollarMath && line.includes('_') && !line.includes('\\_') && !/\\(?:label|cite|ref|href|includegraphics|url|usepackage)\{.*?_.*?\}/.test(line)) {
        diagnostics.push({
          line: lineNum,
          type: 'warning',
          category: 'syntax',
          message: `Unescaped underscore '_' in regular text.`,
          hint: `In LaTeX, underscores outside math mode must be escaped as '\\_'.`,
          sourceText: rawLine.trim(),
        });
      }
    }

    // Missing \item inside itemize or enumerate
    const currentDeepestEnv = envStack[envStack.length - 1];
    if (currentDeepestEnv && ['itemize', 'enumerate', 'description'].includes(currentDeepestEnv.name)) {
      const trimmed = line.trim();
      if (trimmed.length > 0 && !trimmed.startsWith('\\item') && !trimmed.startsWith('\\begin') && !trimmed.startsWith('\\end') && !trimmed.startsWith('%')) {
        // If line is not indented with \item
        if (rawLine === lines[currentDeepestEnv.line]) {
          diagnostics.push({
            line: lineNum,
            type: 'info',
            category: 'syntax',
            message: `Text directly inside \\begin{${currentDeepestEnv.name}} without \\item.`,
            hint: `Add '\\item ' before list items.`,
            sourceText: rawLine.trim(),
          });
        }
      }
    }

    // Common misspelled LaTeX command warnings
    const typoCommands = [
      { typo: /\\docomentclass\b/g, correct: '\\documentclass' },
      { typo: /\\usepacakge\b/g, correct: '\\usepackage' },
      { typo: /\\sectionn\b/g, correct: '\\section' },
      { typo: /\\subection\b/g, correct: '\\subsection' },
      { typo: /\\maketitlle\b/g, correct: '\\maketitle' },
      { typo: /\\tableofcontnets\b/g, correct: '\\tableofcontents' },
      { typo: /\\bibliographystyll\b/g, correct: '\\bibliographystyle' },
      { typo: /\\equatcion\b/g, correct: '\\equation' },
    ];
    for (const typo of typoCommands) {
      if (typo.typo.test(line)) {
        diagnostics.push({
          line: lineNum,
          type: 'error',
          category: 'syntax',
          message: `Command syntax typo detected: did you mean '${typo.correct}'?`,
          hint: `Replace with standard LaTeX command '${typo.correct}'.`,
          sourceText: rawLine.trim(),
          autoFix: {
            label: `Fix typo to ${typo.correct}`,
          },
        });
      }
    }

    // ----------------------------------------------------
    // 2. REDUNDANT COMMANDS CHECKS
    // ----------------------------------------------------

    // Empty text formatting commands: \textbf{}, \textit{}, \emph{}, etc.
    const emptyCommandMatch = line.match(/\\(textbf|textit|emph|underline|textsf|texttt)\{\s*\}/);
    if (emptyCommandMatch) {
      diagnostics.push({
        line: lineNum,
        type: 'warning',
        category: 'redundant',
        message: `Empty formatting command \\${emptyCommandMatch[1]}{}.`,
        hint: `Remove empty \\${emptyCommandMatch[1]}{} as it has no visual effect.`,
        sourceText: rawLine.trim(),
      });
    }

    // Empty section commands: \section{}, \subsection{}
    const emptySectionMatch = line.match(/\\(part|chapter|section|subsection|subsubsection)\{\s*\}/);
    if (emptySectionMatch) {
      diagnostics.push({
        line: lineNum,
        type: 'warning',
        category: 'redundant',
        message: `Empty \\${emptySectionMatch[1]}{}. Section title is missing.`,
        hint: `Provide a title for this section or remove the command.`,
        sourceText: rawLine.trim(),
      });
    }

    // Redundant duplicate labels
    const labelMatches = [...line.matchAll(/\\label\{([^}]+)\}/g)];
    for (const m of labelMatches) {
      const key = m[1].trim();
      if (labelsSeen.has(key)) {
        diagnostics.push({
          line: lineNum,
          type: 'warning',
          category: 'redundant',
          message: `Duplicate label key '\\label{${key}}' (first defined at line ${labelsSeen.get(key)}).`,
          hint: `Label keys must be unique to avoid broken \\ref and \\eqref references.`,
          sourceText: rawLine.trim(),
        });
      } else {
        labelsSeen.set(key, lineNum);
      }
    }

    // Redundant consecutive linebreaks
    if (/\\\\{2,}/.test(line)) {
      diagnostics.push({
        line: lineNum,
        type: 'info',
        category: 'redundant',
        message: `Consecutive line breaks '\\\\\\\\' detected.`,
        hint: `Use \\vspace{...} instead of chaining multiple '\\\\' for vertical spacing.`,
        sourceText: rawLine.trim(),
      });
    }

    // Empty math blocks: $$ $$ or $ $
    if (/\$\s*\$|\$\$\s*\$\$/.test(line)) {
      diagnostics.push({
        line: lineNum,
        type: 'warning',
        category: 'redundant',
        message: `Empty math environment '$ $' or '$$ $$'.`,
        hint: `Remove empty math tags.`,
        sourceText: rawLine.trim(),
      });
    }

    // Multiple consecutive \clearpage or \newpage
    if (/\\clearpage\s*\\clearpage|\\newpage\s*\\newpage/.test(line)) {
      diagnostics.push({
        line: lineNum,
        type: 'info',
        category: 'redundant',
        message: `Redundant consecutive page breaks.`,
        hint: `A single \\clearpage is sufficient.`,
        sourceText: rawLine.trim(),
      });
    }
  }

  // Any remaining unclosed environments
  while (envStack.length > 0) {
    const unclosed = envStack.pop()!;
    diagnostics.push({
      line: unclosed.line,
      type: 'error',
      category: 'syntax',
      message: `Unclosed environment: \\begin{${unclosed.name}} at line ${unclosed.line} was never closed.`,
      hint: `Add \\end{${unclosed.name}} before the end of the document.`,
    });
  }

  // Document class & document tags warning
  if (fullText.trim().length > 50 && !hasDocumentClass) {
    diagnostics.push({
      line: 1,
      type: 'info',
      category: 'syntax',
      message: `Missing \\documentclass declaration.`,
      hint: `Add '\\documentclass{article}' at the very top of your LaTeX source.`,
    });
  }
  if (fullText.trim().length > 50 && hasBeginDocument && !hasEndDocument) {
    diagnostics.push({
      line: lines.length,
      type: 'error',
      category: 'syntax',
      message: `Missing \\end{document} at end of file.`,
      hint: `Add \\end{document} to cleanly terminate document compilation.`,
    });
  }

  // ----------------------------------------------------
  // 3. UNUSED PACKAGES CHECKS
  // ----------------------------------------------------
  const packageMatches = [...fullText.matchAll(/\\usepackage(?:\[.*?\])?\{([^}]+)\}/g)];
  const importedPackages = new Map<string, { line: number; count: number }>();

  packageMatches.forEach((match) => {
    const index = match.index || 0;
    const lineNumber = fullText.substring(0, index).split('\n').length;
    const pkgList = match[1].split(',').map((p) => p.trim());

    pkgList.forEach((pkg) => {
      if (!pkg) return;
      const existing = importedPackages.get(pkg);
      if (existing) {
        existing.count++;
        diagnostics.push({
          line: lineNumber,
          type: 'warning',
          category: 'redundant',
          message: `Package '${pkg}' is imported multiple times.`,
          hint: `Remove duplicate \\usepackage{${pkg}} to clean up document preamble.`,
        });
      } else {
        importedPackages.set(pkg, { line: lineNumber, count: 1 });
      }
    });
  });

  // Package utilization rules: [packageName, regexToCheckUsage, description]
  const packageUsageRules: Array<{ pkg: string; test: RegExp; description: string }> = [
    {
      pkg: 'graphicx',
      test: /\\includegraphics/,
      description: 'Used for inserting external figures and images',
    },
    {
      pkg: 'tikz',
      test: /\\begin\{tikzpicture\}|\\tikz\b/,
      description: 'Used for drawing vector graphics and diagrams',
    },
    {
      pkg: 'booktabs',
      test: /\\(?:toprule|midrule|bottomrule|cmidrule)/,
      description: 'Used for high-quality professional table rules',
    },
    {
      pkg: 'amsmath',
      test: /\\begin\{(?:align|gather|multline|bmatrix|pmatrix|vmatrix|cases)\}|\\[a-zA-Z]+|\$|\$\$/,
      description: 'Used for advanced mathematical formatting',
    },
    {
      pkg: 'amssymb',
      test: /\\(?:mathbb|mathbf|mathcal|mathbbm|approx|equiv|forall|exists|infty|rightarrow|leftarrow)/,
      description: 'Used for extended mathematical symbols and fonts',
    },
    {
      pkg: 'hyperref',
      test: /\\(?:href|url|hypersetup|autoref)/,
      description: 'Used for clickable hyperlinks and PDF navigation',
    },
    {
      pkg: 'url',
      test: /\\url/,
      description: 'Used for formatting web URLs',
    },
    {
      pkg: 'xcolor',
      test: /\\(?:color|textcolor|definecolor|colorbox)/,
      description: 'Used for colored text and highlights',
    },
    {
      pkg: 'algorithm',
      test: /\\begin\{(?:algorithm|algorithmic)\}/,
      description: 'Used for pseudocode algorithm environments',
    },
    {
      pkg: 'listings',
      test: /\\begin\{lstlisting\}|\\lstinline/,
      description: 'Used for source code syntax blocks',
    },
    {
      pkg: 'subcaption',
      test: /\\begin\{(?:subfigure|subtable)\}|\\subcaption/,
      description: 'Used for sub-figures and sub-tables',
    },
  ];

  packageUsageRules.forEach(({ pkg, test, description }) => {
    const pkgInfo = importedPackages.get(pkg);
    if (pkgInfo) {
      // Check if document uses this package anywhere outside the \usepackage line itself
      const linesWithoutPreamble = lines.slice(pkgInfo.line);
      const remainingDoc = linesWithoutPreamble.join('\n');
      
      if (!test.test(remainingDoc)) {
        diagnostics.push({
          line: pkgInfo.line,
          type: 'warning',
          category: 'unused_package',
          message: `Unused package '${pkg}' detected.`,
          hint: `${description}. No usage was found in this document. Remove it to speed up compilation.`,
        });
      }
    }
  });

  // Sort by line number ascending
  diagnostics.sort((a, b) => a.line - b.line);

  return diagnostics;
}

export function getLinterSummary(diagnostics: CompileDiagnostic[]): LinterSummary {
  let errors = 0;
  let warnings = 0;
  let redundant = 0;
  let unusedPackages = 0;
  let syntaxErrors = 0;

  diagnostics.forEach((d) => {
    if (d.type === 'error') errors++;
    if (d.type === 'warning') warnings++;

    if (d.category === 'syntax') syntaxErrors++;
    else if (d.category === 'unused_package') unusedPackages++;
    else if (d.category === 'redundant') redundant++;
  });

  return {
    errors,
    warnings,
    redundant,
    unusedPackages,
    syntaxErrors,
    total: diagnostics.length,
  };
}
