export interface LatexSymbol {
  command: string;
  name: string;
  symbol: string;
  category: 'greek' | 'operators' | 'relations' | 'arrows' | 'delimiters' | 'calculus' | 'logic';
}

export const LATEX_SYMBOLS: LatexSymbol[] = [
  // Greek Lowercase
  { command: '\\alpha', name: 'alpha', symbol: 'α', category: 'greek' },
  { command: '\\beta', name: 'beta', symbol: 'β', category: 'greek' },
  { command: '\\gamma', name: 'gamma', symbol: 'γ', category: 'greek' },
  { command: '\\delta', name: 'delta', symbol: 'δ', category: 'greek' },
  { command: '\\epsilon', name: 'epsilon', symbol: 'ϵ', category: 'greek' },
  { command: '\\varepsilon', name: 'varepsilon', symbol: 'ε', category: 'greek' },
  { command: '\\zeta', name: 'zeta', symbol: 'ζ', category: 'greek' },
  { command: '\\eta', name: 'eta', symbol: 'η', category: 'greek' },
  { command: '\\theta', name: 'theta', symbol: 'θ', category: 'greek' },
  { command: '\\vartheta', name: 'vartheta', symbol: 'ϑ', category: 'greek' },
  { command: '\\iota', name: 'iota', symbol: 'ι', category: 'greek' },
  { command: '\\kappa', name: 'kappa', symbol: 'κ', category: 'greek' },
  { command: '\\lambda', name: 'lambda', symbol: 'λ', category: 'greek' },
  { command: '\\mu', name: 'mu', symbol: 'μ', category: 'greek' },
  { command: '\\nu', name: 'nu', symbol: 'ν', category: 'greek' },
  { command: '\\xi', name: 'xi', symbol: 'ξ', category: 'greek' },
  { command: '\\pi', name: 'pi', symbol: 'π', category: 'greek' },
  { command: '\\rho', name: 'rho', symbol: 'ρ', category: 'greek' },
  { command: '\\sigma', name: 'sigma', symbol: 'σ', category: 'greek' },
  { command: '\\tau', name: 'tau', symbol: 'τ', category: 'greek' },
  { command: '\\phi', name: 'phi', symbol: 'ϕ', category: 'greek' },
  { command: '\\varphi', name: 'varphi', symbol: 'φ', category: 'greek' },
  { command: '\\chi', name: 'chi', symbol: 'χ', category: 'greek' },
  { command: '\\psi', name: 'psi', symbol: 'ψ', category: 'greek' },
  { command: '\\omega', name: 'omega', symbol: 'ω', category: 'greek' },

  // Greek Uppercase
  { command: '\\Gamma', name: 'Gamma', symbol: 'Γ', category: 'greek' },
  { command: '\\Delta', name: 'Delta', symbol: 'Δ', category: 'greek' },
  { command: '\\Theta', name: 'Theta', symbol: 'Θ', category: 'greek' },
  { command: '\\Lambda', name: 'Lambda', symbol: 'Λ', category: 'greek' },
  { command: '\\Xi', name: 'Xi', symbol: 'Ξ', category: 'greek' },
  { command: '\\Pi', name: 'Pi', symbol: 'Π', category: 'greek' },
  { command: '\\Sigma', name: 'Sigma', symbol: 'Σ', category: 'greek' },
  { command: '\\Phi', name: 'Phi', symbol: 'Φ', category: 'greek' },
  { command: '\\Psi', name: 'Psi', symbol: 'Ψ', category: 'greek' },
  { command: '\\Omega', name: 'Omega', symbol: 'Ω', category: 'greek' },

  // Operators
  { command: '\\pm', name: 'plus-minus', symbol: '±', category: 'operators' },
  { command: '\\mp', name: 'minus-plus', symbol: '∓', category: 'operators' },
  { command: '\\times', name: 'times', symbol: '×', category: 'operators' },
  { command: '\\div', name: 'divide', symbol: '÷', category: 'operators' },
  { command: '\\cdot', name: 'cdot', symbol: '⋅', category: 'operators' },
  { command: '\\cap', name: 'intersection', symbol: '∩', category: 'operators' },
  { command: '\\cup', name: 'union', symbol: '∪', category: 'operators' },
  { command: '\\setminus', name: 'set minus', symbol: '∖', category: 'operators' },
  { command: '\\oplus', name: 'oplus', symbol: '⊕', category: 'operators' },
  { command: '\\otimes', name: 'otimes', symbol: '⊗', category: 'operators' },

  // Relations
  { command: '\\leq', name: 'less than or equal', symbol: '≤', category: 'relations' },
  { command: '\\geq', name: 'greater than or equal', symbol: '≥', category: 'relations' },
  { command: '\\neq', name: 'not equal', symbol: '≠', category: 'relations' },
  { command: '\\approx', name: 'approximately equal', symbol: '≈', category: 'relations' },
  { command: '\\equiv', name: 'equivalent', symbol: '≡', category: 'relations' },
  { command: '\\sim', name: 'similar', symbol: '∼', category: 'relations' },
  { command: '\\propto', name: 'proportional', symbol: '∝', category: 'relations' },
  { command: '\\in', name: 'element of', symbol: '∈', category: 'relations' },
  { command: '\\notin', name: 'not an element of', symbol: '∉', category: 'relations' },
  { command: '\\subset', name: 'subset', symbol: '⊂', category: 'relations' },
  { command: '\\subseteq', name: 'subset or equal', symbol: '⊆', category: 'relations' },

  // Arrows
  { command: '\\rightarrow', name: 'right arrow', symbol: '→', category: 'arrows' },
  { command: '\\Rightarrow', name: 'implies', symbol: '⇒', category: 'arrows' },
  { command: '\\leftarrow', name: 'left arrow', symbol: '←', category: 'arrows' },
  { command: '\\Leftarrow', name: 'implied by', symbol: '⇐', category: 'arrows' },
  { command: '\\leftrightarrow', name: 'if and only if', symbol: '↔', category: 'arrows' },
  { command: '\\Leftrightarrow', name: 'iff (double)', symbol: '⇔', category: 'arrows' },
  { command: '\\mapsto', name: 'maps to', symbol: '↦', category: 'arrows' },
  { command: '\\to', name: 'to', symbol: '→', category: 'arrows' },

  // Calculus
  { command: '\\sum_{i=1}^{n}', name: 'summation', symbol: '∑', category: 'calculus' },
  { command: '\\prod_{i=1}^{n}', name: 'product', symbol: '∏', category: 'calculus' },
  { command: '\\int_{a}^{b}', name: 'integral', symbol: '∫', category: 'calculus' },
  { command: '\\iint', name: 'double integral', symbol: '∬', category: 'calculus' },
  { command: '\\oint', name: 'contour integral', symbol: '∮', category: 'calculus' },
  { command: '\\lim_{x \\to \\infty}', name: 'limit', symbol: 'lim', category: 'calculus' },
  { command: '\\frac{d}{dx}', name: 'derivative', symbol: 'd/dx', category: 'calculus' },
  { command: '\\frac{\\partial f}{\\partial x}', name: 'partial derivative', symbol: '∂f/∂x', category: 'calculus' },
  { command: '\\nabla', name: 'nabla / del', symbol: '∇', category: 'calculus' },
  { command: '\\infty', name: 'infinity', symbol: '∞', category: 'calculus' },

  // Logic
  { command: '\\forall', name: 'for all', symbol: '∀', category: 'logic' },
  { command: '\\exists', name: 'there exists', symbol: '∃', category: 'logic' },
  { command: '\\nexists', name: 'there does not exist', symbol: '∄', category: 'logic' },
  { command: '\\land', name: 'logical and', symbol: '∧', category: 'logic' },
  { command: '\\lor', name: 'logical or', symbol: '∨', category: 'logic' },
  { command: '\\neg', name: 'negation', symbol: '¬', category: 'logic' },
];

