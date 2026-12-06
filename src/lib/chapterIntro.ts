// The short overview shown before a chapter. On by default; readers can turn it off in Settings.
// Once someone starts a chapter, going back to it in the same visit opens the text straight away.
import { useSyncExternalStore } from 'react';

const KEY = 'app.chapterIntro';
const STARTED = 'app.started';
const listeners = new Set<() => void>();

const read = () => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
};

export function setChapterIntro(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* fine: it lasts for this visit */
  }
  listeners.forEach((l) => l());
}

export const useChapterIntro = (): boolean =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    read,
    () => true,
  );

function startedSet(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(STARTED) || '[]') as string[];
  } catch {
    return [];
  }
}

export const hasStarted = (book: string, chapter: number): boolean => startedSet().includes(`${book}.${chapter}`);

/** Remember that the reader has seen this chapter's overview (or a plan day's guide) in this visit. */
export function markStarted(...chapters: { book: string; chapter: number }[]): void {
  const all = new Set(startedSet());
  for (const c of chapters) all.add(`${c.book}.${c.chapter}`);
  try {
    sessionStorage.setItem(STARTED, JSON.stringify([...all].slice(-300)));
  } catch {
    /* fine */
  }
}

/** Search engines and link previews read the chapter itself, not the overview. */
export const isBot = (): boolean => typeof navigator !== 'undefined' && /bot|crawl|spider|slurp|lighthouse|preview|facebookexternalhit/i.test(navigator.userAgent);
