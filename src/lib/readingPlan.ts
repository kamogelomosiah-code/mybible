// "How to read it": a plan for any passage, built from its own text. No server or AI needed, so every plan day always has one.
// It names the kind of writing, gives steps to read it well, and splits the passage into short parts with a question for each.
import { GENRES, GENRE_BY_BOOK, type Genre, type GenreGuide } from '../data/genres.ts';

export interface PlanVerse {
  verse: number;
  text: string;
}

export interface Part {
  /** 1-based. */
  number: number;
  from: number;
  to: number;
  verses: PlanVerse[];
  /** The first few words of the part. */
  opening: string;
}

export interface HowToRead {
  genre: Genre;
  guide: GenreGuide;
  verseCount: number;
  /** Minutes to read the passage once, at an easy pace. */
  readMinutes: number;
  /** Minutes including time to think over each part. */
  totalMinutes: number;
  parts: Part[];
}

/** A part aims for about this many verses; a long passage is capped at MAX_PARTS. */
export const TARGET_PART_VERSES = 8;
export const MAX_PARTS = 8;
const WORDS_PER_MINUTE = 150;
const MINUTES_PER_PART = 3;

const wordsIn = (s: string) => s.split(/\s+/).filter(Boolean).length;
const endsSentence = (text: string) => /[.!?。！？]["”’')\]」』]*\s*$/.test(text.trim());

/** The first few words of a verse, with an ellipsis when cut. */
export function openingWords(text: string, count = 7): string {
  const words = text.replace(/^[\s“"‘'(]+/, '').split(/\s+/).filter(Boolean);
  if (words.length <= count) return words.join(' ');
  return `${words.slice(0, count).join(' ').replace(/[,;:.\s]+$/, '')}…`;
}

/** Splits verses into parts of roughly equal length, starting each new part after the end of a sentence where it can. */
export function splitParts(verses: PlanVerse[]): Part[] {
  const n = verses.length;
  if (!n) return [];
  const count = Math.min(MAX_PARTS, Math.max(1, Math.round(n / TARGET_PART_VERSES)));
  const starts = [0];
  for (let k = 1; k < count; k++) {
    const ideal = Math.round((k * n) / count);
    const lo = starts[starts.length - 1] + 2; // every part has at least two verses
    const hi = n - 2;
    if (lo > hi) break;
    let best = -1;
    let bestGap = Infinity;
    for (let i = Math.max(lo, ideal - 2); i <= Math.min(hi, ideal + 2); i++) {
      const gap = Math.abs(i - ideal);
      if (endsSentence(verses[i - 1].text) && gap < bestGap) {
        best = i;
        bestGap = gap;
      }
    }
    starts.push(best >= 0 ? best : Math.min(hi, Math.max(lo, ideal)));
  }
  return starts.map((start, i) => {
    const part = verses.slice(start, starts[i + 1] ?? n);
    return { number: i + 1, from: part[0].verse, to: part[part.length - 1].verse, verses: part, opening: openingWords(part[0].text) };
  });
}

/** The verses of a chapter (verse texts in order, "" for a verse the translation leaves out), limited to from–to when given. */
export function versesOf(chapterText: string[] | undefined, from?: number, to?: number): PlanVerse[] {
  return (chapterText ?? [])
    .map((text, i) => ({ verse: i + 1, text }))
    .filter((v) => v.text && v.verse >= (from ?? 1) && v.verse <= (to ?? Number.POSITIVE_INFINITY));
}

export function buildHowToRead(book: string, verses: PlanVerse[]): HowToRead | null {
  const genre = GENRE_BY_BOOK[book];
  if (!genre || !verses.length) return null;
  const words = verses.reduce((sum, v) => sum + wordsIn(v.text), 0);
  const parts = splitParts(verses);
  const readMinutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));
  return { genre, guide: GENRES[genre], verseCount: verses.length, readMinutes, totalMinutes: readMinutes + (parts.length > 1 ? parts.length * MINUTES_PER_PART : MINUTES_PER_PART), parts };
}

const pick = (pool: string[], seed: number) => pool[((seed % pool.length) + pool.length) % pool.length];

/** One question to ask of a part. The same part always gets the same question; neighbouring parts get different ones. */
export function questionFor(genre: Genre, chapter: number, part: number): string {
  const g = GENRES[genre];
  return pick([...g.observe, ...g.reflect, ...g.respond], chapter * 3 + part * 2);
}

/** The verse to show as a picture: the first complete thought of a good length, so the picture stands on its own. */
export function pickKeyVerse(verses: PlanVerse[]): PlanVerse | null {
  const complete = verses.find((v) => endsSentence(v.text) && wordsIn(v.text) >= 8 && wordsIn(v.text) <= 45);
  return complete ?? verses.find((v) => wordsIn(v.text) >= 6) ?? verses[0] ?? null;
}

export const partLabel = (p: Pick<Part, 'from' | 'to'>) => (p.from === p.to ? `v. ${p.from}` : `vv. ${p.from}–${p.to}`);
