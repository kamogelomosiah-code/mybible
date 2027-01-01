import { ArrowLeft, Bookmark, BookOpen, LibraryBig, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RichText } from '../components/RichText.tsx';
import { ScriptureSources } from '../components/ScriptureSources.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { isBibleSavedAnswer, listSavedAnswers, removeSavedAnswer, type SavedAnswer } from '../lib/myBooks.ts';
import { isBookmark, parseBookmark } from '../lib/bookmarkRef.ts';
import { BOOKS, refName } from '../data/books.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link } from '../lib/router.ts';
import { extractScriptureReferences } from '../lib/scriptureSources.ts';
import { loadBook } from '../lib/bible.ts';
import { refOf, setHighlight, useHighlights } from '../lib/highlights.ts';

const BOOK_ORDER = new Map(BOOKS.map((book, index) => [book.code, index]));

export function MyBooks() {
  const { translation, bookmark = '' } = usePrefs();
  const highlights = useHighlights().items;
  const [items, setItems] = useState<SavedAnswer[]>(listSavedAnswers);
  const [error, setError] = useState('');
  const [verseText, setVerseText] = useState<Record<string, string>>({});
  const [verseError, setVerseError] = useState(false);
  const [retry, setRetry] = useState(0);
  const savedBibleItems = items.filter(isBibleSavedAnswer);
  const marked = parseBookmark(bookmark);
  const savedVerses = Object.entries(highlights)
    .filter(([reference]) => isBookmark(reference) && reference.split('.').length === 3)
    .map(([reference, color]) => {
      const parsed = parseBookmark(reference)!;
      return { reference, color, book: parsed.book, chapter: parsed.chapter, verse: parsed.verse! };
    })
    .filter((item) => BOOK_ORDER.has(item.book))
    .sort((a, b) => (BOOK_ORDER.get(a.book)! - BOOK_ORDER.get(b.book)!) || a.chapter - b.chapter || a.verse - b.verse);
  const savedVerseKey = savedVerses.map((item) => item.reference).join('|');

  useEffect(() => {
    const refresh = () => setItems(listSavedAnswers());
    addEventListener('app:my-books-change', refresh);
    const syncError = () => setError('Saved on this device. Account sync is temporarily unavailable; it will retry when you are online.');
    addEventListener('app:my-books-sync-error', syncError);
    return () => {
      removeEventListener('app:my-books-change', refresh);
      removeEventListener('app:my-books-sync-error', syncError);
    };
  }, []);
  useEffect(() => {
    let live = true;
    setVerseText({});
    setVerseError(false);
    if (!savedVerses.length) return () => { live = false; };
    Promise.all([...new Set(savedVerses.map((item) => item.book))].map(async (book) => [book, await loadBook(translation, book)] as const)).then(
      (books) => {
        if (!live) return;
        const text: Record<string, string> = {};
        for (const item of savedVerses) {
          const chapters = books.find(([book]) => book === item.book)?.[1];
          const verse = chapters?.[item.chapter - 1]?.[item.verse - 1];
          if (verse) text[item.reference] = verse;
        }
        setVerseText(text);
      },
      () => live && setVerseError(true),
    );
    return () => { live = false; };
  }, [translation, savedVerseKey, retry]);

  return (
    <div className="min-h-dvh pb-16">
      <TopBar left={<IconLink href={link('/')} label="Home"><ArrowLeft size={22} /></IconLink>} title={<span className="inline-flex items-center gap-2 text-base font-semibold"><LibraryBig size={18} /> My Books</span>} />
      <main className="mx-auto max-w-2xl px-5 pt-7 lg:pt-12">
        <header className="mb-6">
          <h1 className="font-serif text-3xl">Your saved Bible pieces</h1>
          <p className="mt-2 text-subtle">Bible answers, reading guides, and your bookmarked place from reading.</p>
        </header>
        {error && <p role="alert" className="mb-4 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        {marked && (
          <a href={link(`/read/${marked.book}/${marked.chapter}`)} className="mb-5 flex items-center gap-3 rounded-3xl bg-tonal p-4 text-on-tonal transition hover:brightness-95">
            <Bookmark size={19} className="shrink-0" />
            <span className="min-w-0 flex-1"><span className="block text-xs font-semibold uppercase tracking-widest">Your Bible bookmark</span><span className="mt-1 block truncate font-semibold">{refName(marked.book)} {marked.chapter}{marked.verse ? `:${marked.verse}` : ''}</span></span>
            <BookOpen size={18} />
          </a>
        )}
        {savedVerses.length > 0 && (
          <section className="mb-6">
            <h2 className="mb-3 text-lg font-semibold">Saved passages</h2>
            {verseError ? (
              <div className="rounded-3xl bg-card p-5">
                <p className="text-sm text-subtle">Saved verse text could not load. Check your connection and try again.</p>
                <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-3 rounded-full bg-tonal px-4 py-2 text-sm font-medium text-on-tonal">Try again</button>
              </div>
            ) : (
              <ul className="space-y-3">
                {savedVerses.map((item) => (
                  <li key={item.reference} className="flex items-start gap-3 rounded-3xl bg-card p-4">
                    <a href={link(`/read/${item.book}/${item.chapter}`)} className="min-w-0 flex-1 rounded-xl border-l-4 border-accent pl-3">
                      <span className="block text-xs font-semibold uppercase tracking-widest text-accent">{refName(item.book)} {item.chapter}:{item.verse}</span>
                      <span className="mt-1 block leading-relaxed">{verseText[item.reference] || 'Loading saved passage…'}</span>
                    </a>
                    <button type="button" onClick={() => setHighlight([refOf(item.book, item.chapter, item.verse)], null)} aria-label={`Remove saved passage ${refName(item.book)} ${item.chapter}:${item.verse}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tonal hover:text-ink"><Trash2 size={17} /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {savedBibleItems.length ? (
          <ul className="space-y-4">
            {savedBibleItems.map((item) => (
              <li key={item.id} className="rounded-3xl bg-card p-5 sm:p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tonal text-accent"><BookOpen size={19} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-widest text-accent">{item.kind === 'guide' ? 'Reading guide' : 'Bible answer'}{item.reference !== 'The Bible' ? ` · ${item.reference}` : ''}</p>
                    <h2 className="mt-1 break-words text-lg font-semibold">{item.title}</h2>
                    <p className="mt-1 text-xs text-muted">Saved {new Date(item.savedAt).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => { try { removeSavedAnswer(item.id); setItems(listSavedAnswers()); setError(''); } catch (reason) { setError((reason as Error).message || 'Could not remove this saved item.'); } }} aria-label={`Remove ${item.title}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tonal hover:text-ink"><Trash2 size={17} /></button>
                </div>
                <p className="mt-4 rounded-2xl bg-page p-3 text-sm text-subtle">{item.prompt}</p>
                <div className="mt-4 leading-relaxed"><RichText text={item.answer} /></div>
                {extractScriptureReferences(item.answer).length > 0 && <ScriptureSources answer={item.answer} translation={translation} />}
              </li>
            ))}
          </ul>
        ) : savedVerses.length === 0 && !marked ? (
          <div className="rounded-3xl bg-card px-6 py-10 text-center">
            <LibraryBig size={30} className="mx-auto text-accent" />
            <h2 className="mt-3 font-semibold">Your saved pieces will appear here</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-subtle">Save Bible answers or reading guides from Research to keep them here.</p>
            <a href={link('/ask')} className="mt-5 inline-flex h-11 items-center rounded-full bg-accent px-5 font-medium text-on-accent">Research the Bible</a>
          </div>
        ) : null}
      </main>
    </div>
  );
}
