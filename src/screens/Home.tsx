import { ArrowRight, Expand, LibraryBig, Minimize, Quote, Search, Settings as Gear, Share2, ShieldCheck } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { BookGrid } from '../components/BookGrid.tsx';
import { LibraryBrowse } from './Library.tsx';
import { CommunityFeed } from '../components/Community.tsx';
import { PlansTab } from '../components/PlansTab.tsx';
import { ShareSheet } from '../components/ShareSheet.tsx';
import { TranslationChip } from '../components/TranslationPicker.tsx';
import { APP_NAME } from '../config.ts';
import { refName } from '../data/books.ts';
import { VERSE_OF_DAY } from '../data/verseOfDay.ts';
import { greeting, pickForDay, tidyVerse } from '../lib/daily.ts';
import { usePrefs } from '../lib/prefs.ts';
import { defaultSiteIcon, useSiteIcon } from '../lib/siteIcon.ts';
import { link, navigate, readPath } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';
import { useMe } from '../lib/me.ts';

function FullscreenButton() {
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const toggle = async () => {
    setError('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else setError('Full screen is not supported here. On iPhone, add this app to your Home Screen to open it standalone.');
    } catch {
      setError('Full screen could not be started in this browser.');
    }
  };

  return (
    <span className="relative">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={fullscreen ? 'Exit full screen' : 'Enter full screen'}
        title={fullscreen ? 'Exit full screen' : 'Enter full screen'}
        className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal"
      >
        {fullscreen ? <Minimize size={20} /> : <Expand size={20} />}
      </button>
      {error && <span role="status" className="absolute right-0 top-full z-10 mt-2 w-64 rounded-xl bg-card p-3 text-xs shadow-lg ring-1 ring-line">{error}</span>}
    </span>
  );
}

/**
 * Home: greeting and verse of the day, then the Bible itself (translation and books). Tapping a book opens it.
 * A plain page: on a phone everything is one column; on a wide screen the greeting and verse stay on the left
 * while the books (or the community) fill the right.
 */
export function Home({ tab }: { tab: 'read' | 'plans' | 'community' }) {
  const prefs = usePrefs();
  const account = useAccount();
  const me = useMe();
  const siteIcon = useSiteIcon();
  const [sharing, setSharing] = useState(false);
  const [question, setQuestion] = useState('');
  const questionRef = useRef<HTMLTextAreaElement>(null);
  const [now] = useState(() => new Date());
  const verse = pickForDay(VERSE_OF_DAY, now);
  const reference = `${refName(verse.book)} ${verse.chapter}:${verse.verse}`;

  useLayoutEffect(() => {
    const textarea = questionRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [question]);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-10 lg:pt-6">
        <a href={link('/')} className="-ml-1 flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-[15px] font-semibold">
          <img src={siteIcon.dataUrl || defaultSiteIcon()} alt="" className="h-8 w-8 rounded-lg object-cover" />
          {APP_NAME}
        </a>
        <div className="-mr-2 flex items-center gap-1">
          <FullscreenButton />
          {me?.admin && (
            <a href={link('/admin')} aria-label="Admin dashboard" title="Admin dashboard" className="flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal">
              <ShieldCheck size={19} /> Admin
            </a>
          )}
          <a href={link('/my-books')} aria-label="My Books" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal">
            <LibraryBig size={20} />
          </a>
          <a href={link('/settings')} aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal">
            <Gear size={21} />
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:px-10">
        <aside className="pt-6 lg:sticky lg:top-0 lg:self-start lg:pt-12">
          {tab === 'read' && <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{greeting(now, prefs.name)}</h1>}

          {account.ready && account.available && !account.user && (
            <section className="mt-4 rounded-3xl bg-card p-4" aria-label="Account">
              <p className="font-semibold">Keep your reading in sync</p>
              <p className="mt-1 text-sm text-subtle">Save your place and bookmarks across devices. You can keep reading without an account.</p>
              <div className="mt-3 flex gap-2">
                <a href={link('/signup')} className="inline-flex h-10 items-center justify-center rounded-full bg-accent px-4 text-sm font-semibold text-on-accent">Create account</a>
                <a href={link('/signin')} className="inline-flex h-10 items-center justify-center rounded-full bg-tonal px-4 text-sm font-semibold text-on-tonal">Sign in</a>
              </div>
            </section>
          )}

          <section className="mt-5 rounded-[24px] bg-card p-4 sm:p-5" aria-labelledby="ask-home-heading">
            <h2 id="ask-home-heading" className="text-base font-semibold">Ask My Bible</h2>
            <form
              className="mt-3 flex items-start gap-2"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                const text = question.trim();
                if (text) navigate(`/ask?q=${encodeURIComponent(text)}`);
              }}
            >
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Ask a question about the Bible</span>
                <Search size={18} className="pointer-events-none absolute left-4 top-4 text-muted" aria-hidden />
                <textarea
                  ref={questionRef}
                  rows={1}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="What would you like to understand?"
                  className="min-h-12 w-full resize-none overflow-hidden rounded-2xl bg-page py-3 pl-11 pr-4 text-base leading-6 outline-none ring-accent transition focus:ring-2"
                />
              </label>
              <button
                type="submit"
                disabled={!question.trim()}
                aria-label="Ask My Bible"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent disabled:opacity-50"
              >
                <ArrowRight size={19} />
              </button>
            </form>
          </section>

          {tab === 'read' && <figure className="relative mt-5 overflow-hidden rounded-[28px] bg-gradient-to-br from-tonal via-card to-card p-5 shadow-sm ring-1 ring-line sm:p-6">
            <Quote aria-hidden size={64} strokeWidth={1.5} className="pointer-events-none absolute -right-2 -top-2 rotate-180 text-accent opacity-[0.13]" />
            <p className="relative text-xs font-semibold uppercase tracking-[0.16em] text-accent">Verse of the day</p>
            <p className="relative mt-1 text-xs text-subtle">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <blockquote className="relative mt-3 font-serif text-xl leading-[1.45] sm:text-2xl">{tidyVerse(verse.text)}</blockquote>
            <div aria-hidden className="relative mt-4 h-1 w-10 rounded-full bg-accent" />
            <figcaption className="relative mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <span className="text-base font-semibold">{reference}</span>
              <span className="-mr-2 flex items-center">
                <button
                  onClick={() => setSharing(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-accent hover:bg-tonal"
                >
                  <Share2 size={16} /> Share
                </button>
                <a
                  href={link(readPath(verse.book, verse.chapter, verse.verse))}
                  className="inline-flex h-10 items-center gap-1 rounded-full bg-accent px-4 text-sm font-medium text-on-accent hover:brightness-110"
                >
                  Read <ArrowRight size={16} />
                </a>
              </span>
            </figcaption>
          </figure>}

        </aside>

        <main className="pt-8 lg:pt-12">
          {tab === 'read' && <LibraryBrowse />}
          {tab === 'community' ? (
            <CommunityFeed />
          ) : tab === 'plans' ? (
            <PlansTab />
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">The Bible</h2>
                <TranslationChip />
              </div>
              <BookGrid />
            </>
          )}
        </main>
      </div>
      {sharing && (
        <ShareSheet
          book={verse.book}
          chapter={verse.chapter}
          verses={[verse.verse]}
          reference={reference}
          text={verse.text}
          translation="BSB"
          label="Verse of the day"
          onClose={() => setSharing(false)}
          onPosted={() => setSharing(false)}
        />
      )}
    </div>
  );
}
