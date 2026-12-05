import { BibEntry } from '../types';

export function parseBibtex(content: string): BibEntry[] {
  const entries: BibEntry[] = [];
  const regex = /@(\w+)\s*\{\s*([^,]+),([\s\S]*?)\n\}/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    const type = match[1].toLowerCase() as any;
    const citeKey = match[2].trim();
    const body = match[3];
    
    const entry: BibEntry = {
      id: `bib_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      citeKey,
      type,
      title: '',
      author: '',
      year: '',
      raw: match[0],
    };

    // Simple field extraction
    const titleMatch = body.match(/title\s*=\s*[\{"](.*?)[\}"]/i);
    const authorMatch = body.match(/author\s*=\s*[\{"](.*?)[\}"]/i);
    const yearMatch = body.match(/year\s*=\s*[\{"](.*?)[\}"]/i);

    if (titleMatch) entry.title = titleMatch[1];
    if (authorMatch) entry.author = authorMatch[1];
    if (yearMatch) entry.year = yearMatch[1];

    entries.push(entry);
  }

  return entries;
}

export function stringifyBibtex(entries: BibEntry[]): string {
  return entries.map(entry => {
    if (entry.raw && entry.raw.trim().startsWith('@')) {
      // If we have raw and it looks valid, use it for existing ones to preserve other fields
      // However, for the purpose of a "manager", we might want to regenerate it if edited.
      // For now, let's just use the fields if raw is not present or if we want to force re-gen.
    }

    return `@${entry.type}{${entry.citeKey},
  author = {${entry.author}},
  title = {${entry.title}},
  year = {${entry.year}}
}`;
  }).join('\n\n');
}
