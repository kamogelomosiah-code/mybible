import { ArrowRight, Bookmark, BookOpenCheck, HeartHandshake, ChevronDown, ChevronLeft, ChevronRight, Home, PenLine } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GuideBody, GuideLoading, ReadersNow } from '../components/Guide.tsx';
import { ChapterSummarySheet } from '../components/ChapterSummary.tsx';
import { PlanBanner } from '../components/PlanBanner.tsx';
import { ThoughtSheet } from '../components/ThoughtSheet.tsx';
import { TranslationChip } from '../components/TranslationPicker.tsx';
import { ExplainSheet, VerseActions } from '../components/VerseActions.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { BOOK_BY_CODE, BOOKS, bookIndex, refName } from '../data/books.ts';
import { DEFAULT_TRANSLATION, TRANSLATION_BY_ID } from '../data/translations.ts';
import { loadBook, loadChapterCounts, type BookText } from '../lib/bible.ts';
import { useAiAvailable } from '../lib/ai.ts';
import { hasStarted, isBot, markStarted, setChapterIntro, useChapterIntro } from '../lib/chapterIntro.ts';
import { useCommunityAvailable } from '../lib/community.ts';
import { readingMinutes, useGuide, useGuidesAvailable, type GuideState } from '../lib/guide.ts';
import { refOf, useHighlights } from '../lib/highlights.ts';
import { setPlace } from '../lib/place.ts';
import { useReadersNow } from '../lib/presence.ts';
import { updatePrefs, usePrefs } from '../lib/prefs.ts';
import { formatRef } from '../lib/refs.ts';
import { parseBookmark } from '../lib/bookmarkRef.ts';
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
  const { translation: translationId, bookmark = '' } = usePrefs();
  const topVerse = useRef(verse ?? 1);
  const marked = parseBookmark(bookmark);
  const markedHere = marked?.book === book && marked.chapter === chapter;
  const [toast, setToast] = useState('');
  const toggleBookmark = () => {
    const v = selected[0] ?? topVerse.current ?? 1;
    if (markedHere && (!selected.length || marked?.verse === v)) {
      updatePrefs({ bookmark: '' });
      setToast('Bookmark removed');
    } else {
      updatePrefs({ bookmark: `${book}.${chapter}.${v}` });
      setToast(marked ? `Bookmark moved to ${refName(book)} ${chapter}:${v}` : `Bookmarked ${refName(book)} ${chapter}:${v}`);
    }
    setTimeout(() => setToast(''), 2500);
  };
  const translation = TRANSLATION_BY_ID[translationId];
  const highlights = useHighlights().items;
  const ai = useAiAvailable();
  const [summary, setSummary] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [explainChapter, setExplainChapter] = useState(false);
  const [writing, setWriting] = useState(false);
  const community = useCommunityAvailable();
  const readers = useReadersNow(book);
  // The overview comes first, unless the reader turned it off, opened a particular verse, or already started this chapter.
  const introOn = useChapterIntro();
  const guidesOn = useGuidesAvailable();
  const [startedKey, setStartedKey] = useState('');
  const chapterKey = `${book}.${chapter}`;
  const showIntro = introOn && guidesOn !== false && !(verse && verse > 1) && startedKey !== chapterKey && !hasStarted(book, chapter) && !isBot();
  const guide = useGuide(book, chapter, undefined, undefined, showIntro && guidesOn === true);
  const start = () => {
    markStarted({ book, chapter });
    setStartedKey(chapterKey);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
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
  const chapterText = useMemo(() => verses?.filter(Boolean).join(' ') ?? '', [verses]);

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
      topVerse.current = top;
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
        className={`flex min-h-12 items-center gap-1 rounded-full px-4 py-3 font-medium transition active:scale-[0.98] sm:px-5 ${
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
        right={
          <div className="flex items-center gap-1">
            <button
              onClick={toggleBookmark}
              aria-pressed={markedHere}
              aria-label={markedHere ? 'Remove bookmark' : 'Bookmark this place'}
              title={markedHere ? 'Remove bookmark' : 'Bookmark this place (you have one bookmark)'}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-tonal ${markedHere ? 'text-accent' : ''}`}
            >
              <Bookmark size={20} fill={markedHere ? 'currentColor' : 'none'} />
            </button>
            <TranslationChip compact />
          </div>
        }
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
        ) : showIntro ? (
          <ChapterIntro
            book={book}
            chapter={chapter}
            guide={guide}
            readers={readers}
            verseText={(v) => verses[v - 1] || undefined}
            minutes={readingMinutes(verses)}
            onStart={start}
            onTurnOff={() => (setChapterIntro(false), start())}
          />
        ) : (
          <>
            <h1 className="mb-2 text-center text-2xl font-semibold lg:text-3xl">
              {refName(book)} {chapter}
            </h1>
            <ReadersNow count={readers} book={book} className="mb-3 justify-center" />
            <div className="mb-6 flex h-10 justify-center">
              {ai && (
                <button
                  onClick={() => setExplainChapter(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium text-accent transition hover:bg-tonal"
                >
                  <BookOpenCheck size={15} />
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
                    className={`verse ${markedHere && marked?.verse === i + 1 ? 'is-bookmarked' : ''} ${highlights[refOf(book, chapter, i + 1)] ? `hl-${highlights[refOf(book, chapter, i + 1)]}` : ''} ${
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
            {community && verses.some(Boolean) && (
              <div className="mx-auto mt-8 flex max-w-[65ch] justify-center">
                <button
                  onClick={() => setWriting(true)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium transition hover:bg-tonal sm:px-5 sm:text-[15px]"
                >
                  <PenLine size={16} className="shrink-0 text-accent" />
                  What did this chapter mean to you?
                </button>
              </div>
            )}
            {ai && verses.some(Boolean) && (
              <div className="mx-auto mt-4 flex max-w-[65ch] justify-center">
                <button
                  onClick={() => setSummary(true)}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 text-[15px] font-semibold text-on-accent shadow-sm transition hover:brightness-110 active:scale-[0.98]"
                >
                  <HeartHandshake size={18} className="shrink-0" />
                  Summary of {refName(book)} {chapter}
                </button>
              </div>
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
          book={book}
          chapter={chapter}
          text={chapterText}
          translation={translation.id}
          onClose={() => setExplainChapter(false)}
        />
      )}
      {summary && verses && (
        <ChapterSummarySheet book={book} chapter={chapter} text={chapterText} translation={translation.id} ai={ai} guide={guide.guide} onClose={() => setSummary(false)} />
      )}
      {toast && (
        <div role="status" className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
          <p className="rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-page shadow-lg">{toast}</p>
        </div>
      )}
      {writing && <ThoughtSheet book={book} chapter={chapter} translation={translation.id} onClose={() => setWriting(false)} />}
      {chosen && !showIntro && (
        <VerseActions
          key={chosen.refs.join()}
          book={book}
          chapter={chapter}
          verses={chosen.nums}
          reference={chosen.reference}
          text={chosen.text}
          context={chapterText}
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

/** The overview before a chapter: what is happening, the setting, how it unfolds, who is in it, key verses and the big idea. */
function ChapterIntro({
  book,
  chapter,
  guide,
  readers,
  verseText,
  onStart,
  onTurnOff,
  minutes,
}: {
  book: string;
  chapter: number;
  guide: GuideState;
  minutes?: number;
  readers: number | null;
  verseText: (v: number) => string | undefined;
  onStart: () => void;
  onTurnOff: () => void;
}) {
  const name = `${refName(book)} ${chapter}`;
  return (
    <div className="fade-in mx-auto max-w-2xl">
      <p className="text-center text-xs font-semibold uppercase tracking-widest text-accent">Before you read</p>
      <h1 className="mt-2 text-center text-2xl font-semibold lg:text-3xl">{name}</h1>
      <ReadersNow count={readers} book={book} className="mt-3 justify-center" />
      <div className="mt-6 rounded-[28px] bg-card p-5 sm:p-7">
        {guide.guide ? (
          <GuideBody compact guide={guide.guide} verseText={verseText} verseHref={(v) => link(readPath(book, chapter, v))} minutes={minutes} onOpenVerse={() => markStarted({ book, chapter })} />
        ) : guide.error ? (
          <p className="text-subtle">The overview isn’t available right now. You can start reading straight away.</p>
        ) : (
          <GuideLoading>Preparing an overview of {name}…</GuideLoading>
        )}
      </div>
      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 -mx-6 mt-4 bg-gradient-to-t from-page from-60% to-transparent px-6 pb-4 pt-6">
        <button
          onClick={onStart}
          className="mx-auto flex min-h-12 w-full max-w-sm items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-medium text-on-accent shadow-md transition hover:brightness-110 active:scale-[0.98]"
        >
          Start reading {name}
          <ArrowRight size={18} />
        </button>
      </div>
      <p className="mt-2 text-center">
        <button onClick={onTurnOff} className="min-h-10 px-3 text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
          Go straight to the text from now on
        </button>
      </p>
    </div>
  );
}
