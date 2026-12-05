export interface MathShortcut {
  name: string;
  command: string;
  code: string;
  category: 'basic' | 'env' | 'matrix' | 'greek' | 'advanced' | 'complex';
  description?: string;
}

export const MATH_SHORTCUTS: MathShortcut[] = [
  // Complex Equations
  {
    name: "Maxwell's Equations",
    description: "Differential form of classical electromagnetism (Gauss, Faraday, Ampère)",
    command: '\\begin{aligned} \\nabla \\cdot \\mathbf{E} &= \\frac{\\rho}{\\varepsilon_0} & \\nabla \\cdot \\mathbf{B} &= 0 \\\\ \\nabla \\times \\mathbf{E} &= -\\frac{\\partial \\mathbf{B}}{\\partial t} & \\nabla \\times \\mathbf{B} &= \\mu_0 \\mathbf{J} + \\mu_0 \\varepsilon_0 \\frac{\\partial \\mathbf{E}}{\\partial t} \\end{aligned}',
    code: '\\begin{align}\n  \\nabla \\cdot \\mathbf{E} &= \\frac{\\rho}{\\varepsilon_0} && \\text{(Gauss\'s Law)} \\\\\n  \\nabla \\cdot \\mathbf{B} &= 0 && \\text{(Gauss\'s Law for Magnetism)} \\\\\n  \\nabla \\times \\mathbf{E} &= -\\frac{\\partial \\mathbf{B}}{\\partial t} && \\text{(Faraday\'s Law of Induction)} \\\\\n  \\nabla \\times \\mathbf{B} &= \\mu_0 \\mathbf{J} + \\mu_0 \\varepsilon_0 \\frac{\\partial \\mathbf{E}}{\\partial t} && \\text{(Amp\\`ere--Maxwell Law)}\n\\end{align}',
    category: 'complex',
  },
  {
    name: 'Schrödinger Equation (Time-Dependent)',
    description: 'Fundamental equation of non-relativistic quantum wave mechanics',
    command: 'i\\hbar \\frac{\\partial}{\\partial t} \\Psi(\\mathbf{r}, t) = \\left[ -\\frac{\\hbar^2}{2m} \\nabla^2 + V(\\mathbf{r}, t) \\right] \\Psi(\\mathbf{r}, t)',
    code: 'i\\hbar \\frac{\\partial}{\\partial t} \\Psi(\\mathbf{r}, t) = \\hat{H}\\Psi(\\mathbf{r}, t) = \\left[ -\\frac{\\hbar^2}{2m} \\nabla^2 + V(\\mathbf{r}, t) \\right] \\Psi(\\mathbf{r}, t)',
    category: 'complex',
  },
  {
    name: 'Schrödinger Equation (Time-Independent)',
    description: 'Stationary state energy eigenvalue equation in quantum mechanics',
    command: '-\\frac{\\hbar^2}{2m} \\nabla^2 \\psi(\\mathbf{r}) + V(\\mathbf{r}) \\psi(\\mathbf{r}) = E \\psi(\\mathbf{r})',
    code: '-\\frac{\\hbar^2}{2m} \\nabla^2 \\psi(\\mathbf{r}) + V(\\mathbf{r}) \\psi(\\mathbf{r}) = E \\psi(\\mathbf{r})',
    category: 'complex',
  },
  {
    name: 'Einstein Field Equations',
    description: 'Curvature of spacetime related to energy-momentum in general relativity',
    command: 'G_{\\mu\\nu} + \\Lambda g_{\\mu\\nu} \\equiv R_{\\mu\\nu} - \\frac{1}{2} R g_{\\mu\\nu} + \\Lambda g_{\\mu\\nu} = \\frac{8\\pi G}{c^4} T_{\\mu\\nu}',
    code: 'R_{\\mu\\nu} - \\frac{1}{2} R g_{\\mu\\nu} + \\Lambda g_{\\mu\\nu} = \\frac{8\\pi G}{c^4} T_{\\mu\\nu}',
    category: 'complex',
  },
  {
    name: 'Navier-Stokes Equations',
    description: 'Conservation of momentum for viscous incompressible Newtonian fluids',
    command: '\\rho \\left( \\frac{\\partial \\mathbf{u}}{\\partial t} + (\\mathbf{u} \\cdot \\nabla)\\mathbf{u} \\right) = -\\nabla p + \\mu \\nabla^2 \\mathbf{u} + \\mathbf{f}',
    code: '\\rho \\left( \\frac{\\partial \\mathbf{u}}{\\partial t} + (\\mathbf{u} \\cdot \\nabla)\\mathbf{u} \\right) = -\\nabla p + \\mu \\nabla^2 \\mathbf{u} + \\mathbf{f}',
    category: 'complex',
  },
  {
    name: 'Dirac Equation',
    description: 'Relativistic wave equation for spin-1/2 fermions (electrons, positrons)',
    command: '(i\\hbar \\gamma^\\mu \\partial_\\mu - mc)\\psi = 0',
    code: '\\left( i \\hbar \\gamma^\\mu \\partial_\\mu - mc \\right) \\psi = 0',
    category: 'complex',
  },
  {
    name: 'Euler-Lagrange Equation',
    description: 'Variational calculus principle of least action in analytical mechanics',
    command: '\\frac{d}{dt}\\left(\\frac{\\partial L}{\\partial \\dot{q}_i}\\right) - \\frac{\\partial L}{\\partial q_i} = 0',
    code: '\\frac{d}{dt} \\left( \\frac{\\partial L}{\\partial \\dot{q}_i} \\right) - \\frac{\\partial L}{\\partial q_i} = 0',
    category: 'complex',
  },
  {
    name: 'Fourier Transform Pair',
    description: 'Continuous forward and inverse frequency Fourier transforms',
    command: '\\begin{aligned} \\hat{f}(\\xi) &= \\int_{-\\infty}^{\\infty} f(x) e^{-2\\pi i x \\xi} \\, dx \\\\ f(x) &= \\int_{-\\infty}^{\\infty} \\hat{f}(\\xi) e^{2\\pi i x \\xi} \\, d\\xi \\end{aligned}',
    code: '\\begin{align}\n  \\hat{f}(\\xi) &= \\int_{-\\infty}^{\\infty} f(x) e^{-2\\pi i x \\xi} \\, dx \\\\\n  f(x) &= \\int_{-\\infty}^{\\infty} \\hat{f}(\\xi) e^{2\\pi i x \\xi} \\, d\\xi\n\\end{align}',
    category: 'complex',
  },
  {
    name: 'Black-Scholes Equation',
    description: 'Governing partial differential equation for financial options pricing',
    command: '\\frac{\\partial V}{\\partial t} + \\frac{1}{2} \\sigma^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + r S \\frac{\\partial V}{\\partial S} - r V = 0',
    code: '\\frac{\\partial V}{\\partial t} + \\frac{1}{2} \\sigma^2 S^2 \\frac{\\partial^2 V}{\\partial S^2} + r S \\frac{\\partial V}{\\partial S} - r V = 0',
    category: 'complex',
  },
  {
    name: "Cauchy's Integral Formula",
    description: 'Central theorem for analytic contour integration and derivatives',
    command: 'f^{(n)}(z_0) = \\frac{n!}{2\\pi i} \\oint_{\\gamma} \\frac{f(z)}{(z - z_0)^{n+1}} \\, dz',
    code: 'f^{(n)}(z_0) = \\frac{n!}{2\\pi i} \\oint_{\\gamma} \\frac{f(z)}{(z - z_0)^{n+1}} \\, dz',
    category: 'complex',
  },
  {
    name: 'Gaussian Distribution (Normal)',
    description: 'Continuous probability density function parameterized by mean and variance',
    command: 'f(x; \\mu, \\sigma^2) = \\frac{1}{\\sigma \\sqrt{2\\pi}} \\exp\\left( -\\frac{(x-\\mu)^2}{2\\sigma^2} \\right)',
    code: 'f(x; \\mu, \\sigma^2) = \\frac{1}{\\sigma \\sqrt{2\\pi}} \\exp\\left( -\\frac{(x - \\mu)^2}{2\\sigma^2} \\right)',
    category: 'complex',
  },
  {
    name: 'Lorentz Transformation',
    description: 'Relativistic transformation of coordinates between inertial reference frames',
    command: '\\begin{aligned} t\' &= \\gamma \\left( t - \\frac{v x}{c^2} \\right), & x\' &= \\gamma (x - v t) \\\\ \\gamma &= \\frac{1}{\\sqrt{1 - v^2/c^2}} \\end{aligned}',
    code: '\\begin{align}\n  t\' &= \\gamma \\left( t - \\frac{v x}{c^2} \\right) \\\\\n  x\' &= \\gamma (x - v t) \\\\\n  y\' &= y, \\quad z\' = z \\\\\n  \\text{where } \\gamma &= \\frac{1}{\\sqrt{1 - \\frac{v^2}{c^2}}}\n\\end{align}',
    category: 'complex',
  },
  {
    name: 'Heat / Diffusion Equation',
    description: 'Second-order parabolic partial differential equation for heat distribution',
    command: '\\frac{\\partial u}{\\partial t} = \\alpha \\nabla^2 u = \\alpha \\left( \\frac{\\partial^2 u}{\\partial x^2} + \\frac{\\partial^2 u}{\\partial y^2} + \\frac{\\partial^2 u}{\\partial z^2} \\right)',
    code: '\\frac{\\partial u}{\\partial t} = \\alpha \\nabla^2 u = \\alpha \\left( \\frac{\\partial^2 u}{\\partial x^2} + \\frac{\\partial^2 u}{\\partial y^2} + \\frac{\\partial^2 u}{\\partial z^2} \\right)',
    category: 'complex',
  },
  {
    name: 'Wave Equation',
    description: 'Second-order hyperbolic partial differential equation for wave propagation',
    command: '\\frac{\\partial^2 u}{\\partial t^2} = c^2 \\nabla^2 u = c^2 \\Delta u',
    code: '\\frac{\\partial^2 u}{\\partial t^2} = c^2 \\nabla^2 u = c^2 \\left( \\frac{\\partial^2 u}{\\partial x^2} + \\frac{\\partial^2 u}{\\partial y^2} + \\frac{\\partial^2 u}{\\partial z^2} \\right)',
    category: 'complex',
  },

  // Basic
  { name: 'Fraction', command: '\\frac{a}{b}', code: '\\frac{}{}', category: 'basic' },
  { name: 'Square Root', command: '\\sqrt{x}', code: '\\sqrt{}', category: 'basic' },
  { name: 'N-th Root', command: '\\sqrt[n]{x}', code: '\\sqrt[]{}', category: 'basic' },
  { name: 'Exponent', command: 'x^n', code: '^{}', category: 'basic' },
  { name: 'Subscript', command: 'x_n', code: '_{}', category: 'basic' },
  
  // Environments
  { name: 'Align', command: 'align', code: '\\begin{align}\n  \n\\end{align}', category: 'env' },
  { name: 'Gather', command: 'gather', code: '\\begin{gather}\n  \n\\end{gather}', category: 'env' },
  { name: 'Cases', command: 'cases', code: 'f(x) = \\begin{cases}\n  1 & \\text{if } x > 0 \\\\\n  0 & \\text{otherwise}\n\\end{cases}', category: 'env' },
  { name: 'Substack', command: 'substack', code: '\\substack{  \\\\  }', category: 'env' },

  // Matrices
  { name: 'Parentheses (pmatrix)', command: 'pmatrix', code: '\\begin{pmatrix}\n  a & b \\\\\n  c & d\n\\end{pmatrix}', category: 'matrix' },
  { name: 'Brackets (bmatrix)', command: 'bmatrix', code: '\\begin{bmatrix}\n  a & b \\\\\n  c & d\n\\end{bmatrix}', category: 'matrix' },
  { name: 'Braces (Bmatrix)', command: 'Bmatrix', code: '\\begin{Bmatrix}\n  a & b \\\\\n  c & d\n\\end{Bmatrix}', category: 'matrix' },
  { name: 'Vertical lines (vmatrix)', command: 'vmatrix', code: '\\begin{vmatrix}\n  a & b \\\\\n  c & d\n\\end{vmatrix}', category: 'matrix' },
  { name: 'Double vertical (Vmatrix)', command: 'Vmatrix', code: '\\begin{Vmatrix}\n  a & b \\\\\n  c & d\n\\end{Vmatrix}', category: 'matrix' },

  // Calculus & Advanced
  { name: 'Summation', command: '\\sum', code: '\\sum_{i=1}^{n} ', category: 'advanced' },
  { name: 'Integral', command: '\\int', code: '\\int_{a}^{b} f(x) \\, dx', category: 'advanced' },
  { name: 'Product', command: '\\prod', code: '\\prod_{i=1}^{n} ', category: 'advanced' },
  { name: 'Limit', command: '\\lim', code: '\\lim_{x \\to \\infty} ', category: 'advanced' },
  { name: 'Partial', command: '\\partial', code: '\\frac{\\partial f}{\\partial x}', category: 'advanced' },
  { name: 'Overbrace', command: 'overbrace', code: '\\overbrace{a+b}^{n}', category: 'advanced' },
  { name: 'Underbrace', command: 'underbrace', code: '\\underbrace{a+b}_{n}', category: 'advanced' },
];
