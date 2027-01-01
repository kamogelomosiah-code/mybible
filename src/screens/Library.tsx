import { ArrowLeft, Bookmark, BookOpen, Check, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { IconLink, TopBar } from '../components/ui.tsx';
import { useAccount } from '../state/account.tsx';
import { call } from '../lib/http.ts';
import { deleteAdminBook, getAdminBook, getAdminBooks, getLibraryBook, getLibraryBooks, listBookProgress, saveAdminBook, saveBookProgress, type BookProgress, type LibraryBook } from '../lib/library.ts';
import { BOOKS } from '../data/books.ts';
import { saveAnswer } from '../lib/myBooks.ts';
import { importEpub, importPdf, type ImportedBook } from '../lib/bookImport.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link } from '../lib/router.ts';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none transition focus:border-accent';
const chapterSeparator = /^\s*---\s*chapter\s*---\s*$/im;

export function LibraryBrowse() {
  const [books, setBooks] = useState<LibraryBook[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const progress = listBookProgress();

  useEffect(() => {
    let live = true;
    getLibraryBooks().then(
      (items) => live && setBooks(items),
      (reason) => live && setError((reason as Error).message || 'Could not load the library. Check your connection and try again.'),
    );
    return () => { live = false; };
  }, []);

  const categories = useMemo(() => ['All', ...new Set((books ?? []).map((book) => book.category))], [books]);
  const shown = (books ?? []).filter((book) =>
    (category === 'All' || category === book.category) &&
    `${book.title} ${book.author} ${book.description} ${book.category}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const continueBook = progress.map((item) => books?.find((book) => book.id === item.bookId)).find(Boolean);

  return (
    <section className="mt-8" aria-labelledby="library-heading">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">The library</p>
          <h2 id="library-heading" className="mt-1 font-serif text-2xl">Books for every kind of reader</h2>
        </div>
        <a href={link('/library')} className="shrink-0 text-sm font-semibold text-accent">Browse all</a>
      </div>
      {continueBook && (
        <a href={link(`/library/${continueBook.id}/read/${progress.find((item) => item.bookId === continueBook.id)?.chapter ?? 1}`)} className="mt-4 flex items-center gap-3 rounded-3xl bg-tonal p-4 text-on-tonal">
          <BookOpen size={20} />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium opacity-75">Continue reading</span>
            <span className="block truncate font-semibold">{continueBook.title}</span>
          </span>
          <span className="text-sm">Chapter {progress.find((item) => item.bookId === continueBook.id)?.chapter ?? 1}</span>
        </a>
      )}
      {!books && !error && <div className="mt-4 h-36 animate-pulse rounded-3xl bg-card" aria-label="Loading books" />}
      {error && <p role="status" className="mt-4 rounded-2xl bg-card p-4 text-sm text-subtle">{error} Books you have already opened remain available from My Books.</p>}
      {books?.length === 0 && <p className="mt-4 rounded-3xl bg-card p-6 text-center text-sm text-subtle">The library is being prepared. Check back soon.</p>}
      {shown.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {shown.slice(0, 4).map((book) => <li key={book.id}><BookCard book={book} /></li>)}
        </ul>
      )}
    </section>
  );
}

function BookCard({ book }: { book: LibraryBook }) {
  return (
    <a href={link(`/library/${book.id}`)} className="group flex min-h-36 overflow-hidden rounded-3xl bg-card transition hover:bg-tonal">
      {book.coverUrl ? <img src={book.coverUrl} alt="" loading="lazy" className="w-24 shrink-0 object-cover" /> : <div className="flex w-24 shrink-0 items-center justify-center bg-tonal text-accent"><BookOpen size={28} /></div>}
      <span className="min-w-0 p-4">
        <span className="block text-xs font-semibold uppercase tracking-wider text-accent">{book.category}</span>
        <span className="mt-1 block font-serif text-lg font-semibold leading-snug">{book.title}</span>
        <span className="mt-1 block text-sm text-subtle">{book.author}</span>
        {book.description && <span className="mt-2 line-clamp-2 block text-sm leading-relaxed text-subtle">{book.description}</span>}
      </span>
    </a>
  );
}

export function LibraryScreen({ id }: { id?: string }) {
  const account = useAccount();
  const [state, setState] = useState<{ book: LibraryBook; chapters: string[] } | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [question, setQuestion] = useState('');
  const [kind, setKind] = useState<'question' | 'guide'>('question');
  const [answer, setAnswer] = useState('');
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchError, setResearchError] = useState('');
  const [savedAnswer, setSavedAnswer] = useState(false);
  const [showAccountPrompt, setShowAccountPrompt] = useState(false);

  useEffect(() => {
    if (!id) return;
    let live = true;
    getLibraryBook(id).then(
      (result) => live && setState(result),
      (reason) => live && setError((reason as Error).message || 'Could not open this book. Check your connection and try again.'),
    );
    return () => { live = false; };
  }, [id]);

  const filtered = state?.chapters.map((_, i) => i + 1).filter((chapter) =>
    `${chapter} ${state?.chapters[chapter - 1]}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const research = async (event: FormEvent) => {
    event.preventDefault();
    if (!state || !question.trim()) return;
    setResearchBusy(true);
    setResearchError('');
    setAnswer('');
    setSavedAnswer(false);
    try {
      const result = await call<{ answer: string; reference: string }>('POST', '/api/ai/book-question', { bookId: state.book.id, question: question.trim(), kind });
      setAnswer(result.answer);
    } catch (reason) {
      setResearchError((reason as Error).message || 'Research could not be completed. Try again.');
    } finally {
      setResearchBusy(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <TopBar left={<IconLink href={link('/explore')} label="Explore"><ArrowLeft size={22} /></IconLink>} title={<span className="text-base font-semibold">{state?.book.title ?? 'Library'}</span>} />
      <main className="mx-auto max-w-4xl px-5 py-6 lg:py-10">
        {!id ? (
          <>
            <h1 className="font-serif text-3xl">Explore the library</h1>
            <p className="mt-2 text-subtle">Stories, essays, guides, and more. No account needed to read.</p>
            <LibraryCatalog />
          </>
        ) : error ? (
          <div role="alert" className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{error}</div>
        ) : !state ? (
          <div className="h-40 animate-pulse rounded-3xl bg-card" aria-label="Loading book" />
        ) : (
          <>
            <div className="overflow-hidden rounded-[28px] bg-card sm:flex">
              {state.book.coverUrl ? <img src={state.book.coverUrl} alt="" className="h-56 w-full object-cover sm:h-auto sm:w-52" /> : <div className="flex h-36 items-center justify-center bg-tonal text-accent sm:h-auto sm:w-52"><BookOpen size={48} /></div>}
              <div className="p-6 sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{state.book.category} · {state.chapters.length} chapters</p>
                <h1 className="mt-2 font-serif text-3xl font-semibold">{state.book.title}</h1>
                <p className="mt-2 text-subtle">by {state.book.author}</p>
                {state.book.description && <p className="mt-4 max-w-prose leading-relaxed text-subtle">{state.book.description}</p>}
                <a href={link(`/library/${state.book.id}/read/${listBookProgress().find((p) => p.bookId === state.book.id)?.chapter ?? 1}`)} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-on-accent">
                  <BookOpen size={18} /> {listBookProgress().some((p) => p.bookId === state.book.id) ? 'Continue reading' : 'Start reading'}
                </a>
              </div>
            </div>
            <section className="mt-8">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl">Chapters</h2>
                <label className="relative w-40">
                  <span className="sr-only">Search in chapters</span><Search size={16} className="absolute left-3 top-3 text-muted" />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a chapter" className="h-10 w-full rounded-full bg-card pl-9 pr-3 text-sm outline-none ring-accent focus:ring-2" />
                </label>
              </div>
              <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {filtered?.map((chapter) => (
                  <li key={chapter}><a href={link(`/library/${state.book.id}/read/${chapter}`)} className="block rounded-2xl bg-card p-4 hover:bg-tonal">
                    <span className="block font-semibold">Chapter {chapter}</span>
                    <span className="mt-1 line-clamp-2 block text-sm text-subtle">{state.chapters[chapter - 1]}</span>
                  </a></li>
                ))}
              </ol>
              {filtered?.length === 0 && <p className="mt-4 text-center text-sm text-subtle">No chapters match that search.</p>}
            </section>
            <section className="mt-8 rounded-3xl bg-card p-5 sm:p-6">
              <h2 className="font-serif text-2xl">Research this book</h2>
              <p className="mt-1 text-sm text-subtle">Answers use this book only, cite chapter numbers, and say when the book does not contain an answer.</p>
              <form onSubmit={(event) => void research(event)} className="mt-4 space-y-3">
                <div className="flex gap-2">
                  {(['question', 'guide'] as const).map((item) => <button key={item} type="button" onClick={() => setKind(item)} aria-pressed={kind === item} className={`rounded-full px-4 py-2 text-sm font-medium ${kind === item ? 'bg-tonal text-on-tonal' : 'bg-page text-subtle'}`}>{item === 'question' ? 'Ask a question' : 'Make a reading guide'}</button>)}
                </div>
                <label className="block"><span className="sr-only">{kind === 'guide' ? 'Guide topic' : 'Question about this book'}</span><textarea required rows={2} maxLength={500} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={kind === 'guide' ? 'What theme should this guide explore?' : 'What would you like to understand from this book?'} className="w-full resize-y rounded-2xl border-2 border-line bg-page p-3 text-base outline-none focus:border-accent" /></label>
                <button type="submit" disabled={researchBusy || !question.trim()} className="h-11 rounded-full bg-accent px-5 font-semibold text-on-accent disabled:opacity-60">{researchBusy ? 'Researching…' : kind === 'guide' ? 'Create guide' : 'Ask about this book'}</button>
              </form>
              {researchError && <p role="alert" className="mt-3 text-sm text-[#b3261e] dark:text-[#f2b8b5]">{researchError}</p>}
              {answer && <div className="mt-4 rounded-2xl bg-page p-4"><p className="whitespace-pre-wrap leading-relaxed">{answer}</p><button type="button" onClick={() => {
                if (!account.user) {
                  setShowAccountPrompt(true);
                  return;
                }
                saveAnswer({ title: kind === 'guide' ? `${state.book.title} reading guide` : question.trim(), prompt: question.trim(), answer, reference: state.book.title, kind: kind === 'guide' ? 'guide' : 'answer' });
                setSavedAnswer(true);
              }} disabled={savedAnswer} className="mt-3 rounded-full bg-tonal px-4 py-2 text-sm font-semibold text-on-tonal disabled:opacity-60">{savedAnswer ? 'Saved to My Books' : 'Save to My Books'}</button></div>}
              {showAccountPrompt && <AccountPrompt returnTo={id ? `/library/${id}` : '/library'} onClose={() => setShowAccountPrompt(false)} />}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function LibraryCatalog() {
  const [books, setBooks] = useState<LibraryBook[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  useEffect(() => {
    getLibraryBooks().then(setBooks, (reason) => setError((reason as Error).message));
  }, []);
  const categories = ['All', 'Bible', ...new Set((books ?? []).map((book) => book.category).filter((item) => item !== 'Bible'))];
  const shown = (books ?? []).filter((book) =>
    category !== 'Bible' && (category === 'All' || book.category === category) &&
    `${book.title} ${book.author} ${book.description} ${book.category}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <label className="relative mt-6 block"><span className="sr-only">Search all books</span><Search size={18} className="absolute left-4 top-4 text-muted" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, author, or topic" className={`${field} rounded-full bg-card pl-11`} />
      </label>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{categories.map((item) => <button key={item} onClick={() => setCategory(item)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${category === item ? 'bg-accent text-on-accent' : 'bg-card hover:bg-tonal'}`}>{item}</button>)}</div>
      {category === 'Bible' && <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{BOOKS.filter((book) => book.name.toLowerCase().includes(query.trim().toLowerCase())).map((book) => <li key={book.code}><a href={link(`/books/${book.code}`)} className="flex min-h-24 items-center gap-3 rounded-3xl bg-card p-4 hover:bg-tonal"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-tonal text-accent"><BookOpen size={20} /></span><span><span className="block font-serif text-lg font-semibold">{book.name}</span><span className="text-sm text-subtle">Bible · {book.testament === 'OT' ? 'Old Testament' : 'New Testament'}</span></span></a></li>)}</ul>}
      {!books && !error && <div className="mt-5 h-40 animate-pulse rounded-3xl bg-card" aria-label="Loading library" />}
      {error && <p role="alert" className="mt-5 rounded-3xl bg-card p-5 text-subtle">{error}</p>}
      {books?.length === 0 && category !== 'Bible' && <p className="mt-8 rounded-3xl bg-card p-8 text-center text-subtle">No books have been published yet.</p>}
      {books && shown.length > 0 && <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{shown.map((book) => <li key={book.id}><BookCard book={book} /></li>)}</ul>}
      {category !== 'Bible' && books?.length && shown.length === 0 && <p className="mt-8 rounded-3xl bg-card p-8 text-center text-subtle">No books match that search.</p>}
    </>
  );
}

export function LibraryReader({ id, chapter }: { id: string; chapter: number }) {
  const { textSize, theme } = usePrefs();
  const account = useAccount();
  const [state, setState] = useState<{ book: LibraryBook; chapters: string[] } | null>(null);
  const [error, setError] = useState('');
  const [showAccountPrompt, setShowAccountPrompt] = useState(false);
  const [progress, setProgress] = useState<BookProgress | null>(() => listBookProgress().find((item) => item.bookId === id) ?? null);
  const reader = useRef<HTMLElement>(null);
  const activeChapter = Math.max(1, chapter);
  const chapterText = state?.chapters[activeChapter - 1] ?? '';
  const isBookmarked = progress?.bookmarks.includes(activeChapter) ?? false;

  useEffect(() => {
    let live = true;
    getLibraryBook(id).then(
      (result) => live && setState(result),
      (reason) => live && setError((reason as Error).message || 'Could not open this chapter.'),
    );
    return () => { live = false; };
  }, [id]);

  useEffect(() => {
    if (!state || !chapterText) return;
    const saved = listBookProgress().find((item) => item.bookId === id);
    const item: BookProgress = {
      bookId: id,
      chapter: activeChapter,
      offset: saved?.chapter === activeChapter ? saved.offset : 0,
      bookmarks: saved?.bookmarks ?? [],
      updatedAt: Date.now(),
    };
    saveBookProgress(item);
    setProgress(item);
    if (item.offset) requestAnimationFrame(() => window.scrollTo({ top: item.offset, behavior: 'instant' }));
  }, [state, chapterText, id, activeChapter]);

  useEffect(() => {
    if (!state || !account.user) return;
    let live = true;
    call<{ items: BookProgress[] }>('GET', '/api/me/library').then(({ items }) => {
      if (!live) return;
      const local = listBookProgress();
      const merged = new Map(items.map((item) => [item.bookId, item]));
      for (const item of local) {
        if (!merged.has(item.bookId) || merged.get(item.bookId)!.updatedAt < item.updatedAt) merged.set(item.bookId, item);
      }
      const current = merged.get(id);
      if (current && current.updatedAt > (listBookProgress().find((item) => item.bookId === id)?.updatedAt ?? 0)) {
        saveBookProgress(current);
        setProgress(current);
      }
      void call('PUT', '/api/me/library', { items: [...merged.values()] });
    }).catch(() => undefined);
    return () => { live = false; };
  }, [account.user?.uid, state, id]);

  useEffect(() => {
    if (!chapterText) return;
    let timer: ReturnType<typeof setTimeout>;
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const next: BookProgress = { bookId: id, chapter: activeChapter, offset: Math.max(0, Math.round(window.scrollY)), bookmarks: listBookProgress().find((item) => item.bookId === id)?.bookmarks ?? [], updatedAt: Date.now() };
        saveBookProgress(next);
        setProgress(next);
        if (account.user) void call('PUT', '/api/me/library', { items: mergeProgress(next) }).catch(() => undefined);
      }, 400);
    };
    addEventListener('scroll', save, { passive: true });
    return () => { clearTimeout(timer); removeEventListener('scroll', save); };
  }, [chapterText, id, activeChapter, account.user?.uid]);

  const toggleBookmark = () => {
    if (!account.user) {
      setShowAccountPrompt(true);
      return;
    }
    const current = listBookProgress().find((item) => item.bookId === id);
    const bookmarks = current?.bookmarks ?? [];
    const next: BookProgress = { bookId: id, chapter: activeChapter, offset: Math.max(0, Math.round(window.scrollY)), bookmarks: isBookmarked ? bookmarks.filter((item) => item !== activeChapter) : [...bookmarks, activeChapter], updatedAt: Date.now() };
    saveBookProgress(next);
    setProgress(next);
    if (account.user) void call('PUT', '/api/me/library', { items: mergeProgress(next) }).catch(() => undefined);
  };

  if (error) return <div className="min-h-dvh"><TopBar left={<IconLink href={link('/library')} label="Library"><ArrowLeft size={22} /></IconLink>} title="Reader" /><main className="mx-auto max-w-2xl px-5 py-10"><p role="alert" className="rounded-3xl bg-card p-6 text-center text-subtle">{error}</p></main></div>;
  if (!state || !chapterText) return <div className="min-h-dvh"><TopBar left={<IconLink href={link('/library')} label="Library"><ArrowLeft size={22} /></IconLink>} title="Reader" /><main className="mx-auto max-w-2xl px-5 py-10"><div className="h-40 animate-pulse rounded-3xl bg-card" aria-label="Loading chapter" /></main></div>;

  return (
    <div className="min-h-dvh">
      <TopBar left={<IconLink href={link(`/library/${id}`)} label={state.book.title}><ArrowLeft size={22} /></IconLink>} title={<span className="truncate text-base font-semibold">{state.book.title} · {activeChapter}</span>} right={<button type="button" onClick={toggleBookmark} aria-pressed={isBookmarked} aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this chapter'} className={`flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal ${isBookmarked ? 'text-accent' : ''}`}><Bookmark size={20} fill={isBookmarked ? 'currentColor' : 'none'} /></button>} />
      <main ref={reader} className="mx-auto max-w-2xl px-5 py-8 sm:py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{state.book.author}</p>
        <h1 className="mt-2 font-serif text-3xl">{state.book.title}</h1>
        <h2 className="mt-7 font-serif text-2xl">Chapter {activeChapter}</h2>
        <article className="mt-5 whitespace-pre-wrap font-serif leading-[1.9] text-ink" style={{ fontSize: textSize === 'small' ? '1rem' : textSize === 'large' ? '1.35rem' : '1.15rem' }}>
          {chapterText}
        </article>
        {theme && <span className="sr-only">{theme} theme</span>}
        <nav aria-label="Chapter navigation" className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-5">
          {activeChapter > 1 ? <a href={link(`/library/${id}/read/${activeChapter - 1}`)} className="rounded-full bg-card px-5 py-3 text-sm font-medium hover:bg-tonal">Previous chapter</a> : <span />}
          <span className="text-xs text-muted">Chapter {activeChapter} of {state.chapters.length}</span>
          {activeChapter < state.chapters.length ? <a href={link(`/library/${id}/read/${activeChapter + 1}`)} className="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-on-accent">Next chapter</a> : <span />}
        </nav>
        {isBookmarked && <p role="status" className="mt-3 flex items-center justify-center gap-1 text-sm text-accent"><Check size={15} /> Bookmark saved</p>}
      </main>
      {showAccountPrompt && <AccountPrompt returnTo={`/library/${id}/read/${activeChapter}`} onClose={() => setShowAccountPrompt(false)} />}
    </div>
  );
}

function AccountPrompt({ returnTo, onClose }: { returnTo: string; onClose: () => void }) {
  const query = `?return=${encodeURIComponent(returnTo)}`;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="presentation" onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="save-account-heading" className="w-full max-w-sm rounded-3xl bg-page p-6 shadow-2xl">
        <h2 id="save-account-heading" className="font-serif text-2xl">Keep your saved books</h2>
        <p className="mt-2 text-sm text-subtle">Create an account or sign in to sync bookmarks and saved research across your devices.</p>
        <a href={link(`/signup${query}`)} className="mt-5 flex h-11 items-center justify-center rounded-full bg-accent px-5 font-semibold text-on-accent">Create account</a>
        <a href={link(`/signin${query}`)} className="mt-2 flex h-11 items-center justify-center rounded-full bg-tonal px-5 text-sm font-semibold text-on-tonal">Sign in</a>
        <button type="button" onClick={onClose} className="mt-3 w-full py-2 text-sm text-subtle">Not now</button>
      </section>
    </div>
  );
}

function mergeProgress(next: BookProgress): BookProgress[] {
  const items = listBookProgress().filter((item) => item.bookId !== next.bookId);
  return [next, ...items];
}

interface BookForm {
  title: string;
  author: string;
  description: string;
  category: string;
  coverUrl: string;
  status: 'draft' | 'published';
  featured: boolean;
  chapters: string[];
}

const emptyBook: BookForm = { title: '', author: '', description: '', category: 'General', coverUrl: '', status: 'draft', featured: false, chapters: [''] };

function parseTextFile(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  const matches = [...normalized.matchAll(/^\s*(?:chapter\s+\d+(?:\s*[:.-].*)?|#{1,2}\s+.+)\s*$/gim)];
  if (matches.length < 2) return [normalized];
  const chapters: string[] = [];
  for (let index = 0; index < matches.length; index++) {
    const start = matches[index].index! + matches[index][0].length;
    const end = matches[index + 1]?.index ?? normalized.length;
    const chapter = normalized.slice(start, end).trim();
    if (chapter) chapters.push(chapter);
  }
  return chapters.length ? chapters : [normalized];
}

export function BookAdminManager() {
  const [books, setBooks] = useState<LibraryBook[] | null>(null);
  const [form, setForm] = useState<BookForm>(emptyBook);
  const [editing, setEditing] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fileName, setFileName] = useState('');
  const [importStatus, setImportStatus] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const refresh = () => getAdminBooks().then(setBooks, (reason) => setError((reason as Error).message));
  useEffect(() => { void refresh(); }, []);

  const fileChanged = async (file?: File) => {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['txt', 'pdf', 'epub'].includes(extension ?? '')) {
      setError('Choose a .txt, .pdf or .epub book file.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('Choose a book file smaller than 25 MB.');
      return;
    }
    try {
      setBusy(true);
      setError('');
      setImportStatus(extension === 'pdf' ? 'Loading the PDF reader…' : extension === 'epub' ? 'Opening EPUB and reading book metadata…' : 'Reading text file…');
      let imported: ImportedBook;
      if (extension === 'txt') {
        if (file.type && file.type !== 'text/plain') throw new Error('This file is not a plain text document.');
        const text = await file.text();
        if (!text.trim()) throw new Error('That file does not contain readable text.');
        imported = {
          title: file.name.replace(/\.txt$/i, '').replace(/[_-]+/g, ' '),
          author: '',
          description: '',
          coverUrl: '',
          chapters: parseTextFile(text),
        };
      } else if (extension === 'epub') {
        if (file.type && !['application/epub+zip', 'application/octet-stream'].includes(file.type)) throw new Error('This file is not an EPUB book.');
        imported = await importEpub(file);
      } else {
        if (file.type && file.type !== 'application/pdf') throw new Error('This file is not a PDF document.');
        const signature = new TextDecoder().decode((await file.slice(0, 5).arrayBuffer()));
        if (signature !== '%PDF-') throw new Error('This file is not a valid PDF document.');
        imported = await importPdf(file, (page, total) => setImportStatus(`Reading PDF pages ${page} of ${total}…`));
      }
      const total = imported.chapters.reduce((sum, chapter) => sum + chapter.length, 0);
      if (!imported.chapters.length || imported.chapters.length > 500) throw new Error('Books must contain between 1 and 500 chapters.');
      if (imported.chapters.some((chapter) => chapter.length > 40_000)) throw new Error('A chapter is over 40,000 characters. Split it into shorter chapters before importing.');
      if (total > 1_500_000) throw new Error('This book contains more than 1.5 MB of text. Shorten or split it before importing.');
      setForm((old) => ({
        ...old,
        title: imported.title || old.title,
        author: imported.author || old.author,
        description: imported.description || old.description,
        coverUrl: imported.coverUrl || old.coverUrl,
        chapters: imported.chapters,
      }));
      setFileName(file.name);
      setImportStatus(`Imported ${imported.chapters.length} chapters${imported.coverUrl ? ' and cover' : ''}. Review and edit before saving.`);
    } catch (reason) {
      setError((reason as Error).message || 'Could not read that file.');
      setImportStatus('');
    } finally {
      setBusy(false);
    }
  };

  const edit = async (book: LibraryBook) => {
    setBusy(true);
    setError('');
    try {
      const full = await getAdminBook(book.id);
      setEditing(book.id);
      setForm({ title: full.title, author: full.author, description: full.description, category: full.category, coverUrl: full.coverUrl, status: full.status, featured: full.featured, chapters: full.chapters ?? [''] });
      setFileName('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    setUploadProgress(0);
    try {
      const chapters = form.chapters.map((chapter) => chapter.trim()).filter(Boolean);
      if (!chapters.length) throw new Error('Add at least one chapter before saving this book.');
      await saveAdminBook({ ...form, chapters }, editing || undefined, (loaded, total) => setUploadProgress(total ? Math.round(loaded * 100 / total) : 0));
      setForm(emptyBook);
      setEditing('');
      setFileName('');
      setImportStatus('');
      setNotice(editing ? 'Book changes saved.' : 'Book saved to the library.');
      await refresh();
    } catch (reason) {
      setError((reason as Error).message || 'Could not save this book.');
    } finally {
      setBusy(false);
      setUploadProgress(null);
    }
  };

  const remove = async (book: LibraryBook) => {
    if (!confirm(`Delete “${book.title}”? This cannot be undone.`)) return;
    try {
      await deleteAdminBook(book.id);
      setBooks((items) => items?.filter((item) => item.id !== book.id) ?? null);
      if (editing === book.id) { setEditing(''); setForm(emptyBook); }
      setNotice(`${book.title} deleted.`);
    } catch (reason) { setError((reason as Error).message); }
  };

  return (
    <section className="mb-10 rounded-3xl bg-card p-5 sm:p-6">
      <h2 className="font-serif text-2xl">Book library</h2>
      <p className="mt-1 text-sm text-subtle">Import a TXT, EPUB or PDF book, review its metadata and chapters, then publish it when ready.</p>
      <form className="mt-5 space-y-4" onSubmit={submit}>
        <label className="block text-sm font-medium">Book file (up to 25 MB)
          <input type="file" accept=".txt,.epub,.pdf,text/plain,application/pdf,application/epub+zip" disabled={busy} onChange={(event) => { void fileChanged(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} className="mt-2 block w-full text-sm text-subtle file:mr-3 file:rounded-full file:border-0 file:bg-tonal file:px-4 file:py-2 file:font-semibold file:text-on-tonal" />
          {fileName && <span className="mt-1 block text-xs text-muted">Loaded: {fileName}</span>}
          {importStatus && <span role="status" className="mt-1 block text-xs text-accent">{importStatus}</span>}
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">Title<input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={`${field} mt-1`} /></label>
          <label className="block text-sm font-medium">Author<input required maxLength={120} value={form.author} onChange={(event) => setForm({ ...form, author: event.target.value })} className={`${field} mt-1`} /></label>
          <label className="block text-sm font-medium">Category<input maxLength={50} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className={`${field} mt-1`} /></label>
          <label className="block text-sm font-medium">Cover image URL or imported cover<input type="text" maxLength={550_000} value={form.coverUrl} onChange={(event) => setForm({ ...form, coverUrl: event.target.value })} className={`${field} mt-1`} /></label>
        </div>
        <label className="block text-sm font-medium">Description<textarea rows={3} maxLength={1200} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded-2xl border-2 border-line bg-page p-3 text-base outline-none focus:border-accent" /></label>
        <div>
          <div className="mb-2 flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Chapters ({form.chapters.length})</h3><button type="button" onClick={() => setForm({ ...form, chapters: [...form.chapters, ''] })} className="rounded-full bg-tonal px-4 py-2 text-sm font-medium text-on-tonal">Add chapter</button></div>
          <ol className="space-y-3">{form.chapters.map((chapter, index) => <li key={index}><label className="block text-xs font-semibold uppercase tracking-wider text-muted">Chapter {index + 1}<textarea rows={4} maxLength={40_000} value={chapter} onChange={(event) => setForm({ ...form, chapters: form.chapters.map((item, i) => i === index ? event.target.value : item) })} className="mt-1 w-full rounded-2xl border-2 border-line bg-page p-3 text-base font-normal text-ink outline-none focus:border-accent" /></label></li>)}</ol>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} /> Feature this book</label>
          <label className="flex items-center gap-2 text-sm"><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as BookForm['status'] })} className="h-10 rounded-xl bg-page px-3"><option value="draft">Draft</option><option value="published">Published</option></select></label>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        {notice && <p role="status" className="text-sm font-medium text-accent">{notice}</p>}
        {uploadProgress !== null && <label className="block text-sm text-subtle">Saving book · {uploadProgress}%<progress aria-label="Book upload progress" value={uploadProgress} max={100} className="mt-1 block h-2 w-full accent-[var(--accent)]" /></label>}
        <div className="flex flex-wrap gap-2"><button disabled={busy} type="submit" className="h-11 rounded-full bg-accent px-5 font-semibold text-on-accent disabled:opacity-60">{busy ? 'Saving…' : editing ? 'Save book' : 'Add book'}</button>{editing && <button type="button" onClick={() => { setForm(emptyBook); setEditing(''); }} className="h-11 rounded-full bg-tonal px-5 text-sm font-medium text-on-tonal">Cancel edit</button>}</div>
      </form>
      <div className="mt-8 border-t border-line pt-5">
        <h3 className="text-lg font-semibold">All books</h3>
        {!books && <div className="mt-3 h-14 animate-pulse rounded-2xl bg-page" aria-label="Loading admin books" />}
        {books?.length === 0 && <p className="mt-3 text-sm text-subtle">No books yet. Add the first one above.</p>}
        <ul className="mt-3 divide-y divide-line">{books?.map((book) => <li key={book.id} className="flex items-center gap-3 py-3">
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{book.title}</span><span className="block text-xs text-muted">{book.author} · {book.status} · {book.chapterCount} chapters</span></span>
          <button type="button" disabled={busy} onClick={() => void edit(book)} className="rounded-full bg-tonal px-4 py-2 text-sm font-medium text-on-tonal">Edit</button>
          <button type="button" onClick={() => void remove(book)} className="rounded-full px-3 py-2 text-sm font-medium text-[#b3261e]">Delete</button>
        </li>)}</ul>
      </div>
    </section>
  );
}

