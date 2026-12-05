import { Project, ProjectFile } from '../types';
import { getStoredUserTemplates, saveStoredUserTemplates } from './storage';

export interface TemplateDefinition {
  id: string;
  name: string;
  category: 'academic' | 'presentation' | 'thesis' | 'resume' | 'homework';
  description: string;
  badge: string;
  iconName: string;
  files: Array<{
    name: string;
    content: string;
    type: ProjectFile['type'];
  }>;
}

export const TEMPLATES: TemplateDefinition[] = [
  {
    id: 'academic-paper',
    name: 'Academic Research Article',
    category: 'academic',
    description: 'Double-column or single-column journal manuscript with abstract, citations, math equations, and tables.',
    badge: 'Popular',
    iconName: 'FileText',
    files: [
      {
        name: 'main.tex',
        type: 'tex',
        content: "\\documentclass[11pt,a4paper]{article}\n\\usepackage[utf8]{inputenc}\n\\usepackage[T1]{fontenc}\n\\usepackage{amsmath,amssymb,amsthm}\n\\usepackage{graphicx}\n\\usepackage{booktabs}\n\\usepackage{cite}\n\\usepackage{microtype}\n\\usepackage[margin=1in]{geometry}\n\\usepackage[colorlinks=true,linkcolor=blue,citecolor=teal,urlcolor=indigo]{hyperref}\n\n\\title{\\textbf{Deep Learning for Scientific Discovery: A Comparative Empirical Study}}\n\\author{\n  \\textbf{Alex Rivera}$^1$ \\and \\textbf{Elena Vance}$^2$ \\and \\textbf{Marcus Chen}$^{1,3}$ \\\\[0.5em]\n  $^1$Department of Computer Science, University of Technology \\\\\n  $^2$Institute for Theoretical Physics \\\\\n  $^3$Laboratory for Artificial Intelligence & Applied Math\n}\n\\date{\\today}\n\n\\begin{document}\n\n\\maketitle\n\n\\begin{abstract}\nWe present a novel hybrid computational framework combining transformer architectures with physical conservation laws. Through rigorous empirical benchmarking against standard numerical methods, we demonstrate an acceleration factor of up to $42\\times$ while preserving numerical stability and bounding asymptotic approximation error. Our findings suggest wide applicability across fluid dynamics, quantum chemistry, and real-time astrophysics simulations.\n\\end{abstract}\n\n\\section{Introduction}\n\\label{sec:intro}\nMathematical modeling of non-linear differential systems remains a cornerstone of computational physics. Classical high-order finite element methods provide theoretical guarantees but incur steep polynomial scaling $\\mathcal{O}(N^3)$ as spatial resolution increases \\cite{smith2021deep}.\n\nIn this paper, we establish:\n\\begin{itemize}\n  \\item A differentiable Hamiltonian preservation loss function that enforces symplectic invariants.\n  \\item Comprehensive evaluations on Navier-Stokes equations and multi-body gravitational mechanics.\n  \\item An open-source, reproducible computational pipeline built for edge accelerators.\n\\end{itemize}\n\n\\section{Methodology & Mathematical Formulation}\n\\label{sec:method}\nConsider an autonomous dynamical system governed by the Hamiltonian $\\mathcal{H}(q, p)$:\n\n\\begin{equation}\n  \\dot{q} = \\frac{\\partial \\mathcal{H}}{\\partial p}, \\quad \\dot{p} = -\\frac{\\partial \\mathcal{H}}{\\partial q}\n  \\label{eq:hamilton}\n\\end{equation}\n\nTo guarantee energy conservation along Phase trajectories, we define our regularization penalty over state manifold $\\mathcal{M}$:\n\n\\begin{equation}\n  \\mathcal{L}_{\\text{physics}} = \\mathbb{E}_{(q,p) \\sim \\mathcal{D}} \\left[ \\left\\| \\nabla \\mathcal{H}(q,p)^T J \\nabla \\mathcal{H}(q,p) \\right\\|_2^2 \\right] + \\lambda \\int_{\\Omega} |\\nabla \\cdot \\mathbf{u}|^2 \\, d\\Omega\n  \\label{eq:loss}\n\\end{equation}\nwhere $J = \\begin{pmatrix} 0 & I \\\\ -I & 0 \\end{pmatrix}$ denotes the canonical symplectic matrix.\n\n\\section{Empirical Results}\n\\label{sec:results}\nTable~\\ref{tab:benchmarks} summarizes performance across three test suites.\n\n\\begin{table}[htbp]\n  \\centering\n  \\caption{Model Performance Comparison on 3D Fluid Benchmarks}\n  \\label{tab:benchmarks}\n  \\begin{tabular}{lcccc}\n    \\toprule\n    \\textbf{Architecture} & \\textbf{RMSE ($\\times 10^{-4}$)} & \\textbf{Inference (ms)} & \\textbf{Memory (MB)} & \\textbf{Stability (\\%)} \\\\\n    \\midrule\n    Classical RK45       & 1.24 & 342.1 & 1,420 & 100.0 \\\\\n    Standard ResNet-50    & 8.76 & 14.2  & 310   & 64.2 \\\\\n    Fourier Neural Op.    & 2.15 & 18.5  & 450   & 91.8 \\\\\n    \\textbf{Proposed (Ours)} & \\textbf{1.31} & \\textbf{8.1}  & \\textbf{285}   & \\textbf{99.7} \\\\\n    \\bottomrule\n  \\end{tabular}\n\\end{table}\n\n\\section{Conclusion}\nOur framework bridges traditional numerical simulation and modern neural representation. Future work will investigate relativistic gravitational waves and boundary layer turbulence.\n\n\\bibliographystyle{plain}\n\\bibliography{references}\n\n\\end{document}",
      },
      {
        name: 'references.bib',
        type: 'bib',
        content: "@article{smith2021deep,\n  author = {Smith, John and Doe, Jane and Turing, Alan},\n  title = {Physics-informed neural networks for high-dimensional scientific computing},\n  journal = {Journal of Computational Physics},\n  volume = {378},\n  pages = {686--707},\n  year = {2021},\n  publisher = {Elsevier},\n  doi = {10.1016/j.jcp.2021.10900}\n}\n\n@article{vaswani2017attention,\n  author = {Vaswani, Ashish and Shazeer, Noam and Parmar, Niki and Uszkoreit, Jakob},\n  title = {Attention is all you need},\n  journal = {Advances in Neural Information Processing Systems},\n  volume = {30},\n  year = {2017}\n}",
      },
    ],
  },
  {
    id: 'thesis-book',
    name: 'Master / PhD Thesis',
    category: 'thesis',
    description: 'Comprehensive multi-chapter report with dedication, table of contents, chapters, and appendices.',
    badge: 'Multi-file',
    iconName: 'BookOpen',
    files: [
      {
        name: 'main.tex',
        type: 'tex',
        content: "\\documentclass[12pt,a4paper,oneside]{report}\n\\usepackage[utf8]{inputenc}\n\\usepackage[T1]{fontenc}\n\\usepackage{amsmath,amssymb,amsthm}\n\\usepackage{graphicx}\n\\usepackage{booktabs}\n\\usepackage[margin=1.2in]{geometry}\n\\usepackage{setspace}\n\\onehalfspacing\n\\usepackage{hyperref}\n\n\\newtheorem{theorem}{Theorem}[chapter]\n\\newtheorem{definition}{Definition}[chapter]\n\n\\title{\\Huge \\textbf{Geometric Deep Learning on Non-Euclidean Manifolds}\\\\[1em]\n       \\large A Dissertation Submitted for the Degree of Doctor of Philosophy}\n\\author{\\textbf{David K. Harrison}}\n\\date{Department of Mathematics & Computing\\\\ Oxford University\\\\ October 2026}\n\n\\begin{document}\n\n\\maketitle\n\n\\begin{abstract}\nThis thesis investigates differential geometry applied to deep representations on Riemannian manifolds, Lie groups, and simplicial complexes. We prove universal approximation bounds for gauge-equivariant message passing networks.\n\\end{abstract}\n\n\\tableofcontents\n\n\\chapter{Foundations of Differential Geometry}\n\\label{ch:foundations}\n\n\\section{Riemannian Manifolds and Metrics}\nLet $\\mathcal{M}$ be a smooth $d$-dimensional manifold equipped with Riemannian metric $g$. For any tangent vectors $u, v \\in T_p\\mathcal{M}$, the inner product is:\n\\begin{equation}\n  \\langle u, v \\rangle_g = g_p(u, v) = \\sum_{i,j=1}^d g_{ij} u^i v^j\n\\end{equation}\n\n\\begin{definition}[Geodesic Distance]\nThe Riemannian distance $d_g(p, q)$ between points $p, q \\in \\mathcal{M}$ is defined by the infimum of arc lengths over all piecewise smooth curves connecting them:\n\\begin{equation}\n  d_g(p, q) = \\inf_{\\gamma} \\int_0^1 \\sqrt{g_{\\gamma(t)}(\\dot{\\gamma}(t), \\dot{\\gamma}(t))} \\, dt\n\\end{equation}\n\\end{definition}\n\n\\chapter{Equivariant Neural Networks}\n\\label{ch:networks}\n\n\\section{Gauge Equivariance on Tangent Bundles}\nConsider a local frame rotation by $R \\in SO(d)$. A layer $\\Phi: \\Gamma(E) \\to \\Gamma(E')$ is gauge-equivariant if:\n\\begin{equation}\n  \\Phi(R \\cdot f) = R' \\cdot \\Phi(f)\n\\end{equation}\n\n\\begin{theorem}[Curvature Preservation]\nUnder parallel transport along closed loop $\\gamma$, the holonomy group $\\mathrm{Hol}_p(g)$ preserves feature norm for all metric-compatible connections.\n\\end{theorem}\n\n\\chapter{Conclusion and Open Problems}\nWe have established the theoretical foundations and benchmarked topological message passing on protein structures and molecular conformers.\n\n\\end{document}",
      },
    ],
  },
  {
    id: 'beamer-presentation',
    name: 'Beamer Slide Presentation',
    category: 'presentation',
    description: 'Modern academic presentation deck with theme styling, blocks, columns, and bulleted transitions.',
    badge: 'Slides',
    iconName: 'Presentation',
    files: [
      {
        name: 'main.tex',
        type: 'tex',
        content: "\\documentclass{beamer}\n\\usetheme{Madrid}\n\\usecolortheme{whale}\n\n\\title[Quantum Computing 2026]{Introduction to Fault-Tolerant Quantum Algorithms}\n\\subtitle{Error Mitigation and Logical Qubit Architecture}\n\\author[Dr. Sarah Lin]{Dr. Sarah Lin\\\\ \\texttt{slin@mit.edu}}\n\\institute[MIT]{Massachusetts Institute of Technology}\n\\date{\\today}\n\n\\begin{document}\n\n\\begin{frame}\n  \\titlepage\n\\end{frame}\n\n\\begin{frame}{Outline}\n  \\tableofcontents\n\\end{frame}\n\n\\section{Quantum State Representation}\n\\begin{frame}{Qubits and Superposition}\n  \\begin{itemize}\n    \\item A single pure qubit is a vector in two-dimensional Hilbert space $\\mathcal{H}_2$:\n    \\begin{equation*}\n      |\\psi\\rangle = \\alpha |0\\rangle + \\beta |1\\rangle, \\quad |\\alpha|^2 + |\\beta|^2 = 1\n    \\end{equation*}\n    \\item Entangled state of two qubits (Bell State):\n    \\begin{equation*}\n      |\\Phi^+\\rangle = \\frac{|00\\rangle + |11\\rangle}{\\sqrt{2}}\n    \\end{equation*}\n  \\end{itemize}\n\n  \\begin{block}{Key Quantum Property}\n    Quantum superposition allows exponential state exploration in $\\mathcal{O}(2^n)$ dimensional Hilbert space.\n  \\end{block}\n\\end{frame}\n\n\\section{Surface Codes & Error Correction}\n\\begin{frame}{Surface Codes}\n  \\begin{columns}\n    \\begin{column}{0.5\\textwidth}\n      \\textbf{Topological Protection:}\n      \\begin{itemize}\n        \\item Physical qubits on a 2D grid\n        \\item Measure stabilizer operators $X$-type and $Z$-type\n        \\item Error threshold: $\\sim 1\\%$\n      \\end{itemize}\n    \\end{column}\n    \\begin{column}{0.5\\textwidth}\n      \\begin{exampleblock}{Syndrome Measurement}\n        \\begin{equation*}\n          S_v = \\prod_{i \\in v} X_i, \\quad S_p = \\prod_{j \\in p} Z_j\n        \\end{equation*}\n        Local parity checks reveal errors without collapsing quantum data.\n      \\end{exampleblock}\n    \\end{column}\n  \\end{columns}\n\\end{frame}\n\n\\begin{frame}{Summary}\n  \\begin{itemize}\n    \\item Scalable fault tolerance requires physical gate fidelity $> 99.9\\%$.\n    \\item High-level quantum languages compile down to Clifford + $T$ gates.\n    \\item Thank you! Questions?\n  \\end{itemize}\n\\end{frame}\n\n\\end{document}",
      },
    ],
  },
  {
    id: 'math-homework',
    name: 'Mathematics Problem Set',
    category: 'homework',
    description: 'Clean homework layout with problems, solutions, proofs, matrices, and step-by-step calculus.',
    badge: 'STEM',
    iconName: 'GraduationCap',
    files: [
      {
        name: 'main.tex',
        type: 'tex',
        content: "\\documentclass[11pt]{article}\n\\usepackage[margin=1in]{geometry}\n\\usepackage{amsmath,amssymb,amsthm}\n\\usepackage{fancyhdr}\n\n\\pagestyle{fancy}\n\\lhead{MATH 401: Advanced Analysis}\n\\chead{Problem Set 4}\n\\rhead{Student ID: 9810109}\n\n\\newtheorem*{problem}{Problem}\n\\newtheorem*{solution}{Solution}\n\n\\begin{document}\n\n\\begin{problem}[1: Cauchy-Schwarz & Inner Product Spaces]\nProve that for all vectors $u, v$ in a real inner product space $V$:\n\\begin{equation*}\n  |\\langle u, v \\rangle| \\leq \\|u\\| \\, \\|v\\|\n\\end{equation*}\nwith equality if and only if $u$ and $v$ are linearly dependent.\n\\end{problem}\n\n\\begin{solution}\nIf $v = 0$, both sides evaluate to zero and the inequality holds trivially.\nAssume $v \\neq 0$. For any real parameter $t \\in \\mathbb{R}$, by positive-definiteness of the inner product:\n\\begin{align*}\n  0 &\\leq \\|u - t v\\|^2 \\\\\n    &= \\langle u - t v, u - t v \\rangle \\\\\n    &= \\|u\\|^2 - 2t \\langle u, v \\rangle + t^2 \\|v\\|^2\n\\end{align*}\nThis is a quadratic polynomial $A t^2 + B t + C \\ge 0$ in $t$ where $A = \\|v\\|^2 > 0$.\nThe discriminant must be non-positive:\n\\begin{align*}\n  \\Delta = B^2 - 4AC &\\leq 0 \\\\\n  (-2\\langle u, v \\rangle)^2 - 4(\\|v\\|^2)(\\|u\\|^2) &\\leq 0 \\\\\n  4 \\langle u, v \\rangle^2 &\\leq 4 \\|u\\|^2 \\|v\\|^2 \\\\\n  |\\langle u, v \\rangle| &\\leq \\|u\\| \\, \\|v\\|\n\\end{align*}\nEquality holds when the minimum of the parabola equals zero, implying $u - tv = 0$, hence linear dependence. \\hfill $\\blacksquare$\n\\end{solution}\n\n\\begin{problem}[2: Matrix Eigenvalues & Diagonalization]\nFind the eigenvalues and eigenvectors of matrix $A = \\begin{pmatrix} 4 & 1 \\\\ 2 & 3 \\end{pmatrix}$.\n\\end{problem}\n\n\\begin{solution}\nThe characteristic polynomial is:\n\\begin{align*}\n  \\det(A - \\lambda I) &= \\det \\begin{pmatrix} 4 - \\lambda & 1 \\\\ 2 & 3 - \\lambda \\end{pmatrix} \\\\\n  &= (4 - \\lambda)(3 - \\lambda) - 2 \\\\\n  &= \\lambda^2 - 7\\lambda + 10 = (\\lambda - 5)(\\lambda - 2) = 0\n\\end{align*}\nThus the eigenvalues are $\\lambda_1 = 5$ and $\\lambda_2 = 2$.\n\\end{solution}\n\n\\end{document}",
      },
    ],
  },
  {
    id: 'academic-cv',
    name: 'Curriculum Vitae / Resume',
    category: 'resume',
    description: 'Clean academic CV with publications, education, honors, grants, and technical skills.',
    badge: 'Career',
    iconName: 'UserCheck',
    files: [
      {
        name: 'main.tex',
        type: 'tex',
        content: "\\documentclass[10pt,a4paper]{article}\n\\usepackage[margin=0.75in]{geometry}\n\\usepackage{enumitem}\n\\usepackage{hyperref}\n\\setlist{nosep}\n\n\\begin{document}\n\n\\begin{center}\n  {\\Huge \\textbf{Dr. Christopher Morgan}} \\\\[0.3em]\n  \\textit{Research Scientist in Quantum Computing & Applied Mathematics} \\\\[0.2em]\n  Email: c.morgan@stanford.edu \\quad | \\quad Web: chrismorgan.ai \\quad | \\quad GitHub: @cmorgan\n\\end{center}\n\n\\vspace{0.5em}\n\\hrule\n\\vspace{0.8em}\n\n\\section*{Education}\n\\textbf{Ph.D. in Computer Science}, Stanford University \\hfill 2021 -- 2025\\\\\n\\textit{Dissertation: Tensor Network Optimizations for Quantum Simulation}\\\\\n\\textbf{B.S. in Applied Mathematics & Physics (Summa Cum Laude)}, MIT \\hfill 2017 -- 2021\n\n\\section*{Research Experience}\n\\textbf{Senior Quantum Research Scientist}, Quantum AI Labs, Palo Alto, CA \\hfill 2025 -- Present\n\\begin{itemize}\n  \\item Developed distributed tensor contraction algorithms reducing memory footprint by 70\\%.\n  \\item Implemented error mitigation routines on 127-qubit superconducting hardware.\n\\end{itemize}\n\n\\vspace{0.4em}\n\\textbf{Graduate Research Fellow}, Stanford Quantum Systems Group \\hfill 2021 -- 2025\n\\begin{itemize}\n  \\item First-author publication in \\textit{Nature Physics} with over 450 citations.\n  \\item Mentored 6 undergraduate students in quantum linear algebra and computational physics.\n\\end{itemize}\n\n\\section*{Selected Publications}\n\\begin{enumerate}[leftmargin=*]\n  \\item \\textbf{Morgan, C.}, Thorne, K., et al. (2024). Sub-exponential contraction of 2D tensor networks. \\textit{Physical Review Letters}, 132(14), 140401.\n  \\item \\textbf{Morgan, C.} and Lin, E. (2023). Quantum error mitigation via shadow tomography. \\textit{IEEE Transactions on Quantum Engineering}, 4, 1--12.\n\\end{enumerate}\n\n\\section*{Technical Skills}\n\\textbf{Languages:} Python, C++, Julia, Rust, LaTeX, MATLAB, SQL\\\\\n\\textbf{Frameworks:} Qiskit, Cirq, PyTorch, JAX, SymPy, MPI, CUDA\\\\\n\\textbf{Domains:} Quantum Algorithms, Tensor Networks, Scientific Computing, Differential Equations\n\n\\end{document}",
      },
    ],
  },
  {
    id: 'tikzposter',
    name: 'Poster (tikzposter)',
    category: 'academic',
    description: 'Vector graphics poster layout using tikzposter.',
    badge: 'Poster',
    iconName: 'Layout',
    files: [
      {
        name: 'main.tex',
        type: 'tex',
        content: "\\documentclass[a0paper,portrait]{tikzposter}\n\\usepackage{graphicx}\n\\title{Poster Title}\n\\author{Your Name}\n\\institute{Your Institution}\n\\usetheme{Simple}\n\n\\begin{document}\n\\maketitle\n\\begin{columns}\n  \\column{0.5}\n  \\block{Introduction}{Background text.}\n  \\block{Methods}{Methods text.}\n  \\column{0.5}\n  \\block{Results}{Results text.}\n  \\block{Conclusions}{Conclusion text.}\n\\end{columns}\n\\end{document}",
      },
    ],
  },
  {
    id: 'letter',
    name: 'Letter',
    category: 'academic',
    description: 'Formal letter template.',
    badge: 'Letter',
    iconName: 'FileText',
    files: [
      {
        name: 'main.tex',
        type: 'tex',
        content: "\\documentclass[11pt]{letter}\n\\usepackage[margin=2.5cm]{geometry}\n\\signature{Your Name}\n\\address{Your Address \\\\ City \\\\ Country}\n\n\\begin{document}\n\\begin{letter}{Recipient Name \\\\ Address \\\\ City}\n\\opening{Dear Sir or Madam,}\n\nBody of the letter.\n\n\\closing{Yours faithfully,}\n\\end{letter}\n\\end{document}",
      },
    ],
  },
];

export function createProjectFromTemplate(template: TemplateDefinition): Project {
  const now = Date.now();
  const files: ProjectFile[] = template.files.map((f, i) => ({
    id: 'file_' + now + '_' + i,
    name: f.name,
    content: f.content,
    type: f.type,
    updatedAt: now,
  }));

  return {
    id: 'proj_' + now,
    name: template.name,
    description: template.description,
    createdAt: now,
    updatedAt: now,
    files,
    activeFileId: files[0]?.id || '',
    tags: [template.category],
    isTrashed: false,
  };
}

export function saveProjectAsTemplate(project: Project, category: TemplateDefinition['category'], description: string): void {
  const userTemplates = getStoredUserTemplates();
  const newTemplate: TemplateDefinition = {
    id: 'tmpl_' + Date.now(),
    name: project.name,
    category,
    description,
    badge: 'User',
    iconName: 'FileText',
    files: project.files.map(f => ({
      name: f.name,
      content: f.content,
      type: f.type,
    })),
  };
  saveStoredUserTemplates([...userTemplates, newTemplate]);
}

