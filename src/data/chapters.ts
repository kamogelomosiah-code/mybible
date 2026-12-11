import { BOOKS } from './books.ts';

/** Chapters in each book (same in every bundled English translation). */
export const CHAPTER_COUNTS: Record<string, number> = {
  GEN: 50, EXO: 40, LEV: 27, NUM: 36, DEU: 34, JOS: 24, JDG: 21, RUT: 4, '1SA': 31, '2SA': 24, '1KI': 22, '2KI': 25, '1CH': 29, '2CH': 36,
  EZR: 10, NEH: 13, EST: 10, JOB: 42, PSA: 150, PRO: 31, ECC: 12, SNG: 8, ISA: 66, JER: 52, LAM: 5, EZK: 48, DAN: 12, HOS: 14, JOL: 3,
  AMO: 9, OBA: 1, JON: 4, MIC: 7, NAM: 3, HAB: 3, ZEP: 3, HAG: 2, ZEC: 14, MAL: 4, MAT: 28, MRK: 16, LUK: 24, JHN: 21, ACT: 28, ROM: 16,
  '1CO': 16, '2CO': 13, GAL: 6, EPH: 6, PHP: 4, COL: 4, '1TH': 5, '2TH': 3, '1TI': 6, '2TI': 4, TIT: 3, PHM: 1, HEB: 13, JAS: 5, '1PE': 5,
  '2PE': 3, '1JN': 5, '2JN': 1, '3JN': 1, JUD: 1, REV: 22,
};

export interface ChapterRef {
  book: string;
  chapter: number;
}

/** Every chapter of the Bible in reading order (Genesis 1 to Revelation 22). */
export const CHAPTERS: ChapterRef[] = BOOKS.flatMap((b) => Array.from({ length: CHAPTER_COUNTS[b.code] }, (_, i) => ({ book: b.code, chapter: i + 1 })));

export const CHAPTER_TOTAL = CHAPTERS.length;

/** Position of a chapter in reading order, or -1 when it does not exist. */
export function chapterIndex(book: string, chapter: number): number {
  const count = CHAPTER_COUNTS[book];
  if (!count || !Number.isInteger(chapter) || chapter < 1 || chapter > count) return -1;
  let before = 0;
  for (const b of BOOKS) {
    if (b.code === book) break;
    before += CHAPTER_COUNTS[b.code];
  }
  return before + chapter - 1;
}

/** The chapter after this one (carrying on into the next book), or null after Revelation 22. */
export function nextChapter(book: string, chapter: number): ChapterRef | null {
  const i = chapterIndex(book, chapter);
  return i < 0 ? null : (CHAPTERS[i + 1] ?? null);
}
