/**
 * Spell Checker Utility for English and LaTeX Terminology
 * Focuses on common typos and LaTeX-specific command misspellings.
 */

// Common English typos
const COMMON_TYPOS: Record<string, string> = {
  'teh': 'the',
  'recieve': 'receive',
  'adress': 'address',
  'separate': 'separate',
  'occured': 'occurred',
  'accomodate': 'accommodate',
  'definately': 'definitely',
  'goverment': 'government',
  'enviroment': 'environment',
  'truely': 'truly',
  'untill': 'until',
  'wich': 'which',
  'beleive': 'believe',
  'arguement': 'argument',
  'transfered': 'transferred',
  'refered': 'referred',
  'commited': 'committed',
  'wether': 'whether',
  'writting': 'writing',
  'beggining': 'beginning',
  'occurence': 'occurrence',
  'sucess': 'success',
  'tommorrow': 'tomorrow',
  'neccessary': 'necessary',
};

// Common LaTeX specific typos (commands and environments)
const LATEX_TYPOS: Record<string, string> = {
  '\\docomentclass': '\\documentclass',
  '\\usepacakge': '\\usepackage',
  '\\begin{docoment}': '\\begin{document}',
  '\\begin{abstractt}': '\\begin{abstract}',
  '\\begin{enviroment}': '\\begin{environment}',
  '\\sectionn': '\\section',
  '\\subection': '\\subsection',
  '\\maketitlle': '\\maketitle',
  '\\tableofcontnets': '\\tableofcontents',
  '\\bibliographystyll': '\\bibliographystyle',
  '\\citee': '\\cite',
  '\\reff': '\\ref',
  '\\labell': '\\label',
  '\\vpace': '\\vspace',
  '\\hpace': '\\hspace',
  '\\textitt': '\\textit',
  '\\textbb': '\\textbf',
  '\\textttt': '\\texttt',
  '\\end{docoment}': '\\end{document}',
  '\\vfilll': '\\vfill',
  '\\hfilll': '\\hfill',
  '\\newlinee': '\\newline',
  '\\begin{alignn}': '\\begin{align}',
  '\\begin{equatcion}': '\\begin{equation}',
};

export interface SpellError {
  word: string;
  suggestion: string;
  index: number;
  length: number;
}

/**
 * Identifies spelling errors in the given text.
 */
export function checkSpelling(text: string): SpellError[] {
  const errors: SpellError[] = [];

  // 1. Check LaTeX specific typos first (full commands)
  for (const [typo, suggestion] of Object.entries(LATEX_TYPOS)) {
    let index = text.indexOf(typo);
    while (index !== -1) {
      errors.push({
        word: typo,
        suggestion,
        index,
        length: typo.length,
      });
      index = text.indexOf(typo, index + 1);
    }
  }

  // 2. Check English typos (word-based)
  // We use a regex to find words and then check against our dictionary
  const wordRegex = /\b[a-zA-Z]+\b/g;
  let match;
  while ((match = wordRegex.exec(text)) !== null) {
    const word = match[0].toLowerCase();
    const index = match.index;
    
    // Skip if it's already part of a LaTeX command or error we already found
    if (text[index - 1] === '\\' || errors.some(e => index >= e.index && index < e.index + e.length)) {
      continue;
    }

    if (COMMON_TYPOS[word]) {
      errors.push({
        word: match[0],
        suggestion: COMMON_TYPOS[word],
        index,
        length: word.length,
      });
    }
  }

  return errors.sort((a, b) => a.index - b.index);
}

/**
 * Injects spell error markers into a Prism-highlighted HTML string.
 * This is complex because we must not break existing HTML tags.
 */
export function injectSpellMarkers(html: string, errors: SpellError[]): string {
  if (errors.length === 0) return html;

  // Since we are working with highlighted HTML, we need to map the original indices
  // to the positions in the HTML string, which is hard.
  // Instead, let's try a different approach:
  // We can apply spell checking BEFORE highlighting by extending Prism,
  // or we can use a simpler "after-the-fact" regex-based markup if we can ensure
  // we only target text nodes.
  
  // For this app, let's try extending Prism grammar or using a custom post-processor
  // that understands the HTML structure.
  
  return html;
}
