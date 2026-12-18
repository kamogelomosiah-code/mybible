import { ArrowRight, BookOpen, BookOpenCheck, CalendarCheck, Settings as Gear, Share2, Users, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BookGrid } from '../components/BookGrid.tsx';
import { CommunityFeed } from '../components/Community.tsx';
import { ActivePlanCard } from '../components/PlanParts.tsx';
import { PlansTab } from '../components/PlansTab.tsx';
import { ShareSheet } from '../components/ShareSheet.tsx';
import { TranslationChip } from '../components/TranslationPicker.tsx';
import { ExplainSheet } from '../components/VerseActions.tsx';
import { APP_NAME } from '../config.ts';
import { refName } from '../data/books.ts';
import { VERSE_OF_DAY } from '../data/verseOfDay.ts';
import { getVerseOfDay, greeting, pickForDay } from '../lib/daily.ts';
import { loadBook } from '../lib/bible.ts';
import { useAiAvailable } from '../lib/ai.ts';
import { activePlans } from '../lib/planApi.ts';
import { usePlans } from '../lib/planProgress.ts';
import { usePlace } from '../lib/place.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link, readPath } from '../lib/router.ts';

/**
 * Home: greeting and verse of the day, then the Bible itself (translation and books). Tapping a book opens it.
 * A plain page: on a phone everything is one column; on a wide screen the greeting and verse stay on the left
 * while the books (or the community) fill the right.
 */
export function Home({ tab }: { tab: 'read' | 'plans' | 'community' }) {
  const prefs = usePrefs();
  const ai = useAiAvailable();
  const place = usePlace();
  const plan = activePlans(usePlans().items)[0];
  const [sharing, setSharing] = useState(false);
  const [now] = useState(() => new Date());
  const [daily, setDaily] = useState(() => ({ verse: pickForDay(VERSE_OF_DAY, now), unavailable: false }));
  const [dailyContext, setDailyContext] = useState('');
  const [explainingVerse, setExplainingVerse] = useState(false);
  const [loadingContext, setLoadingContext] = useState(false);
  const [contextError, setContextError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getVerseOfDay(controller.signal).then(
      (verse) => setDaily({ verse, unavailable: false }),
      (error: Error) => {
        if (error.name !== 'AbortError') setDaily((current) => ({ ...current, unavailable: true }));
      },
    );
    return () => controller.abort();
  }, []);
  const verse = daily.verse;
  const reference = `${refName(verse.book)} ${verse.chapter}:${verse.verse}`;
  const explainVerse = async () => {
    setLoadingContext(true);
    setContextError('');
    try {
      const book = await loadBook('BSB', verse.book);
      setDailyContext(book[verse.chapter - 1]?.filter(Boolean).join(' ') ?? verse.text);
      setExplainingVerse(true);
    } catch {
      setContextError('The chapter context could not be loaded. Try again in a moment.');
    } finally {
      setLoadingContext(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-10 lg:pt-6">
        <a href={link('/')} className="-ml-1 flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-[15px] font-semibold">
          <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="h-8 w-8 rounded-lg" />
          {APP_NAME}
        </a>
        <div className="-mr-2 flex items-center gap-1">
          <a href={link('/settings')} aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal">
            <Gear size={21} />
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:px-10">
        <aside className="pt-5 lg:sticky lg:top-0 lg:self-start lg:pt-12">
          <h1 className="text-[1.9rem] font-semibold leading-tight tracking-tight sm:text-4xl">{greeting(now, prefs.name)}</h1>

          <figure className="mt-5 rounded-[28px] bg-card p-5 min-[380px]:p-6 sm:p-7">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-accent">
              Verse of the day
            </p>
            {daily.unavailable && <p className="mb-3 text-xs text-subtle">Showing the scheduled verse; today’s update isn’t available.</p>}
            <blockquote className="font-serif text-xl leading-relaxed sm:text-[1.4rem]">{verse.text}</blockquote>
            <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="text-sm font-semibold text-subtle">{reference}</span>
              <span className="-mr-2 flex items-center">
                {ai && (
                  <button
                    onClick={() => void explainVerse()}
                    disabled={loadingContext}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal disabled:opacity-60"
                  >
                    <BookOpenCheck size={15} /> {loadingContext ? 'Loading…' : 'Meaning'}
                  </button>
                )}
                <button
                  onClick={() => setSharing(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal"
                >
                  <Share2 size={15} /> Share
                </button>
                <a
                  href={link(readPath(verse.book, verse.chapter, verse.verse))}
                  className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal"
                >
                  Read <ArrowRight size={15} />
                </a>
              </span>
            </figcaption>
            {contextError && <p role="status" className="mt-2 text-sm text-subtle">{contextError}</p>}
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

          {plan && (
            <div className="mt-4">
              <ActivePlanCard {...plan} />
            </div>
          )}
        </aside>

        <main className="pt-8 lg:pt-12">
          <nav aria-label="Home sections" className="mb-6 grid grid-cols-2 gap-1 rounded-full bg-card p-1 sm:grid-cols-4">
            {(
              [
                ['read', link('/'), 'Read', BookOpen],
                ['plans', link('/plans'), 'Plans', CalendarCheck],
                ['community', link('/community'), 'Community', Users],
                ['tools', link('/tools/'), 'Tools', Wrench],
              ] as const
            ).map(([id, href, label, Icon]) => (
              <a
                key={id}
                href={href}
                aria-current={tab === id ? 'page' : undefined}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-1 text-[13px] font-medium transition-colors min-[360px]:text-[14px] min-[400px]:text-[15px] sm:gap-2 ${
                  tab === id ? 'bg-tonal text-on-tonal shadow-sm' : 'text-subtle hover:bg-tonal/60'
                }`}
              >
                <Icon size={17} className="hidden shrink-0 min-[400px]:block" />
                <span className="truncate">{label}</span>
              </a>
            ))}
          </nav>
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
      {explainingVerse && (
        <ExplainSheet
          reference={reference}
          text={verse.text}
          context={dailyContext}
          translation="BSB"
          onClose={() => setExplainingVerse(false)}
        />
      )}
    </div>
  );
}
