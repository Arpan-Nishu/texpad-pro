"""Built-in project templates for TeXPad."""

ARTICLE = r"""\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{amsmath,amssymb,amsthm}
\usepackage{graphicx}
\usepackage{booktabs}
\usepackage[margin=2.5cm]{geometry}
\usepackage{hyperref}

\title{Untitled Document}
\author{Your Name}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
Write a short summary of your work here.
\end{abstract}

\section{Introduction}
\label{sec:intro}
Start writing here. Refer to Section~\ref{sec:method}.

\section{Method}
\label{sec:method}
An equation:
\begin{equation}
  E = mc^2
  \label{eq:einstein}
\end{equation}

\end{document}
"""

PAPER_MAIN = r"""\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{amsmath,amssymb}
\usepackage{graphicx}
\usepackage{booktabs}
\usepackage[margin=2.5cm]{geometry}
\usepackage[numbers,sort&compress]{natbib}
\usepackage{hyperref}

\title{Title of the Manuscript}
\author{First Author\thanks{Department, Institution. Email: author@example.com} \and Second Author}
\date{}

\begin{document}
\maketitle

\begin{abstract}
\textbf{Background:} \ldots\\
\textbf{Methods:} \ldots\\
\textbf{Results:} \ldots\\
\textbf{Conclusions:} \ldots
\end{abstract}

\noindent\textbf{Keywords:} keyword one; keyword two; keyword three

\section{Introduction}
Prior work has examined this question~\cite{smith2020example}.

\section{Methods}

\section{Results}
\begin{table}[htbp]
  \centering
  \caption{Baseline characteristics.}
  \label{tab:baseline}
  \begin{tabular}{lcc}
    \toprule
    Variable & Group A & Group B \\
    \midrule
    Age (years) & 45.2 & 47.8 \\
    \bottomrule
  \end{tabular}
\end{table}

\section{Discussion}

\section{Conclusion}

\bibliographystyle{unsrtnat}
\bibliography{references}

\end{document}
"""

BIB = r"""@article{smith2020example,
  author  = {Smith, John and Doe, Jane},
  title   = {An Example Article Title},
  journal = {Journal of Examples},
  year    = {2020},
  volume  = {12},
  number  = {3},
  pages   = {100--110},
  doi     = {10.0000/example}
}
"""

THESIS_MAIN = r"""\documentclass[12pt,a4paper,oneside]{report}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{amsmath,amssymb}
\usepackage{graphicx}
\usepackage{booktabs}
\usepackage{setspace}
\usepackage[left=3cm,right=2.5cm,top=2.5cm,bottom=2.5cm]{geometry}
\usepackage[numbers,sort&compress]{natbib}
\usepackage{hyperref}

\graphicspath{{figures/}}
\onehalfspacing

\begin{document}

\begin{titlepage}
  \centering
  {\LARGE\bfseries Title of the Thesis\par}
  \vspace{2cm}
  {\large A thesis submitted for the degree of\\ Doctor of Philosophy\par}
  \vspace{2cm}
  {\large Your Name\par}
  \vfill
  {\large Department \\ University \\ \the\year\par}
\end{titlepage}

\pagenumbering{roman}
\chapter*{Abstract}
\addcontentsline{toc}{chapter}{Abstract}
Abstract text.

\tableofcontents
\listoffigures
\listoftables

\clearpage
\pagenumbering{arabic}

\include{chapters/introduction}
\include{chapters/literature}
\include{chapters/methods}

\bibliographystyle{unsrtnat}
\bibliography{references}

\appendix
\include{chapters/appendix}

\end{document}
"""

CH = r"""\chapter{%s}
\label{ch:%s}

Write the %s here~\cite{smith2020example}.
"""

BEAMER = r"""\documentclass{beamer}
\usetheme{Madrid}
\usepackage{graphicx}
\usepackage{booktabs}

\title{Presentation Title}
\subtitle{Subtitle}
\author{Your Name}
\institute{Your Institution}
\date{\today}

\begin{document}

\frame{\titlepage}

\begin{frame}{Outline}
  \tableofcontents
\end{frame}

\section{Introduction}
\begin{frame}{Background}
  \begin{itemize}
    \item First point
    \item<2-> Second point (appears on click)
  \end{itemize}
\end{frame}

\section{Results}
\begin{frame}{Two columns}
  \begin{columns}
    \column{0.5\textwidth}
      Left column text.
    \column{0.5\textwidth}
      \begin{block}{Key finding}
        Important result here.
      \end{block}
  \end{columns}
\end{frame}

\end{document}
"""

LETTER = r"""\documentclass[11pt]{letter}
\usepackage[margin=2.5cm]{geometry}
\signature{Your Name}
\address{Your Address \\ City \\ Country}

\begin{document}
\begin{letter}{Recipient Name \\ Address \\ City}
\opening{Dear Sir or Madam,}

Body of the letter.

\closing{Yours faithfully,}
\end{letter}
\end{document}
"""

POSTER = r"""\documentclass[a0paper,portrait]{tikzposter}
\usepackage{graphicx}
\title{Poster Title}
\author{Your Name}
\institute{Your Institution}
\usetheme{Simple}

\begin{document}
\maketitle
\begin{columns}
  \column{0.5}
  \block{Introduction}{Background text.}
  \block{Methods}{Methods text.}
  \column{0.5}
  \block{Results}{Results text.}
  \block{Conclusions}{Conclusion text.}
\end{columns}
\end{document}
"""


def get(name):
    """Return dict of relative path -> content for a template name."""
    if name == "paper":
        return {"main.tex": PAPER_MAIN, "references.bib": BIB, "figures/.keep": ""}
    if name == "thesis":
        return {
            "main.tex": THESIS_MAIN,
            "references.bib": BIB,
            "chapters/introduction.tex": CH % ("Introduction", "intro", "introduction"),
            "chapters/literature.tex": CH % ("Review of Literature", "lit", "review of literature"),
            "chapters/methods.tex": CH % ("Materials and Methods", "methods", "methods"),
            "chapters/appendix.tex": "\\chapter{Appendix}\n\\label{ch:appendix}\n\nAppendix material.\n",
            "figures/.keep": "",
        }
    if name == "beamer":
        return {"main.tex": BEAMER}
    if name == "letter":
        return {"main.tex": LETTER}
    if name == "poster":
        return {"main.tex": POSTER}
    if name == "blank":
        return {"main.tex": "\\documentclass{article}\n\\begin{document}\n\n\\end{document}\n"}
    return {"main.tex": ARTICLE}


LIST = [
    {"id": "article", "name": "Article"},
    {"id": "paper", "name": "Journal paper + bibliography"},
    {"id": "thesis", "name": "Thesis (multi-chapter)"},
    {"id": "beamer", "name": "Beamer presentation"},
    {"id": "poster", "name": "Poster (tikzposter)"},
    {"id": "letter", "name": "Letter"},
    {"id": "blank", "name": "Blank"},
]
