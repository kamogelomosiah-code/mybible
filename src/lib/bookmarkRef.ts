/** A bookmark: 'JHN.3' or 'JHN.3.16' (book.chapter.verse). */
export const isBookmark = (v: unknown): v is string => typeof v === 'string' && /^[0-9A-Z]{3}\.\d{1,3}(\.\d{1,3})?$/.test(v);

/** The parts of a bookmark. */
export function parseBookmark(v: string): { book: string; chapter: number; verse?: number } | null {
  if (!isBookmark(v)) return null;
  const [book, c, verse] = v.split('.');
  return { book, chapter: Number(c), ...(verse ? { verse: Number(verse) } : {}) };
}
