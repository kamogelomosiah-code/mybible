// Everything that depends on the date: greeting and verse of the day.
import type { DailyVerse } from '../data/verseOfDay.ts';

const API_URL = ((import.meta.env?.VITE_API_URL as string | undefined) || '').replace(/\/$/, '');

/** 1 for 1 January ... 365 (366 in a leap year), using the shared UTC calendar date. */
export function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const today = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((today - start) / 86_400_000);
}

/** Morning before 12:00, afternoon before 18:00, evening after. */
export function greeting(date: Date, name: string): string {
  const h = date.getHours();
  const word = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const first = name.trim().split(/\s+/)[0]; // the greeting uses the first name only
  return first ? `${word}, ${first}` : word;
}

/** Same item for everyone on the same UTC day; the 366-item schedule avoids leap-day repeats. */
export function pickForDay<T>(items: T[], date: Date): T {
  return items[(dayOfYear(date) - 1) % items.length];
}

/** The server returns the scheduled verse shared by everyone for the current UTC day. */
export async function getVerseOfDay(signal?: AbortSignal): Promise<DailyVerse> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/verse-of-day`, { signal });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new Error('The daily verse could not be reached');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error?.message || 'The daily verse is unavailable right now');
  }
  const data = await res.json();
  const verse = data?.verse;
  if (
    !verse ||
    typeof verse.book !== 'string' ||
    !Number.isInteger(verse.chapter) ||
    !Number.isInteger(verse.verse) ||
    typeof verse.text !== 'string'
  ) {
    throw new Error('The daily verse response was invalid');
  }
  return verse as DailyVerse;
}
