/**
 * Speech utility for converting LaTeX documents into natural, speakable text.
 */

export function cleanLatexForSpeech(latex: string, isSelection: boolean = false): string {
  if (!latex || !latex.trim()) return '';

  let text = latex;

  // If not a snippet selection, focus on the document body between \begin{document} and \end{document}
  if (!isSelection) {
    const beginDoc = text.indexOf('\\begin{document}');
    const endDoc = text.lastIndexOf('\\end{document}');
    if (beginDoc !== -1) {
      const start = beginDoc + '\\begin{document}'.length;
      text = endDoc !== -1 ? text.slice(start, endDoc) : text.slice(start);
    }
  }

  // Strip LaTeX comments
  text = text.replace(/(^|[^\\])%.*$/gm, '$1');

  // Convert common structural tags to natural spoken cues
  text = text.replace(/\\part\*?\{([^}]+)\}/gi, 'Part: $1. ');
  text = text.replace(/\\chapter\*?\{([^}]+)\}/gi, 'Chapter: $1. ');
  text = text.replace(/\\section\*?\{([^}]+)\}/gi, 'Section: $1. ');
  text = text.replace(/\\subsection\*?\{([^}]+)\}/gi, 'Subsection: $1. ');
  text = text.replace(/\\subsubsection\*?\{([^}]+)\}/gi, 'Sub-subsection: $1. ');
  text = text.replace(/\\paragraph\*?\{([^}]+)\}/gi, 'Paragraph: $1. ');

  // Document metadata if present
  text = text.replace(/\\title\*?\{([^}]+)\}/gi, 'Title: $1. ');
  text = text.replace(/\\author\*?\{([^}]+)\}/gi, 'By $1. ');
  text = text.replace(/\\date\*?\{([^}]+)\}/gi, 'Date: $1. ');

  // Formatting commands - keep inner text
  text = text.replace(/\\(?:textbf|textit|textsl|textsc|textsf|texttt|textmd|textnormal|emph)\{([^}]+)\}/gi, '$1');
  text = text.replace(/\\underline\{([^}]+)\}/gi, '$1');

  // Citations & References
  text = text.replace(/\\cite[a-z]*\*?(?:\[[^\]]*\])?\{([^}]+)\}/gi, 'reference $1');
  text = text.replace(/\\(?:ref|eqref|pageref)\{([^}]+)\}/gi, 'reference $1');

  // Bullet items
  text = text.replace(/\\item\s*/gi, 'Point: ');

  // Math equations - translate display math
  text = text.replace(/\\begin\{(?:equation|align|gather)\*?\}[\s\S]*?\\end\{(?:equation|align|gather)\*?\}/gi, ' [Mathematical formula] ');
  text = text.replace(/\$\$[\s\S]*?\$\$/g, ' [Mathematical formula] ');
  text = text.replace(/\\\[[\s\S]*?\\\]/g, ' [Mathematical formula] ');

  // Inline math: replace simple math or describe
  text = text.replace(/\$([^$]+)\$/g, (_, math) => {
    return cleanMathForSpeech(math);
  });

  // Strip environments begins and ends
  text = text.replace(/\\(?:begin|end)\{[^}]+\}/gi, '');

  // Strip remaining commands like \label, \vspace, \hspace, \newpage, \clearpage
  text = text.replace(/\\(?:label|vspace|hspace|newpage|clearpage|centering|raggedright|raggedleft)\*?(?:\{[^}]*\})?(?:\[[^\]]*\])?/gi, '');
  text = text.replace(/\\[a-zA-Z]+(?:\*|\{[^}]*\}|\[[^\]]*\])*/g, ' ');

  // Common LaTeX escape characters
  text = text.replace(/\\&/g, ' and ');
  text = text.replace(/\\%/g, ' percent ');
  text = text.replace(/\\\$/g, ' dollars ');
  text = text.replace(/\\_/g, ' ');
  text = text.replace(/\\#/g, ' number ');
  text = text.replace(/\\\\/g, '. ');
  text = text.replace(/~/g, ' ');
  text = text.replace(/--/g, '—');

  // Clean brackets and whitespace
  text = text.replace(/[{}]/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();

  return text;
}

function cleanMathForSpeech(math: string): string {
  let m = math.trim();
  m = m.replace(/\\alpha/g, ' alpha ');
  m = m.replace(/\\beta/g, ' beta ');
  m = m.replace(/\\gamma/g, ' gamma ');
  m = m.replace(/\\theta/g, ' theta ');
  m = m.replace(/\\lambda/g, ' lambda ');
  m = m.replace(/\\pi/g, ' pi ');
  m = m.replace(/\\sigma/g, ' sigma ');
  m = m.replace(/\\mu/g, ' mu ');
  m = m.replace(/\\sum/g, ' sum ');
  m = m.replace(/\\int/g, ' integral ');
  m = m.replace(/\\infty/g, ' infinity ');
  m = m.replace(/\\times/g, ' times ');
  m = m.replace(/\\div/g, ' divided by ');
  m = m.replace(/\\le|\\leq/g, ' less than or equal to ');
  m = m.replace(/\\ge|\\geq/g, ' greater than or equal to ');
  m = m.replace(/\\ne|\\neq/g, ' not equal to ');
  m = m.replace(/\\approx/g, ' approximately ');
  m = m.replace(/=/g, ' equals ');
  m = m.replace(/\+/g, ' plus ');
  m = m.replace(/-/g, ' minus ');
  m = m.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 over $2');
  m = m.replace(/\\sqrt\{([^}]+)\}/g, 'square root of $1');
  m = m.replace(/\^2/g, ' squared ');
  m = m.replace(/\^3/g, ' cubed ');
  m = m.replace(/\^\{([^}]+)\}/g, ' to the power of $1 ');
  m = m.replace(/_\{([^}]+)\}/g, ' sub $1 ');
  m = m.replace(/\\[a-zA-Z]+/g, ' ');
  m = m.replace(/[{}()]/g, ' ');
  return m;
}
