import { BOOKS } from '../data/books.ts';

export interface ScriptureReference {
  book: string;
  chapter: number;
  from?: number;
  to?: number;
  label: string;
}

const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bookPattern = [...BOOKS.map((book) => book.name), 'Psalm']
  .map(escaped)
  .sort((a, b) => b.length - a.length)
  .join('|');
const referencePattern = new RegExp(
  `\\b(${bookPattern})\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[-–—]\\s*(\\d{1,3}))?`,
  'gi',
);

/** Find explicit, navigable Bible references in an AI answer. */
export function extractScriptureReferences(text: string): ScriptureReference[] {
  const found: ScriptureReference[] = [];
  const seen = new Set<string>();
  for (const match of text.matchAll(referencePattern)) {
    const name = match[1].toLowerCase();
    const book = name === 'psalm' ? BOOKS.find((item) => item.code === 'PSA') : BOOKS.find((item) => item.name.toLowerCase() === name);
    if (!book) continue;
    const chapter = Number(match[2]);
    const from = Number(match[3]);
    const to = match[4] ? Number(match[4]) : from;
    const key = `${book.code}.${chapter}.${from}.${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({
      book: book.code,
      chapter,
      from,
      to,
      label: `${book.name} ${chapter}:${from}${to !== from ? `–${to}` : ''}`,
    });
  }
  return found;
}
