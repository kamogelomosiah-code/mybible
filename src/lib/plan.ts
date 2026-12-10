// Reading plans: what a plan is, how to build one from books, and how to describe a day's reading.
import { BOOKS, CHAPTER_COUNT, refName } from '../data/books.ts';

/** One passage: a whole chapter, or verses `from`–`to` of it. */
export interface Reading {
  book: string;
  chapter: number;
  from?: number;
  to?: number;
}

export interface Plan {
  id: string;
  title: string;
  description: string;
  /** days[i] is what to read on day i+1. */
  days: Reading[][];
  /** Guided starter plans: what the plan is about, how it helps, a title for each day, and a picture of the story. */
  about?: string;
  helps?: string[];
  dayTitles?: string[];
  /** A picture in public/illustrations/<name>.svg. */
  illustration?: string;
  /** Which shelf a starter plan sits on. */
  topic?: PlanTopic;
  /** How a creative plan reads Scripture: "Word journey", "Promise and fulfilment"… */
  format?: string;
  /** Who made it (community plans), and their public profile id. */
  name?: string;
  author?: string;
  mine?: boolean;
  createdAt?: number;
  /** Plans readers share wait for review; only the author and admins see this. */
  status?: PlanStatus;
  reason?: string;
}

export type PlanTopic = 'creative' | 'story' | 'life' | 'book' | 'big';
export type PlanStatus = 'pending' | 'approved' | 'rejected';
export const PLAN_TOPICS: { id: PlanTopic; label: string }[] = [
  { id: 'creative', label: 'New ways to read' },
  { id: 'story', label: 'Stories' },
  { id: 'life', label: 'For everyday life' },
  { id: 'book', label: 'Whole books' },
  { id: 'big', label: 'The big picture' },
];

/** A plan in a list, without its days. */
export interface PlanSummary {
  id: string;
  title: string;
  description: string;
  dayCount: number;
  illustration?: string;
  topic?: PlanTopic;
  format?: string;
  name?: string;
  author?: string;
  mine?: boolean;
  createdAt?: number;
  status?: PlanStatus;
  reason?: string;
}

export const summarize = (p: Plan): PlanSummary => ({
  id: p.id,
  title: p.title,
  description: p.description,
  dayCount: p.days.length,
  illustration: p.illustration,
  topic: p.topic,
  format: p.format,
  name: p.name,
  mine: p.mine,
  createdAt: p.createdAt,
});

/** "John 3", "Matthew 5:1–16", "Psalm 23". */
export function readingLabel(r: Reading): string {
  const base = `${refName(r.book)} ${r.chapter}`;
  if (!r.from) return base;
  return r.to && r.to !== r.from ? `${base}:${r.from}–${r.to}` : `${base}:${r.from}`;
}

/** A day's readings as one line, joining whole chapters of the same book: "Genesis 1–3", "John 3; Psalm 23". */
export function dayLabel(day: Reading[]): string {
  const parts: string[] = [];
  for (let i = 0; i < day.length; i++) {
    const r = day[i];
    if (r.from) {
      parts.push(readingLabel(r));
      continue;
    }
    let j = i;
    while (j + 1 < day.length && !day[j + 1].from && day[j + 1].book === r.book && day[j + 1].chapter === day[j].chapter + 1) j++;
    parts.push(j > i ? `${refName(r.book)} ${r.chapter}–${day[j].chapter}` : readingLabel(r));
    i = j;
  }
  return parts.join('; ');
}

/** Every chapter of these books, in Bible order as given. */
export function chaptersOf(books: string[]): Reading[] {
  return books.flatMap((b) => Array.from({ length: CHAPTER_COUNT[b] ?? 0 }, (_, i) => ({ book: b, chapter: i + 1 })));
}

/** Spread readings over `days` days as evenly as possible (earlier days get the extra one). */
export function spread(readings: Reading[], days: number): Reading[][] {
  const n = Math.max(1, Math.min(Math.floor(days), readings.length));
  const out: Reading[][] = [];
  let k = 0;
  for (let d = 0; d < n; d++) {
    const take = Math.floor(readings.length / n) + (d < readings.length % n ? 1 : 0);
    out.push(readings.slice(k, k + take));
    k += take;
  }
  return out;
}

export const BOOK_GROUPS: { id: string; label: string; books: string[] }[] = [
  { id: 'all', label: 'Whole Bible', books: BOOKS.map((b) => b.code) },
  { id: 'ot', label: 'Old Testament', books: BOOKS.filter((b) => b.testament === 'OT').map((b) => b.code) },
  { id: 'nt', label: 'New Testament', books: BOOKS.filter((b) => b.testament === 'NT').map((b) => b.code) },
  { id: 'gospels', label: 'The Gospels', books: ['MAT', 'MRK', 'LUK', 'JHN'] },
  { id: 'letters', label: 'Paul’s letters', books: ['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM'] },
  { id: 'wisdom', label: 'Wisdom books', books: ['JOB', 'PSA', 'PRO', 'ECC', 'SNG'] },
];

/** Plan limits, the same on the server. */
export const PLAN_LIMITS = { title: 80, description: 400, days: 400, readingsPerDay: 30, readings: 1500, dayTitle: 80 };

/** Checks a plan from the server or the builder; returns null if anything is off. */
export function cleanDays(input: unknown): Reading[][] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > PLAN_LIMITS.days) return null;
  const days: Reading[][] = [];
  let total = 0;
  for (const day of input) {
    if (!Array.isArray(day) || day.length < 1 || day.length > PLAN_LIMITS.readingsPerDay) return null;
    total += day.length;
    if (total > PLAN_LIMITS.readings) return null;
    const out: Reading[] = [];
    for (const r of day as Reading[]) {
      if (!r || typeof r !== 'object' || typeof r.book !== 'string' || !Object.hasOwn(CHAPTER_COUNT, r.book) || !Number.isInteger(r.chapter) || r.chapter < 1 || r.chapter > CHAPTER_COUNT[r.book]) return null;
      const reading: Reading = { book: r.book, chapter: r.chapter };
      if (r.from !== undefined) {
        if (!Number.isInteger(r.from) || r.from < 1 || r.from > 200) return null;
        reading.from = r.from;
        if (r.to !== undefined) {
          if (!Number.isInteger(r.to) || r.to < r.from || r.to > 200) return null;
          reading.to = r.to;
        }
      }
      out.push(reading);
    }
    days.push(out);
  }
  return days;
}

/** Pictures a plan may use (public/illustrations/<name>.svg); the same list as the server's. */
export const PLAN_PICTURES = [
  'john', 'joseph', 'ruth', 'jonah', 'david', 'easter', 'psalms', 'sermon', 'mark', 'genesis', 'romans', 'proverbs', 'new-testament', 'whole-bible',
  'peace', 'prayer', 'forgiveness', 'love', 'big-story', 'parables', 'moses', 'elijah', 'esther', 'daniel', 'acts', 'philippians', 'james',
];
