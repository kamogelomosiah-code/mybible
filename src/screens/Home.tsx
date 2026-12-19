import { ArrowRight, Bookmark, BookOpen, LibraryBig, Quote, Search, Settings as Gear, Share2, Sparkles } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { BookGrid } from '../components/BookGrid.tsx';
import { CommunityFeed } from '../components/Community.tsx';
import { ActivePlanCard } from '../components/PlanParts.tsx';
import { PlansTab } from '../components/PlansTab.tsx';
import { ShareSheet } from '../components/ShareSheet.tsx';
import { TranslationChip } from '../components/TranslationPicker.tsx';
import { APP_NAME } from '../config.ts';
import { refName } from '../data/books.ts';
import { VERSE_OF_DAY } from '../data/verseOfDay.ts';
import { greeting, pickForDay, tidyVerse } from '../lib/daily.ts';
import { activePlans } from '../lib/planApi.ts';
import { usePlans } from '../lib/planProgress.ts';
import { usePlace } from '../lib/place.ts';
import { usePrefs } from '../lib/prefs.ts';
import { parseBookmark } from '../lib/bookmarkRef.ts';
import { defaultSiteIcon, useSiteIcon } from '../lib/siteIcon.ts';
import { link, navigate, readPath } from '../lib/router.ts';

/**
 * Home: greeting and verse of the day, then the Bible itself (translation and books). Tapping a book opens it.
 * A plain page: on a phone everything is one column; on a wide screen the greeting and verse stay on the left
 * while the books (or the community) fill the right.
 */
export function Home({ tab }: { tab: 'read' | 'plans' | 'community' }) {
  const prefs = usePrefs();
  const siteIcon = useSiteIcon();
  const mark = parseBookmark(prefs.bookmark ?? '');
  const place = usePlace();
  const plan = activePlans(usePlans().items)[0];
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
          <h1 className="text-[1.9rem] font-semibold leading-tight tracking-tight sm:text-4xl">{greeting(now, prefs.name)}</h1>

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

          <figure className="relative mt-5 overflow-hidden rounded-[32px] bg-gradient-to-br from-tonal via-card to-card p-7 shadow-sm ring-1 ring-line sm:p-9">
            <Quote aria-hidden size={92} strokeWidth={1.5} className="pointer-events-none absolute -right-2 -top-2 rotate-180 text-accent opacity-[0.13]" />
            <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-accent">Verse of the day</p>
            <p className="relative mt-1 text-xs text-subtle">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <blockquote className="relative mt-5 font-serif text-[1.55rem] leading-[1.45] sm:text-[1.85rem]">{tidyVerse(verse.text)}</blockquote>
            <div aria-hidden className="relative mt-6 h-1 w-12 rounded-full bg-accent" />
            <figcaption className="relative mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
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
          </figure>

          {place && (
            <a
              href={link(readPath(place.book, place.chapter, place.verse))}
              className="mt-4 flex items-center gap-4 rounded-[28px] bg-accent px-6 py-4 text-on-accent shadow-sm transition hover:shadow-md active:scale-[0.99]"
            >
              <BookOpen size={22} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">Continue reading</span>
                <span className="block text-sm opacity-85">
                  {refName(place.book)} {place.chapter}:{place.verse}
                </span>
              </span>
              <ArrowRight size={18} className="shrink-0 opacity-80" />
            </a>
          )}

          {mark && (
            <a
              href={link(readPath(mark.book, mark.chapter, mark.verse))}
              className="mt-3 flex items-center gap-4 rounded-[28px] bg-card px-6 py-3.5 transition hover:bg-tonal/60 active:scale-[0.99]"
            >
              <Bookmark size={20} fill="currentColor" className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Your bookmark</span>
                <span className="block text-sm text-subtle">
                  {refName(mark.book)} {mark.chapter}
                  {mark.verse ? `:${mark.verse}` : ''}
                </span>
              </span>
              <ArrowRight size={18} className="shrink-0 text-muted" />
            </a>
          )}

          {plan && (
            <div className="mt-4">
              <ActivePlanCard {...plan} />
            </div>
          )}
        </aside>

        <main className="pt-8 lg:pt-12">
          {tab === 'community' ? (
            <CommunityFeed />
          ) : tab === 'plans' ? (
            <PlansTab />
          ) : (
            <>
              <section className="mb-7" aria-labelledby="bible-tools-heading">
                <div className="mb-3 flex items-center justify-between">
                  <h2 id="bible-tools-heading" className="text-xl font-semibold">Bible tools</h2>
                  <span className="text-xs font-medium text-subtle">Made to help you grow</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <a href={link('/ask')} className="group flex min-h-28 items-start gap-4 rounded-[24px] bg-card p-5 transition hover:bg-tonal/60 active:scale-[0.99]">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tonal text-accent">
                      <Sparkles size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">Ask the Bible</span>
                      <span className="mt-1 block text-sm leading-relaxed text-subtle">Get thoughtful answers or create a reading guide.</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent">
                        Open tool <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </span>
                  </a>
                  <a href={link('/my-books')} className="group flex min-h-28 items-start gap-4 rounded-[24px] bg-card p-5 transition hover:bg-tonal/60 active:scale-[0.99]">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tonal text-accent">
                      <LibraryBig size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">My Books</span>
                      <span className="mt-1 block text-sm leading-relaxed text-subtle">Revisit Bible answers and guides you saved.</span>
                      <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent">
                        View library <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </span>
                  </a>
                </div>
              </section>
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
