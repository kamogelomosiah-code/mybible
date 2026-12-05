import { ChevronDown, ChevronLeft, ChevronRight, Home, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlanBanner } from '../components/PlanBanner.tsx';
import { TranslationChip } from '../components/TranslationPicker.tsx';
import { ExplainSheet, VerseActions } from '../components/VerseActions.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { BOOK_BY_CODE, BOOKS, bookIndex, refName } from '../data/books.ts';
import { DEFAULT_TRANSLATION, TRANSLATION_BY_ID } from '../data/translations.ts';
import { loadBook, loadChapterCounts, type BookText } from '../lib/bible.ts';
import { useAiAvailable } from '../lib/ai.ts';
import { refOf, useHighlights } from '../lib/highlights.ts';
import { setPlace } from '../lib/place.ts';
import { updatePrefs, usePrefs } from '../lib/prefs.ts';
import { formatRef } from '../lib/refs.ts';
import { applySeo, clip } from '../lib/seo.ts';
import { link, navigate, readPath, replacePath } from '../lib/router.ts';

interface Loaded {
  key: string;
  text?: BookText;
  counts?: Record<string, number>;
  failed?: boolean;
  /** The translation does not have this book (e.g. a New Testament only). */
  missing?: boolean;
}

/** Scroll so this verse sits just under the header. */
function scrollToVerse(root: HTMLElement | null, verse: number) {
  const el = root?.querySelector<HTMLElement>(`[data-verse="${verse}"]`);
  const header = document.querySelector<HTMLElement>('[data-topbar]')?.offsetHeight ?? 56;
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - header - 16, behavior: 'instant' });
}