export interface SnippetItem {
  id: string;
  name: string;
  prefix: string;
  description: string;
  code: string;
}

export const COMMON_SNIPPETS: SnippetItem[] = [
  {
    id: 'equation',
    name: 'Numbered Equation',
    prefix: '\\begin{equation}',
    description: 'Insert a standard numbered equation',
    code: '\\begin{equation}\n  E = mc^2\n  \\label{eq:energy}\n\\end{equation}\n',
  },
  {
    id: 'align',
    name: 'Multi-line Align',
    prefix: '\\begin{align}',
    description: 'Aligned mathematical derivation',
    code: '\\begin{align}\n  f(x) &= a x^2 + b x + c \\\\\n       &= a(x - x_1)(x - x_2)\n\\end{align}\n',
  },
  {
    id: 'fraction',
    name: 'Fraction',
    prefix: '\\frac',
    description: 'Numerator and denominator fraction',
    code: '\\frac{a}{b}',
  },
  {
    id: 'matrix',
    name: 'Matrix (pmatrix)',
    prefix: '\\begin{pmatrix}',
    description: 'Standard 2x2 round bracket matrix',
    code: '\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}',
  },
  {
    id: 'figure',
    name: 'Figure with Caption',
    prefix: '\\begin{figure}',
    description: 'Centered graphic with caption and label',
    code: '\\begin{figure}[htbp]\n  \\centering\n  % \\includegraphics[width=0.8\\linewidth]{image.png}\n  \\caption{System architecture diagram}\n  \\label{fig:architecture}\n\\end{figure}\n',
  },
  {
    id: 'table',
    name: 'Booktabs Table',
    prefix: '\\begin{table}',
    description: 'Professional academic table',
    code: '\\begin{table}[htbp]\n  \\centering\n  \\caption{Experimental Results Comparison}\n  \\label{tab:results}\n  \\begin{tabular}{lrrr}\n    \\toprule\n    Model & Accuracy (\\%) & Precision & F1-Score \\\\\n    \\midrule\n    Baseline & 84.2 & 0.81 & 0.82 \\\\\n    Proposed & 93.8 & 0.92 & 0.93 \\\\\n    \\bottomrule\n  \\end{tabular}\n\\end{table}\n',
  },
  {
    id: 'itemize',
    name: 'Bulleted List',
    prefix: '\\begin{itemize}',
    description: 'Unordered itemized list',
    code: '\\begin{itemize}\n  \\item First bullet point\n  \\item Second bullet point\n\\end{itemize}\n',
  },
  {
    id: 'enumerate',
    name: 'Numbered List',
    prefix: '\\begin{enumerate}',
    description: 'Ordered enumerated list',
    code: '\\begin{enumerate}\n  \\item First step\n  \\item Second step\n\\end{enumerate}\n',
  },
  {
    id: 'theorem',
    name: 'Theorem Environment',
    prefix: '\\begin{theorem}',
    description: 'Formal mathematical theorem statement',
    code: '\\begin{theorem}[Central Limit Theorem]\n  Let $X_1, X_2, \\dots, X_n$ be an i.i.d. random sample with mean $\\mu$ and variance $\\sigma^2$.\n  Then the sample average tends toward a normal distribution.\n\\end{theorem}\n',
  },
  {
    id: 'proof',
    name: 'Proof Environment',
    prefix: '\\begin{proof}',
    description: 'Mathematical proof with Q.E.D.',
    code: '\\begin{proof}\n  Suppose for the sake of contradiction that...\n\\end{proof}\n',
  },
  {
    id: 'tikz',
    name: 'TikZ Diagram Canvas',
    prefix: '\\begin{tikzpicture}',
    description: 'Vector graphics picture environment',
    code: '\\begin{tikzpicture}[scale=1.5, >=stealth]\n  \\draw[->] (-0.5,0) -- (3,0) node[right] {$x$};\n  \\draw[->] (0,-0.5) -- (0,2.5) node[above] {$y$};\n  \\draw[thick, blue] (0,0) -- (2,2) node[above right] {$y=x$};\n\\end{tikzpicture}\n',
  },
];
