import { ArrowLeft, Bookmark, BookOpen, LibraryBig, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RichText } from '../components/RichText.tsx';
import { ScriptureSources } from '../components/ScriptureSources.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { listSavedAnswers, removeSavedAnswer, type SavedAnswer } from '../lib/myBooks.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link } from '../lib/router.ts';
import { extractScriptureReferences } from '../lib/scriptureSources.ts';
import { getLibraryBooks, listBookProgress, saveBookProgress, subscribeBookProgress, type BookProgress, type LibraryBook } from '../lib/library.ts';
import { useAccount } from '../state/account.tsx';
import { call } from '../lib/http.ts';

export function MyBooks() {
  const { translation } = usePrefs();
  const account = useAccount();
  const [items, setItems] = useState<SavedAnswer[]>(listSavedAnswers);
  const [progress, setProgress] = useState<BookProgress[]>(listBookProgress);
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    const refresh = () => setItems(listSavedAnswers());
    addEventListener('app:my-books-change', refresh);
    const unsubscribe = subscribeBookProgress(() => setProgress(listBookProgress()));
    const syncError = () => setError('Saved on this device. Account sync is temporarily unavailable; it will retry when you are online.');
    addEventListener('app:my-books-sync-error', syncError);
    return () => {
      removeEventListener('app:my-books-change', refresh);
      unsubscribe();
      removeEventListener('app:my-books-sync-error', syncError);
    };
  }, []);
  useEffect(() => {
    getLibraryBooks().then(setBooks, () => undefined);
  }, []);
  useEffect(() => {
    if (!account.user) return;
    let live = true;
    call<{ items: BookProgress[] }>('GET', '/api/me/library').then(async ({ items: remote }) => {
      if (!live) return;
      const merged = new Map(remote.map((item) => [item.bookId, item]));
      for (const local of listBookProgress()) {
        if (!merged.has(local.bookId) || merged.get(local.bookId)!.updatedAt < local.updatedAt) merged.set(local.bookId, local);
      }
      for (const item of merged.values()) saveBookProgress(item);
      setProgress([...merged.values()]);
      await call('PUT', '/api/me/library', { items: [...merged.values()] });
    }).catch(() => {
      if (live) setError('Saved on this device. Account sync is temporarily unavailable; it will retry when you are online.');
    });
    return () => { live = false; };
  }, [account.user?.uid]);
  const savedBooks = progress.map((item) => ({ item, book: books.find((book) => book.id === item.bookId) })).filter((entry) => entry.book);

  return (
    <div className="min-h-dvh pb-16">
      <TopBar left={<IconLink href={link('/')} label="Home"><ArrowLeft size={22} /></IconLink>} title={<span className="inline-flex items-center gap-2 text-base font-semibold"><LibraryBig size={18} /> My Books</span>} />
      <main className="mx-auto max-w-2xl px-5 pt-7 lg:pt-12">
        <header className="mb-6">
          <h1 className="font-serif text-3xl">Your saved discoveries</h1>
          <p className="mt-2 text-subtle">Answers and reading guides you have kept, stored privately on this device.</p>
        </header>
        {error && <p role="alert" className="mb-4 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        {savedBooks.length > 0 && (
          <section className="mb-7">
            <h2 className="mb-3 text-lg font-semibold">Your reading</h2>
            <ul className="space-y-3">
              {savedBooks.map(({ item, book }) => (
                <li key={item.bookId} className="rounded-3xl bg-card p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-tonal text-accent"><BookOpen size={19} /></div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-semibold">{book!.title}</h3>
                      <p className="text-sm text-subtle">Chapter {item.chapter} · {book!.author}</p>
                    </div>
                    <a href={link(`/library/${item.bookId}/read/${item.chapter}`)} className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent">Resume</a>
                  </div>
                  {item.bookmarks.length > 0 && <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="inline-flex items-center gap-1 text-muted"><Bookmark size={15} /> Bookmarks</span>{item.bookmarks.sort((a, b) => a - b).map((chapter) => <a key={chapter} href={link(`/library/${item.bookId}/read/${chapter}`)} className="rounded-full bg-page px-3 py-1.5 hover:bg-tonal">Chapter {chapter}</a>)}</div>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {items.length ? (
          <ul className="space-y-4">
            {items.map((item) => (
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
        ) : (
          <div className="rounded-3xl bg-card px-6 py-10 text-center">
            <LibraryBig size={30} className="mx-auto text-accent" />
            <h2 className="mt-3 font-semibold">Your library is ready</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-subtle">Your reading progress, bookmarks, saved answers and reading guides appear here.</p>
            <a href={link('/ask')} className="mt-5 inline-flex h-11 items-center rounded-full bg-accent px-5 font-medium text-on-accent">Research the Bible</a>
          </div>
        )}
      </main>
    </div>
  );
}
