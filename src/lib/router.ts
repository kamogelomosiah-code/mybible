import { useCallback, useEffect, useState } from 'react';
import { BOOK_BY_CODE } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';

export type Route =
  | { name: 'home' }
  | { name: 'signin' }
  | { name: 'signup' }
  | { name: 'reset'; email: string }
  | { name: 'books'; book?: string }
  | { name: 'read'; book: string; chapter: number; verse?: number }
  | { name: 'settings' }
  | { name: 'community' }
  | { name: 'plan'; book: string; chapter: number; lesson?: number };

const HOME: Route = { name: 'home' };

/** Pages live after the # (e.g. #/read/JHN/3/16), so the site works on any static host with no server rules. */
export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const [a, b, c, d] = parts;
  if (!a) return HOME;
  if (a === 'signin') return { name: 'signin' };
  if (a === 'signup') return { name: 'signup' };
  if (a === 'settings') return { name: 'settings' };
  if (a === 'community') return { name: 'community' };
  if (a === 'plan' && BOOK_BY_CODE[b?.toUpperCase()]) {
    const chapter = Math.max(1, Math.floor(Number(c)) || 1);
    const lesson = Math.floor(Number(d)) || undefined;
    return { name: 'plan', book: b.toUpperCase(), chapter, lesson: lesson && lesson > 0 ? lesson : undefined };
  }
  if (a === 'reset') return { name: 'reset', email: new URLSearchParams(query).get('email') ?? '' };
  if (a === 'books') return { name: 'books', book: BOOK_BY_CODE[b?.toUpperCase()] ? b.toUpperCase() : undefined };
  // Links from the first version looked like #/KJV/JHN/3/16; open them in the reader.
  const read = a === 'read' ? [b, c, d] : TRANSLATION_BY_ID[a] ? [b, c, d] : null;
  if (read && BOOK_BY_CODE[read[0]?.toUpperCase()]) {
    const chapter = Math.max(1, Math.floor(Number(read[1])) || 1);
    const verse = Math.floor(Number(read[2])) || undefined;
    return { name: 'read', book: read[0].toUpperCase(), chapter, verse: verse && verse > 0 ? verse : undefined };
  }
  return HOME;
}

export function readPath(book: string, chapter: number, verse?: number): string {
  return `/read/${book}/${chapter}${verse && verse > 1 ? `/${verse}` : ''}`;
}

export function planPath(book: string, chapter: number, lesson?: number): string {
  return `/plan/${book}/${chapter}${lesson ? `/${lesson}` : ''}`;
}

/** Go to a page. Each page gets its own history entry, so the phone's back button works. */
export function navigate(path: string): void {
  location.hash = path;
}

/** Update the address without adding a history entry or reloading the page. */
export function replacePath(path: string): void {
  history.replaceState(null, '', `#${path}`);
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(location.hash));
  const onHash = useCallback(() => setRoute(parseRoute(location.hash)), []);
  useEffect(() => {
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, [onHash]);
  return route;
}
