// Chapter guides: a short overview of a chapter (or part of one), its key verses and what they say together.
// The server writes each one with AI the first time anyone asks, saves it, and gives everyone the same one after that.
import { useEffect, useState } from 'react';
import { serverInfo } from '../cloud/api.ts';
import { API_URL } from '../config.ts';
import { call } from './http.ts';

export interface Guide {
  book: string;
  chapter: number;
  from: number;
  to: number;
  /** What is happening and why it matters, in two or three sentences. */
  summary: string;
  /** The two or three verses that matter most, each with a sentence on what it means. */
  keyVerses: { verse: number; why: string }[];
  /** How those verses fit together: what the passage teaches as a whole. */
  together: string;
}

const memory = new Map<string, Promise<Guide>>();

/** The guide for a chapter, or for verses from–to of it. Asked once per page load. */
export function getGuide(book: string, chapter: number, from?: number, to?: number): Promise<Guide> {
  const range = from ? `&from=${from}&to=${to ?? from}` : '';
  const key = `${book}.${chapter}${range}`;
  let p = memory.get(key);
  if (!p) {
    p = call<{ guide: Guide }>('GET', `/api/guide?book=${book}&chapter=${chapter}${range}`).then((r) => r.guide);
    p.catch(() => memory.delete(key)); // a failure can be tried again
    memory.set(key, p);
  }
  return p;
}

/** null while we ask the server, then whether it writes chapter guides. */
export function useGuidesAvailable(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    serverInfo(API_URL).then((i) => live && setOn(Boolean(i?.guides)));
    return () => {
      live = false;
    };
  }, []);
  return on;
}

export type GuideState = { guide?: Guide; error?: string };

export function useGuide(book: string, chapter: number, from?: number, to?: number, enabled = true): GuideState {
  const [state, setState] = useState<GuideState & { key?: string }>({});
  const key = `${book}.${chapter}.${from ?? ''}.${to ?? ''}`;
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    getGuide(book, chapter, from, to).then(
      (guide) => live && setState({ key, guide }),
      (e) => live && setState({ key, error: (e as Error).message }),
    );
    return () => {
      live = false;
    };
  }, [key, enabled]);
  return state.key === key ? state : {};
}
