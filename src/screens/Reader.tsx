import { ChevronDown, ChevronLeft, ChevronRight, Home, ListChecks } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IconLink, TopBar } from '../components/ui.tsx';
import { DEFAULT_TRANSLATION } from '../config.ts';
import { BOOK_BY_CODE, BOOKS, bookIndex } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { loadBook, loadChapterCounts, type BookText } from '../lib/bible.ts';
import { setPlace } from '../lib/place.ts';
import { navigate, planPath, readPath, replacePath } from '../lib/router.ts';

interface Loaded {
  key: string;
  text?: BookText;
  counts?: Record<string, number>;
  failed?: boolean;
}

/** Scroll so this verse sits just under the header. */
function scrollToVerse(root: HTMLElement | null, verse: number) {
  const el = root?.querySelector<HTMLElement>(`[data-verse="${verse}"]`);
  const header = document.querySelector<HTMLElement>('[data-topbar]')?.offsetHeight ?? 56;
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - header - 16, behavior: 'instant' });
}

export function Reader({ book, chapter, verse }: { book: string; chapter: number; verse?: number }) {
  const meta = BOOK_BY_CODE[book];
  const translation = TRANSLATION_BY_ID[DEFAULT_TRANSLATION];
  const [state, setState] = useState<Loaded>({ key: '' });
  const [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const settling = useRef(0); // ignore scroll events caused by our own jump to a verse
  const key = `${book}`;

  useEffect(() => {
    let live = true;
    Promise.all([loadBook(DEFAULT_TRANSLATION, book), loadChapterCounts(DEFAULT_TRANSLATION)]).then(
      ([text, counts]) => live && setState({ key, text, counts }),
      () => live && setState({ key, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [book, key, attempt]);

  const current = state.key === key ? state : { key };
  const verses = current.text?.[chapter - 1];
  const chapters = current.counts?.[book] ?? current.text?.length ?? 0;

  // Opening a chapter saves it as the place, then jumps to the verse (or the top).
  useEffect(() => {
    setPlace({ book, chapter, verse: verse ?? 1 });
  }, [book, chapter, verse]);

  useEffect(() => {
    if (!verses) return;
    settling.current = performance.now() + 150;
    if (verse && verse > 1) scrollToVerse(box.current, verse);
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [verses, verse, book, chapter]);

  // While reading, remember the verse at the top of the screen.
  useEffect(() => {
    if (!verses) return;
    let frame = 0;
    let urlTimer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      frame = 0;
      if (performance.now() < settling.current) return;
      const header = document.querySelector<HTMLElement>('[data-topbar]')?.offsetHeight ?? 56;
      const nodes = box.current?.querySelectorAll<HTMLElement>('[data-verse]');
      if (!nodes) return;
      // The first verse that starts at or below the header. (A verse that began above it is still being read,
      // so the next one counts; opening a saved verse puts it right under the header, which this reads back as itself.)
      let top = nodes.length ? Number(nodes[nodes.length - 1].dataset.verse) : 1;
      for (const el of nodes) {
        const first = el.getClientRects()[0];
        if (first && first.top >= header - 2) {
          top = Number(el.dataset.verse);
          break;
        }
      }
      setPlace({ book, chapter, verse: top });
      clearTimeout(urlTimer); // browsers limit how often the address may change
      urlTimer = setTimeout(() => replacePath(readPath(book, chapter, top)), 600);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(urlTimer);
    };
  }, [verses, book, chapter]);

  const step = useCallback(
    (dir: 1 | -1): { book: string; chapter: number } | null => {
      if (!chapters) return null;
      const ch = chapter + dir;
      if (ch >= 1 && ch <= chapters) return { book, chapter: ch };
      const other = BOOKS[bookIndex(book) + dir];
      if (!other) return null;
      const count = current.counts?.[other.code];
      return count ? { book: other.code, chapter: dir === 1 ? 1 : count } : null;
    },
    [book, chapter, chapters, current.counts],
  );
  const prev = step(-1);
  const next = step(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input, textarea')) return;
      if (e.key === 'ArrowLeft' && prev) navigate(readPath(prev.book, prev.chapter));
      if (e.key === 'ArrowRight' && next) navigate(readPath(next.book, next.chapter));
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [prev, next]);

  const navButton = (target: { book: string; chapter: number } | null, dir: 1 | -1) =>
    target ? (
      <a
        href={`#${readPath(target.book, target.chapter)}`}
        className={`flex min-h-12 items-center gap-1 rounded-xl px-4 py-3 font-semibold ${
          dir === 1 ? 'justify-end bg-accent text-on-accent hover:opacity-90' : 'border border-accent text-accent hover:bg-card'
        }`}
      >
        {dir === -1 && <ChevronLeft size={18} />}
        <span className="truncate">
          {dir === -1 ? 'Previous' : 'Next'}
          <span className="hidden font-normal opacity-80 sm:inline">
            {' · '}
            {BOOK_BY_CODE[target.book].name} {target.chapter}
          </span>
        </span>
        {dir === 1 && <ChevronRight size={18} />}
      </a>
    ) : (
      <span />
    );

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href="#/" label="Home">
            <Home size={20} />
          </IconLink>
        }
        title={
          <a href="#/books" className="inline-flex max-w-full items-center gap-1 rounded-full px-3 py-2 text-base font-semibold hover:bg-card">
            <span className="truncate">
              {meta.name} {chapter}
            </span>
            <ChevronDown size={16} className="shrink-0 text-muted" />
          </a>
        }
        right={
          <IconLink href={`#${planPath(book, chapter)}`} label="Reading plan for this chapter">
            <ListChecks size={20} />
          </IconLink>
        }
      />
      <main className="mx-auto max-w-3xl px-6 pt-8">
        {current.failed ? (
          <div className="mx-auto max-w-md rounded-2xl bg-card p-6 text-center">
            <p className="mb-4">This chapter didn’t load. Check your connection.</p>
            <button onClick={() => setAttempt((n) => n + 1)} className="min-h-12 rounded-xl bg-accent px-6 font-semibold text-on-accent">
              Try again
            </button>
          </div>
        ) : !current.text ? (
          <div className="scripture space-y-3" aria-label="Loading">
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="h-4 animate-pulse rounded bg-card" style={{ width: `${68 + ((i * 37) % 32)}%` }} />
            ))}
          </div>
        ) : !verses ? (
          <p className="text-center text-subtle">
            {meta.name} has {chapters} chapters.{' '}
            <a href={`#/books/${book}`} className="text-accent underline">
              Choose a chapter
            </a>
          </p>
        ) : (
          <>
            <h1 className="mb-6 text-center font-serif text-3xl font-semibold">
              {meta.name} {chapter}
            </h1>
            <div ref={box} lang={translation.lang} className="scripture">
              {verses.map((text, i) =>
                text ? (
                  <span key={i} data-verse={i + 1}>
                    <sup className="verse-number">{i + 1}</sup>
                    {text}{' '}
                  </span>
                ) : null,
              )}
            </div>
            <nav className="mx-auto mt-12 grid max-w-[65ch] grid-cols-2 gap-3">
              {navButton(prev, -1)}
              {navButton(next, 1)}
            </nav>
            <p className="mt-10 text-center text-xs text-muted">
              {translation.name} · {translation.licence}
            </p>
          </>
        )}
      </main>
    </div>
  );
}
