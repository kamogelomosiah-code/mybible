import { useCallback, useEffect, useState } from 'react';
import { BOOK_BY_CODE } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';

export type Route =
  | { name: 'home'; tab?: 'community' | 'plans' }
  | { name: 'plan'; id: string }
  | { name: 'planDay'; id: string; day: number }
  | { name: 'post'; id: string }
  | { name: 'newPlan' }
  | { name: 'profile'; id: string }
  | { name: 'article'; slug: string }
  | { name: 'groups' }
  | { name: 'newGroup' }
  | { name: 'group'; id: string }
  | { name: 'admin' }
  | { name: 'library'; id?: string; chapter?: number }
  | { name: 'tools' }
  | { name: 'ask'; question?: string }
  | { name: 'myBooks' }
  | { name: 'signin'; returnTo?: string }
  | { name: 'signup'; returnTo?: string }
  | { name: 'reset'; email: string; token: string; returnTo?: string }
  | { name: 'books'; book?: string }
  | { name: 'read'; book: string; chapter: number; verse?: number }
  | { name: 'settings' };

const HOME: Route = { name: 'home' };

function safeReturnPath(value: string | null): string | undefined {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !value.includes('://')
    ? value
    : undefined;
}

/** Pages have real addresses (/read/JHN/3/16) so search engines can index each chapter. Old #/… links are still understood. */
export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const [a, b, c, d] = parts;
  if (!a) return HOME;
  if (a === 'community') {
    if (b && /^[A-Za-z0-9_-]{1,64}$/.test(b)) return { name: 'post', id: b };
    return { name: 'home', tab: 'community' };
  }
  if (a === 'plans') {
    if (b === 'new') return { name: 'newPlan' };
    if (b && /^[A-Za-z0-9_-]{1,64}$/.test(b)) {
      const day = Math.floor(Number(d));
      if (c === 'day' && day >= 1 && day <= 400) return { name: 'planDay', id: b, day };
      return { name: 'plan', id: b };
    }
    return { name: 'home', tab: 'plans' };
  }
  if (a === 'explore') {
    if (b && /^[a-z0-9-]{1,80}$/.test(b)) return { name: 'article', slug: b };
    return { name: 'home', tab: 'plans' };
  }
  if (a === 'groups') {
    if (b === 'new') return { name: 'newGroup' };
    if (b && /^[A-Za-z0-9_-]{1,64}$/.test(b)) return { name: 'group', id: b };
    return { name: 'groups' };
  }
  if (a === 'u' && b && /^[a-f0-9]{20}$/.test(b)) return { name: 'profile', id: b };
  if (a === 'admin') return { name: 'admin' };
  if (a === 'tools') return { name: 'tools' };
  if (a === 'library') {
    if (b && /^b[a-f0-9]{24}$/.test(b) && c === 'read') {
      const chapter = Math.max(1, Math.floor(Number(d)) || 1);
      return { name: 'library', id: b, chapter };
    }
    return { name: 'library', id: b && /^b[a-f0-9]{24}$/.test(b) ? b : undefined };
  }
  if (a === 'ask') return { name: 'ask', question: new URLSearchParams(query).get('q') ?? undefined };
  if (a === 'my-books') return { name: 'myBooks' };
  if (a === 'signin' || a === 'signup') {
    const returnTo = safeReturnPath(new URLSearchParams(query).get('return'));
    return returnTo ? { name: a, returnTo } : { name: a };
  }
  if (a === 'settings') return { name: 'settings' };
  if (a === 'reset') {
    const params = new URLSearchParams(query);
    const returnTo = safeReturnPath(params.get('return'));
    const email = params.get('email') ?? '';
    const token = params.get('token') ?? '';
    return returnTo ? { name: 'reset', email, token, returnTo } : { name: 'reset', email, token };
  }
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

export const planPath = (id: string) => `/plans/${id}`;
export const planDayPath = (id: string, day: number) => `/plans/${id}/day/${day}`;
export const postPath = (id: string) => `/community/${id}`;
export const profilePath = (id: string) => `/u/${id}`;
export const articlePath = (slug: string) => `/explore/${slug}`;
export const groupPath = (id: string) => `/groups/${id}`;

export function readPath(book: string, chapter: number, verse?: number): string {
  return `/read/${book}/${chapter}${verse && verse > 1 ? `/${verse}` : ''}`;
}

/** The folder the site is served from: "/" on Render, "/mybible/" on GitHub Pages (set by VITE_BASE at build time). */
const BASE = (import.meta.env?.BASE_URL as string | undefined) || '/';

/** The real address of an app path, e.g. link('/read/JHN/3') -> '/mybible/read/JHN/3'. Use it in every href. */
export function link(path: string): string {
  return BASE + path.replace(/^\//, '');
}

/** The app path of the current address (without the base folder), e.g. '/read/JHN/3?x=1'. */
function currentPath(): string {
  let p = location.pathname;
  if (p.startsWith(BASE)) p = `/${p.slice(BASE.length)}`;
  else if (`${p}/` === BASE) p = '/';
  return p.replace(/\/index\.html$/, '/') + location.search;
}

const ROUTE_EVENT = 'app:navigate';

/** Go to a page. Each page gets its own history entry, so the phone's back button works. */
export function navigate(path: string): void {
  history.pushState(null, '', link(path));
  dispatchEvent(new Event(ROUTE_EVENT));
}

/** Update the address without adding a history entry or reloading the page. */
export function replacePath(path: string): void {
  history.replaceState(null, '', link(path));
}

/** Links from before real addresses looked like /#/read/JHN/3; move them to /read/JHN/3. */
function upgradeHashLink() {
  if (location.hash.startsWith('#/')) history.replaceState(null, '', link(location.hash.slice(1)));
}

/** Ordinary <a href> links inside the app change the page without reloading it. */
function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || a.target || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || !(url.pathname.startsWith(BASE) || `${url.pathname}/` === BASE)) return;
  if (url.pathname === location.pathname && url.search === location.search && url.hash) return; // a same-page #anchor
  e.preventDefault();
  if (url.pathname + url.search !== location.pathname + location.search) history.pushState(null, '', url.pathname + url.search);
  dispatchEvent(new Event(ROUTE_EVENT));
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => {
    upgradeHashLink();
    return parseRoute(currentPath());
  });
  const update = useCallback(() => {
    upgradeHashLink();
    setRoute(parseRoute(currentPath()));
  }, []);
  useEffect(() => {
    addEventListener('popstate', update);
    addEventListener('hashchange', update);
    addEventListener(ROUTE_EVENT, update);
    document.addEventListener('click', onClick);
    return () => {
      removeEventListener('popstate', update);
      removeEventListener('hashchange', update);
      removeEventListener(ROUTE_EVENT, update);
      document.removeEventListener('click', onClick);
    };
  }, [update]);
  return route;
}
