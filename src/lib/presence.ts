// "Reading now": how many people have the same book open. The browser says which book it has open every 30 seconds
// (and when it leaves); the server only counts, in memory, and forgets a reader after a little over a minute.
import { useEffect, useState } from 'react';
import { serverInfo } from '../cloud/api.ts';
import { API_URL } from '../config.ts';
import { readerId } from './readerId.ts';

const BEAT_MS = 30_000;

async function beat(book: string | null, keepalive = false): Promise<number | null> {
  try {
    const res = await fetch(`${API_URL}/api/presence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: readerId(), book }),
      keepalive,
    });
    if (!res.ok) return null;
    const { count } = (await res.json()) as { count?: number };
    return typeof count === 'number' ? count : null;
  } catch {
    return null;
  }
}

// Leaving one chapter for another of a different book should not count as leaving: wait a moment before saying so.
let leaving: ReturnType<typeof setTimeout> | undefined;
const leaveSoon = () => {
  clearTimeout(leaving);
  leaving = setTimeout(() => void beat(null, true), 1500);
};
if (typeof addEventListener !== 'undefined') addEventListener('pagehide', () => void beat(null, true));

/** How many people are reading this book right now (this reader included), or null when unknown. */
export function useReadersNow(book: string): number | null {
  const [count, setCount] = useState<{ book: string; n: number } | null>(null);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let on = false;
    clearTimeout(leaving);
    const tick = async () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      const n = await beat(book);
      if (live && n !== null) setCount({ book, n });
      if (live) timer = setTimeout(tick, BEAT_MS);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void tick();
      else {
        clearTimeout(timer);
        void beat(null, true); // a hidden tab stops counting straight away
      }
    };
    serverInfo(API_URL).then((i) => {
      if (!live || !i?.presence) return;
      on = true;
      void tick();
      document.addEventListener('visibilitychange', onVisibility);
    });
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (on) leaveSoon();
    };
  }, [book]);
  return count?.book === book ? count.n : null;
}