export function Reader({ book, chapter, verse }: { book: string; chapter: number; verse?: number }) {
  const meta = BOOK_BY_CODE[book];
  const { translation: translationId } = usePrefs();
  const translation = TRANSLATION_BY_ID[translationId];
  const highlights = useHighlights().items;
  const ai = useAiAvailable();
  const [selected, setSelected] = useState<number[]>([]);
  const [explainChapter, setExplainChapter] = useState(false);
  const [state, setState] = useState<Loaded>({ key: '' });
  const [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const settling = useRef(0); // ignore scroll events caused by our own jump to a verse
  const key = `${translationId}/${book}`;

  useEffect(() => {
    let live = true;
    loadChapterCounts(translationId)
      .then(async (counts) => {
        if (!counts[book]) return live && setState({ key, counts, missing: true });
        const text = await loadBook(translationId, book);
        if (live) setState({ key, text, counts });
      })
      .catch(() => live && setState({ key, failed: true }));
    return () => {
      live = false;
    };
  }, [book, key, translationId, attempt]);

  // A new chapter starts with nothing chosen.
  useEffect(() => setSelected([]), [book, chapter, translationId]);

  const current = state.key === key ? state : { key };
  const verses = current.text?.[chapter - 1];
  const chapters = current.counts?.[book] ?? current.text?.length ?? 0;

  // The description search results show: the start of the chapter.
  useEffect(() => {
    if (!verses) return;
    const text = verses.filter(Boolean).join(' ');
    applySeo({
      title: `${meta.name} ${chapter} (${translation.abbr}) – ${APP_NAME}`,
      description: `${meta.name} ${chapter}: ${clip(text, 130)} Read ${meta.name} chapter ${chapter} online, free.`,
      path: `read/${book}/${chapter}/`,
    });
  }, [verses, meta.name, chapter, book, translation.abbr]);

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
      // The next book this translation has (a New Testament only skips straight from Matthew back to nothing).
      for (let i = bookIndex(book) + dir; i >= 0 && i < BOOKS.length; i += dir) {
        const count = current.counts?.[BOOKS[i].code];
        if (count) return { book: BOOKS[i].code, chapter: dir === 1 ? 1 : count };
      }
      return null;
    },
    [book, chapter, chapters, current.counts],
  );
  const lastTapped = useRef(0);
  const toggle = (v: number, range: boolean) => {
    if (window.getSelection()?.toString()) return; // the reader is selecting text, not tapping a verse
    navigator.vibrate?.(8); // a tiny tap on Android phones; ignored elsewhere
    const from = lastTapped.current; // read now: React may run the update below after this function returns
    setSelected((s) => {
      // Shift-click on a computer chooses every verse between the last one and this one.
      if (range && s.length && from) {
        const [a, b] = [Math.min(from, v), Math.max(from, v)];
        const span = Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((n) => verses?.[n - 1]);
        return [...new Set([...s, ...span])];
      }
      return s.includes(v) ? s.filter((x) => x !== v) : [...s, v];
    });
    lastTapped.current = v;
  };
  const chosen = useMemo(() => {
    if (!selected.length || !verses) return null;
    const nums = [...selected].sort((a, b) => a - b);
    const refs = nums.map((v) => refOf(book, chapter, v));
    const colors = new Set(refs.map((r) => highlights[r] ?? null));
    return {
      nums,
      refs,
      reference: formatRef(refName(book), chapter, nums),
      text: nums.map((v) => verses[v - 1]).filter(Boolean).join(' '),
      current: colors.size === 1 ? [...colors][0] : null,
    };
  }, [selected, verses, book, chapter, meta.name, highlights]);

  const prev = step(-1);
  const next = step(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return; // Escape closes the open sheet, not the selection
      if (e.key === 'Escape') setSelected([]);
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
        href={link(readPath(target.book, target.chapter))}
        className={`flex min-h-12 items-center gap-1 rounded-full px-5 py-3 font-medium transition active:scale-[0.98] ${
          dir === 1 ? 'justify-end bg-accent text-on-accent shadow-sm hover:brightness-110' : 'bg-tonal text-on-tonal hover:brightness-95'
        }`}
      >
        {dir === -1 && <ChevronLeft size={18} />}
        <span className="truncate">
          {dir === -1 ? 'Previous' : 'Next'}
          <span className="hidden font-normal opacity-80 sm:inline">
            {' · '}
            {refName(target.book)} {target.chapter}
          </span>
        </span>
        {dir === 1 && <ChevronRight size={18} />}
      </a>
    ) : (
      <span />
    );

  return (
    <div className={`min-h-dvh ${chosen ? 'pb-40' : 'pb-16'}`}>
      <TopBar
        left={
          <IconLink href={link('/')} label="Home">
            <Home size={20} />
          </IconLink>
        }
        title={
          <a href={link(`/books/${book}`)} aria-label={`${refName(book)} ${chapter}, choose a chapter`} className="inline-flex max-w-full items-center gap-1 rounded-full px-3 py-2 text-base font-semibold hover:bg-tonal">
            <span className="truncate">
              {refName(book)} {chapter}
            </span>
            <ChevronDown size={16} className="shrink-0 text-muted" />
          </a>
        }
        right={<TranslationChip compact />}
      />
      <main className="mx-auto max-w-3xl px-6 pt-8 lg:pt-14">
        {current.failed ? (
          <div className="mx-auto max-w-md rounded-3xl bg-card p-6 text-center">
            <p className="mb-4">This chapter didn’t load. Check your connection.</p>
            <button onClick={() => setAttempt((n) => n + 1)} className="min-h-12 rounded-full bg-accent px-6 font-medium text-on-accent">
              Try again
            </button>
          </div>
        ) : current.missing ? (
          <div className="mx-auto max-w-md rounded-3xl bg-card p-6 text-center">
            <p className="mb-1 font-semibold">{meta.name} isn’t in this translation</p>
            <p className="mb-5 text-sm text-subtle">
              {translation.name} has {translation.scope ? `the ${translation.scope}` : 'other books'} only.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={() => updatePrefs({ translation: DEFAULT_TRANSLATION })}
                className="min-h-11 rounded-full bg-accent px-5 font-medium text-on-accent shadow-sm hover:brightness-110"
              >
                Read in {TRANSLATION_BY_ID[DEFAULT_TRANSLATION].abbr}
              </button>
              <TranslationChip className="h-11 px-4" />
            </div>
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
            <a href={link(`/books/${book}`)} className="text-accent underline">
              Choose a chapter
            </a>
          </p>
        ) : (
          <>
            <h1 className="mb-2 text-center text-2xl font-semibold lg:text-3xl">
              {refName(book)} {chapter}
            </h1>
            <div className="mb-6 flex h-10 justify-center">
              {ai && (
                <button
                  onClick={() => setExplainChapter(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium text-accent transition hover:bg-tonal"
                >
                  <Sparkles size={15} />
                  Ask about this chapter
                </button>
              )}
            </div>
            {!verses.some(Boolean) && <p className="text-center text-subtle">This chapter is missing from {translation.name}.</p>}
            <div ref={box} lang={translation.lang} dir={translation.dir} className="scripture">
              {verses.map((text, i) =>
                text ? (
                  <span
                    key={i}
                    data-verse={i + 1}
                    onClick={(e) => toggle(i + 1, e.shiftKey)}
                    onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                    className={`verse ${highlights[refOf(book, chapter, i + 1)] ? `hl-${highlights[refOf(book, chapter, i + 1)]}` : ''} ${
                      selected.includes(i + 1) ? 'is-selected' : ''
                    }`}
                  >
                    <sup className="verse-number">{i + 1}</sup>
                    {text}{' '}
                  </span>
                ) : null,
              )}
            </div>
            {!chosen && (
              <p className="mx-auto mt-6 max-w-[65ch] text-center text-sm text-muted">Tap a verse to highlight it{ai ? ' or ask what it means' : ''}.</p>
            )}
            <PlanBanner key={`${book}.${chapter}`} book={book} chapter={chapter} />
            <nav className="mx-auto mt-10 grid max-w-[65ch] grid-cols-2 gap-3">
              {navButton(prev, -1)}
              {navButton(next, 1)}
            </nav>
            <p className="mt-4 hidden text-center text-xs text-muted lg:block">
              Tip: use the <kbd className="font-sans">←</kbd> and <kbd className="font-sans">→</kbd> keys to change chapter.
            </p>
            <p className="mt-10 text-center text-xs text-muted">
              {translation.name} · {translation.licence}
            </p>
          </>
        )}
      </main>
      {explainChapter && verses && (
        <ExplainSheet
          reference={`${refName(book)} ${chapter}`}
          text={(() => {
            const all = verses.filter(Boolean).join(' ');
            return all.length > 3800 ? `${all.slice(0, 3800)}…` : all;
          })()}
          translation={translation.id}
          onClose={() => setExplainChapter(false)}
        />
      )}
      {chosen && (
        <VerseActions
          key={chosen.refs.join()}
          book={book}
          chapter={chapter}
          verses={chosen.nums}
          reference={chosen.reference}
          text={chosen.text}
          refs={chosen.refs}
          current={chosen.current}
          translation={translation.id}
          ai={ai}
          onDone={() => setSelected([])}
        />
      )}
    </div>
  );
}
