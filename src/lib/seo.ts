// Keeps the page title, description and canonical address right as the reader moves around the app,
// matching what scripts/prerender.mjs puts in each pre-built page.
const SITE = ((import.meta.env?.VITE_SITE_URL as string | undefined) || 'https://mybible.space/').replace(/\/?$/, '/');

function meta(selector: string, make: () => HTMLElement): HTMLElement {
  return document.head.querySelector<HTMLElement>(selector) ?? document.head.appendChild(make());
}

const named = (attr: 'name' | 'property', key: string) =>
  meta(`meta[${attr}="${key}"]`, () => {
    const m = document.createElement('meta');
    m.setAttribute(attr, key);
    return m;
  });

export interface PageMeta {
  title: string;
  description?: string;
  /** The page's address without the site, e.g. 'read/JHN/3/'. */
  path?: string;
  noindex?: boolean;
}

export function applySeo({ title, description, path = '', noindex = false }: PageMeta): void {
  document.title = title;
  named('property', 'og:title').setAttribute('content', title);
  named('name', 'twitter:title').setAttribute('content', title);
  if (description) {
    named('name', 'description').setAttribute('content', description);
    named('property', 'og:description').setAttribute('content', description);
    named('name', 'twitter:description').setAttribute('content', description);
  }
  const url = SITE + path;
  named('property', 'og:url').setAttribute('content', url);
  const canonical = document.head.querySelector('link[rel="canonical"]');
  if (noindex) {
    canonical?.remove();
    named('name', 'robots').setAttribute('content', 'noindex, follow');
  } else {
    named('name', 'robots').setAttribute('content', 'index, follow, max-image-preview:large, max-snippet:-1');
    meta('link[rel="canonical"]', () => {
      const l = document.createElement('link');
      l.rel = 'canonical';
      return l;
    }).setAttribute('href', url);
  }
}

/** "Now there was a man of the Pharisees…" shortened at a word, for descriptions. */
export const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n - 1))}…`);
