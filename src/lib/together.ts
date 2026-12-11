// "Reading together": everyone using the app reads the same chapter on the same day, so there is always something to talk about.
// It is worked out from the date alone, so it needs no server and agrees on every device.
import { CHAPTERS, CHAPTER_TOTAL, type ChapterRef } from '../data/chapters.ts';

/** Day one of the shared reading: Genesis 1 on 1 January 2026. After Revelation 22 it starts again at Genesis 1. */
export const TOGETHER_START = { year: 2026, month: 1, day: 1 };

/** Whole days from the start, in the user's own time zone. Negative before the start. */
export function daysSinceStart(date: Date): number {
  const start = Date.UTC(TOGETHER_START.year, TOGETHER_START.month - 1, TOGETHER_START.day);
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((day - start) / 86_400_000);
}

export function togetherChapter(date: Date): ChapterRef {
  const i = ((daysSinceStart(date) % CHAPTER_TOTAL) + CHAPTER_TOTAL) % CHAPTER_TOTAL;
  return CHAPTERS[i];
}

/** The seven days of the week containing `date`, Monday first. */
export function weekOf(date: Date): Date[] {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}

/** A link and message to send a friend, who opens the same chapter's plan. */
export function inviteMessage(chapterName: string): string {
  return `Join me in reading ${chapterName} today.`;
}
