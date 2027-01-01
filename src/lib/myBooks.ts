import { BOOKS, refName } from '../data/books.ts';

export interface SavedAnswer {
  id: string;
  title: string;
  prompt: string;
  answer: string;
  reference: string;
  savedAt: number;
  kind: 'answer' | 'guide';
}

const KEY = 'app.myBooks';
const LIMIT = 100;

function read(): SavedAnswer[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (item): item is SavedAnswer =>
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.prompt === 'string' &&
        typeof item.answer === 'string' &&
        typeof item.reference === 'string' &&
        typeof item.savedAt === 'number' &&
        (item.kind === 'answer' || item.kind === 'guide'),
    );
  } catch {
    return [];
  }
}

function write(items: SavedAnswer[]) {
  localStorage.setItem(KEY, JSON.stringify(items.slice(0, LIMIT)));
  dispatchEvent(new Event('app:my-books-change'));
}

export function listSavedAnswers(): SavedAnswer[] {
  return read();
}

export function isBibleSavedAnswer(answer: SavedAnswer): boolean {
  const reference = answer.reference.trim().toLocaleLowerCase();
  if (reference === 'the bible') return true;
  return BOOKS.some(({ code }) => {
    const name = refName(code).toLocaleLowerCase();
    const suffix = reference.startsWith(`${name} `) ? reference.slice(name.length + 1) : '';
    return /^\d{1,3}(?::\d{1,3}(?:-\d{1,3})?)?$/.test(suffix);
  });
}

export function adoptSavedAnswers(items: SavedAnswer[]): void {
  write(items);
}

export function saveAnswer(answer: Omit<SavedAnswer, 'id' | 'savedAt'>): SavedAnswer {
  const saved = { ...answer, id: crypto.randomUUID(), savedAt: Date.now() };
  write([saved, ...read()]);
  return saved;
}

export function removeSavedAnswer(id: string): void {
  write(read().filter((item) => item.id !== id));
}
