// Reading plans. Every chapter gets one, built from its own text: how to read it, then lessons of a few verses each.
import { GENRES, GENRE_BY_BOOK, type Genre, type GenreGuide } from '../data/genres.ts';

export interface PlanVerse {
  verse: number;
  text: string;
}

export interface Lesson {
  /** 1-based. */
  number: number;
  from: number;
  to: number;
  verses: PlanVerse[];
  /** The first few words of the passage, used as the lesson's name. */
  opening: string;
}

export interface ChapterPlan {
  book: string;
  chapter: number;
  genre: Genre;
  guide: GenreGuide;
  verseCount: number;
  words: number;
  /** Minutes to read the chapter. */
  readMinutes: number;
  /** Minutes for the whole plan, including time to think and write. */
  totalMinutes: number;
  lessons: Lesson[];
}

/** A lesson aims for about this many verses; a long chapter is capped at MAX_LESSONS. */
export const TARGET_LESSON_VERSES = 8;
export const MAX_LESSONS = 8;
const READING_WORDS_PER_MINUTE = 150;
const MINUTES_PER_LESSON = 3;

const wordsIn = (s: string) => s.split(/\s+/).filter(Boolean).length;

function endsSentence(text: string): boolean {
  return /[.!?]["”’')\]]*\s*$/.test(text.trim());
}

/** "Then God said, “Let there be light,” and…" → the first few words with an ellipsis when cut. */
export function openingWords(text: string, count = 7): string {
  const words = text.replace(/^[\s“"‘'(]+/, '').split(/\s+/).filter(Boolean);
  if (words.length <= count) return words.join(' ');
  return `${words.slice(0, count).join(' ').replace(/[,;:.\s]+$/, '')}…`;
}

/** Splits a chapter into lessons of roughly equal length, starting each new lesson after the end of a sentence where it can. */
export function splitLessons(verses: PlanVerse[]): Lesson[] {
  const n = verses.length;
  if (!n) return [];
  const count = Math.min(MAX_LESSONS, Math.max(1, Math.round(n / TARGET_LESSON_VERSES)));
  const starts = [0]; // index of the first verse of each lesson
  for (let k = 1; k < count; k++) {
    const ideal = Math.round((k * n) / count);
    const lo = starts[starts.length - 1] + 2; // every lesson has at least two verses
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

/** `chapterText` is one chapter from a book file: verse texts in order, "" for a verse the translation leaves out. */
export function buildPlan(book: string, chapter: number, chapterText: string[] | undefined): ChapterPlan | null {
  const genre = GENRE_BY_BOOK[book];
  if (!genre || !chapterText) return null;
  const verses = chapterText.map((text, i) => ({ verse: i + 1, text })).filter((v) => v.text);
  if (!verses.length) return null;
  const words = verses.reduce((sum, v) => sum + wordsIn(v.text), 0);
  const lessons = splitLessons(verses);
  const readMinutes = Math.max(1, Math.ceil(words / READING_WORDS_PER_MINUTE));
  return {
    book,
    chapter,
    genre,
    guide: GENRES[genre],
    verseCount: verses.length,
    words,
    readMinutes,
    totalMinutes: readMinutes + lessons.length * MINUTES_PER_LESSON,
    lessons,
  };
}

export interface LessonPrompts {
  observe: string;
  reflect: string;
  respond: string;
  pray: string;
}

const pick = (pool: string[], seed: number) => pool[((seed % pool.length) + pool.length) % pool.length];

/** The questions for one lesson. They change from lesson to lesson and chapter to chapter, but are always the same for the same lesson. */
export function promptsFor(genre: Genre, chapter: number, lesson: number): LessonPrompts {
  const g = GENRES[genre];
  const seed = chapter + lesson;
  return {
    observe: pick(g.observe, seed),
    reflect: pick(g.reflect, seed + 1),
    respond: pick(g.respond, seed + 2),
    pray: 'Thank God for one thing you noticed in this passage, and ask for help with one thing you read.',
  };
}

export function lessonLabel(lesson: Pick<Lesson, 'from' | 'to'>): string {
  return lesson.from === lesson.to ? `Verse ${lesson.from}` : `Verses ${lesson.from}–${lesson.to}`;
}
