// Progress through reading plans, kept on this device: which lessons are done, the notes written, and which days had reading.
import { useSyncExternalStore } from 'react';

export interface PlanProgress {
  startedAt: number;
  /** Lesson numbers (1-based) that are finished. */
  done: number[];
  /** Notes by lesson number. */
  notes: Record<string, string>;
  finishedAt?: number;
}

export type PlanStore = Record<string, PlanProgress>;

export interface ProgressState {
  plans: PlanStore;
  /** Days with at least one finished lesson, as local dates (YYYY-MM-DD), oldest first. */
  days: string[];
}

export const planKey = (book: string, chapter: number): string => `${book}.${chapter}`;

/** A local calendar date as YYYY-MM-DD. */
export function dateKey(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Days in a row with reading, ending today. If today has none yet, a streak that ran up to yesterday still counts. */
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  let day = today;
  if (!set.has(day)) day = shiftDay(today, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = shiftDay(day, -1);
  }
  return n;
}

export function shiftDay(day: string, by: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + by));
}

export const progressOf = (store: PlanStore, book: string, chapter: number): PlanProgress | undefined => store[planKey(book, chapter)];

/** The first lesson not yet done (1-based), or 0 when all are. */
export function nextLessonNumber(progress: PlanProgress | undefined, total: number): number {
  for (let n = 1; n <= total; n++) if (!progress?.done.includes(n)) return n;
  return 0;
}

export function startIn(store: PlanStore, key: string, now: number): PlanStore {
  return store[key] ? store : { ...store, [key]: { startedAt: now, done: [], notes: {} } };
}

export function setLessonDone(store: PlanStore, key: string, lesson: number, total: number, done: boolean, now: number): PlanStore {
  const p = store[key] ?? { startedAt: now, done: [], notes: {} };
  const set = new Set(p.done);
  if (done) set.add(lesson);
  else set.delete(lesson);
  const list = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const next: PlanProgress = { ...p, done: list };
  if (list.length >= total) next.finishedAt = p.finishedAt ?? now;
  else delete next.finishedAt;
  return { ...store, [key]: next };
}

export function setNoteIn(store: PlanStore, key: string, lesson: number, text: string, now: number): PlanStore {
  const p = store[key] ?? { startedAt: now, done: [], notes: {} };
  const notes = { ...p.notes };
  if (text.trim()) notes[lesson] = text;
  else delete notes[lesson];
  return { ...store, [key]: { ...p, notes } };
}

export function removeFrom(store: PlanStore, key: string): PlanStore {
  const { [key]: _gone, ...rest } = store;
  return rest;
}

export function chaptersFinished(store: PlanStore): number {
  return Object.values(store).filter((p) => p.finishedAt).length;
}

const KEY = 'app.plans';

function clean(raw: unknown): ProgressState {
  const out: ProgressState = { plans: {}, days: [] };
  const r = raw as Partial<ProgressState> | null;
  if (r && typeof r === 'object') {
    for (const [key, p] of Object.entries(r.plans ?? {})) {
      if (!/^[0-9A-Z]{3}\.\d+$/.test(key) || !p || typeof p !== 'object') continue;
      out.plans[key] = {
        startedAt: Number(p.startedAt) || 0,
        done: Array.isArray(p.done) ? p.done.filter((n) => Number.isInteger(n) && n >= 1) : [],
        notes: p.notes && typeof p.notes === 'object' ? Object.fromEntries(Object.entries(p.notes).filter(([, v]) => typeof v === 'string')) : {},
        ...(p.finishedAt ? { finishedAt: Number(p.finishedAt) } : {}),
      };
    }
    if (Array.isArray(r.days)) out.days = r.days.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-800);
  }
  return out;
}

function load(): ProgressState {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) || 'null'));
  } catch {
    return { plans: {}, days: [] };
  }
}

let state: ProgressState = typeof localStorage === 'undefined' ? { plans: {}, days: [] } : load();
const listeners = new Set<() => void>();

function commit(next: ProgressState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the plan still works until the page is closed.
  }
  listeners.forEach((l) => l());
}

export const getProgress = (): ProgressState => state;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useProgress = (): ProgressState => useSyncExternalStore(subscribe, getProgress);

export function startPlan(book: string, chapter: number): void {
  const plans = startIn(state.plans, planKey(book, chapter), Date.now());
  if (plans !== state.plans) commit({ ...state, plans });
}

/** Marks a lesson done (or not done). A finished lesson counts today as a day of reading. */
export function finishLesson(book: string, chapter: number, lesson: number, total: number, done = true): void {
  const now = Date.now();
  const plans = setLessonDone(state.plans, planKey(book, chapter), lesson, total, done, now);
  const today = dateKey(new Date(now));
  const days = done && !state.days.includes(today) ? [...state.days, today] : state.days;
  commit({ plans, days });
}

export function saveNote(book: string, chapter: number, lesson: number, text: string): void {
  commit({ ...state, plans: setNoteIn(state.plans, planKey(book, chapter), lesson, text.slice(0, 2000), Date.now()) });
}

export function restartPlan(book: string, chapter: number): void {
  commit({ ...state, plans: removeFrom(state.plans, planKey(book, chapter)) });
}
