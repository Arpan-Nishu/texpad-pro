import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import { ParsedDocument } from './latexParser';

export async function exportToDocx(
  parsed: ParsedDocument,
  rawLatex: string,
  projectName: string = 'document'
): Promise<void> {
  const children: Paragraph[] = [];

  // Title
  if (parsed.title) {
    children.push(
      new Paragraph({
        text: parsed.title,
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      })
    );
  }

  // Author
  if (parsed.author) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: parsed.author,
            italics: true,
            size: 22,
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
      })
    );
  }

  // Date
  if (parsed.date) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: parsed.date,
            size: 20,
            color: '666666',
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 300 },
      })
    );
  }

  // Abstract
  if (parsed.abstract) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'ABSTRACT',
            bold: true,
            size: 20,
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: parsed.abstract,
            italics: true,
            size: 21,
          }),
        ],
        spacing: { after: 300 },
        indent: { left: 720, right: 720 },
      })
    );
  }

  // Extract body lines
  let bodyContent = rawLatex;
  const beginDocIdx = rawLatex.indexOf('\\begin{document}');
  const endDocIdx = rawLatex.lastIndexOf('\\end{document}');
  if (beginDocIdx !== -1) {
    const start = beginDocIdx + '\\begin{document}'.length;
    bodyContent = endDocIdx !== -1 ? rawLatex.slice(start, endDocIdx) : rawLatex.slice(start);
  }

  const lines = bodyContent.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('%') || rawLine.startsWith('\\maketitle') || rawLine.startsWith('\\begin{abstract}') || rawLine.startsWith('\\end{abstract}')) {
      continue;
    }

    // Section headings
    const secMatch = rawLine.match(/^\\section\*?\{([^}]+)\}/);
    if (secMatch) {
      children.push(
        new Paragraph({
          text: stripLatexFormatting(secMatch[1]),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 360, after: 140 },
        })
      );
      continue;
    }

    const subSecMatch = rawLine.match(/^\\subsection\*?\{([^}]+)\}/);
    if (subSecMatch) {
      children.push(
        new Paragraph({
          text: stripLatexFormatting(subSecMatch[1]),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 100 },
        })
      );
      continue;
    }

    const subSubSecMatch = rawLine.match(/^\\subsubsection\*?\{([^}]+)\}/);
    if (subSubSecMatch) {
      children.push(
        new Paragraph({
          text: stripLatexFormatting(subSubSecMatch[1]),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 180, after: 80 },
        })
      );
      continue;
    }

    // List item
    const itemMatch = rawLine.match(/^\\item\s*(.*)/);
    if (itemMatch) {
      children.push(
        new Paragraph({
          children: parseInlineFormatting(itemMatch[1]),
          bullet: { level: 0 },
          spacing: { after: 80 },
        })
      );
      continue;
    }

    // Display Equation
    if (rawLine.startsWith('\\[') || rawLine.startsWith('$$') || rawLine.startsWith('\\begin{equation}')) {
      let eqText = rawLine
        .replace(/\\begin\{equation\*?\}|\\end\{equation\*?\}|\$\$|\\\[|\\\]/g, '')
        .trim();
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: eqText || '[Mathematical Equation]',
              font: 'Cambria Math',
              italics: true,
              size: 22,
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { before: 180, after: 180 },
        })
      );
      continue;
    }

    // Skip environment begins/ends that aren't content
    if (rawLine.startsWith('\\begin{') || rawLine.startsWith('\\end{')) {
      continue;
    }

    // Standard body paragraph
    const textRuns = parseInlineFormatting(rawLine);
    if (textRuns.length > 0) {
      children.push(
        new Paragraph({
          children: textRuns,
          spacing: { after: 140, line: 276 }, // 1.15 line spacing
        })
      );
    }
  }

  // Build document
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: children.length > 0 ? children : [new Paragraph({ text: 'No content in document' })],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const cleanName = (projectName || 'latex_export')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${cleanName}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function stripLatexFormatting(text: string): string {
  return text
    .replace(/\\textbf\{([^}]+)\}/g, '$1')
    .replace(/\\textit\{([^}]+)\}/g, '$1')
    .replace(/\\emph\{([^}]+)\}/g, '$1')
    .replace(/\\underline\{([^}]+)\}/g, '$1')
    .replace(/\\cite\{[^}]*\}/g, '')
    .replace(/\\ref\{[^}]*\}/g, '')
    .replace(/[\$\{\}]/g, '')
    .trim();
}

function parseInlineFormatting(line: string): TextRun[] {
  const runs: TextRun[] = [];
  
  // Clean basic commands
  let cleaned = line
    .replace(/\\cite\{([^}]+)\}/g, '[$1]')
    .replace(/\\ref\{([^}]+)\}/g, '$1')
    .replace(/\\label\{[^}]*\}/g, '')
    .replace(/\\\\/g, '\n');

  // Tokenize bold, italic, code, and plain text
  const regex = /(\\textbf\{[^}]+\}|\\textit\{[^}]+\}|\\emph\{[^}]+\}|\\texttt\{[^}]+\}|\$[^$]+\$)/g;
  const parts = cleaned.split(regex);

  for (const part of parts) {
    if (!part) continue;

    if (part.startsWith('\\textbf{') && part.endsWith('}')) {
      runs.push(
        new TextRun({
          text: part.slice(8, -1),
          bold: true,
        })
      );
    } else if ((part.startsWith('\\textit{') || part.startsWith('\\emph{')) && part.endsWith('}')) {
      const content = part.startsWith('\\textit{') ? part.slice(8, -1) : part.slice(6, -1);
      runs.push(
        new TextRun({
          text: content,
          italics: true,
        })
      );
    } else if (part.startsWith('\\texttt{') && part.endsWith('}')) {
      runs.push(
        new TextRun({
          text: part.slice(8, -1),
          font: 'Consolas',
          size: 20,
        })
      );
    } else if (part.startsWith('$') && part.endsWith('$')) {
      runs.push(
        new TextRun({
          text: part.slice(1, -1),
          font: 'Cambria Math',
          italics: true,
        })
      );
    } else {
      runs.push(
        new TextRun({
          text: part.replace(/[\{\}]/g, ''),
        })
      );
    }
  }

  return runs;
}
