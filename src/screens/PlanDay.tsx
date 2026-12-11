import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronLeft, ChevronRight, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ChapterIllustration } from '../components/ChapterIllustration.tsx';
import { GuideBody, GuideLoading } from '../components/Guide.tsx';
import { HowToRead } from '../components/HowToRead.tsx';
import { ShareSheet } from '../components/ShareSheet.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { refName } from '../data/books.ts';
import { loadBook, type BookText } from '../lib/bible.ts';
import { markStarted } from '../lib/chapterIntro.ts';
import { readingMinutes, useGuide, useGuidesAvailable } from '../lib/guide.ts';
import { dayLabel, readingLabel, type Reading } from '../lib/plan.ts';
import { usePlan } from '../lib/planApi.ts';
import { setDayDone, usePlans } from '../lib/planProgress.ts';
import { usePrefs } from '../lib/prefs.ts';
import { tidyVerse } from '../lib/daily.ts';
import { buildHowToRead, pickKeyVerse, versesOf } from '../lib/readingPlan.ts';
import { link, navigate, planDayPath, planPath, readPath } from '../lib/router.ts';
import { applySeo } from '../lib/seo.ts';
import { pickScene } from '../lib/scene.ts';

/** The words of one book in the reader's translation (for the key verses), or null while they load. */
function useBookText(book: string): BookText | null {
  const { translation } = usePrefs();
  const [text, setText] = useState<{ key: string; text: BookText } | null>(null);
  const key = `${translation}/${book}`;
  useEffect(() => {
    let live = true;
    loadBook(translation, book).then(
      (t) => live && setText({ key, text: t }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [key, translation, book]);
  return text?.key === key ? text.text : null;
}

/** One passage of the day, kept short: a picture of the chapter, its key verse, a folded plan for reading it, then the way into the text. */
function ReadingGuide({ reading, showTitle, guides, onRead }: { reading: Reading; showTitle: boolean; guides: boolean | null; onRead: (r: Reading) => void }) {
  const { translation } = usePrefs();
  const guide = useGuide(reading.book, reading.chapter, reading.from, reading.to, guides === true);
  const text = useBookText(reading.book);
  const verses = text?.[reading.chapter - 1];
  const label = readingLabel(reading);
  const [sharing, setSharing] = useState(false);

  const inRange = useMemo(() => versesOf(verses, reading.from, reading.to), [verses, reading.from, reading.to]);
  const how = useMemo(() => buildHowToRead(reading.book, inRange), [reading.book, inRange]);
  // The guide's own pick of key verse when it has one, otherwise the first complete thought of the passage.
  const key = useMemo(() => {
    const picked = guide.guide?.keyVerses.map((k) => k.verse).find((n) => inRange.some((v) => v.verse === n));
    return inRange.find((v) => v.verse === picked) ?? pickKeyVerse(inRange);
  }, [guide.guide, inRange]);
  const reference = key ? `${refName(reading.book)} ${reading.chapter}:${key.verse}` : '';
  const scene = pickScene(reading.book, reading.chapter, verses);

  return (
    <section className="mt-5 overflow-hidden rounded-[28px] bg-card">
      <ChapterIllustration scene={scene} className="h-32 sm:h-44" />
      <div className="space-y-3 p-5">
        {showTitle && <h2 className="font-serif text-xl">{label}</h2>}
        {key && (
          <figure>
            <blockquote className="line-clamp-4 font-serif text-[17px] leading-relaxed">{tidyVerse(key.text)}</blockquote>
            <figcaption className="mt-1 flex items-center justify-between text-sm">
              <span className="font-semibold text-subtle">{reference}</span>
              <button onClick={() => setSharing(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-medium text-accent hover:bg-tonal">
                <Share2 size={15} /> Share
              </button>
            </figcaption>
          </figure>
        )}
        {how && (
          <HowToRead
            plan={how}
            chapter={reading.chapter}
            partHref={(v) => link(readPath(reading.book, reading.chapter, v))}
            onOpen={() => markStarted({ book: reading.book, chapter: reading.chapter })}
          />
        )}
        {guides !== false && (guide.guide || !guide.error) && (
          <details className="group rounded-2xl bg-page">
            <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-[15px] font-semibold marker:hidden">
              Guide to this passage
              <ChevronDown size={18} className="ml-auto shrink-0 text-muted transition group-open:rotate-180" aria-hidden />
            </summary>
            <div className="px-4 pb-4">
              {guide.guide ? (
                <GuideBody
                  guide={guide.guide}
                  verseText={(v) => verses?.[v - 1] || undefined}
                  verseHref={(v) => link(readPath(reading.book, reading.chapter, v))}
                  minutes={verses ? readingMinutes(verses.slice((reading.from ?? 1) - 1, reading.to ?? verses.length)) : undefined}
                  onOpenVerse={() => markStarted({ book: reading.book, chapter: reading.chapter })}
                />
              ) : (
                <GuideLoading>Preparing a guide to {label}…</GuideLoading>
              )}
            </div>
          </details>
        )}
        <button
          onClick={() => onRead(reading)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-medium text-on-accent shadow-sm transition hover:brightness-110 active:scale-[0.98]"
        >
          Read {label} <ArrowRight size={18} />
        </button>
      </div>
      {sharing && key && (
        <ShareSheet
          book={reading.book}
          chapter={reading.chapter}
          verses={[key.verse]}
          reference={reference}
          text={key.text}
          translation={translation}
          label={label}
          onClose={() => setSharing(false)}
          onPosted={() => setSharing(false)}
        />
      )}
    </section>
  );
}

/** A day of a reading plan: what the day is about, a guide to each passage, then the reading itself. */
export function PlanDay({ id, day }: { id: string; day: number }) {
  const { plan, error } = usePlan(id);
  const progress = usePlans().items[id];
  const guides = useGuidesAvailable();
  const { translation } = usePrefs();

  const readings = plan?.days[day - 1];
  const title = plan?.dayTitles?.[day - 1];
  useEffect(() => {
    if (plan && readings) applySeo({ title: `${plan.title}, day ${day}: ${title ?? dayLabel(readings)} – ${APP_NAME}`, path: `plans/${id}/day/${day}/`, noindex: true });
  }, [plan, readings, title, id, day]);

  const top = (
    <TopBar
      left={
        <IconLink href={link(planPath(id))} label="Back to the plan">
          <ArrowLeft size={22} />
        </IconLink>
      }
      title={<span className="text-base font-semibold">{plan && readings ? `Day ${day} of ${plan.days.length}` : 'Reading plan'}</span>}
    />
  );

  if (!plan || !readings) {
    return (
      <div className="min-h-dvh">
        {top}
        <main className="mx-auto max-w-md px-6 py-16 text-center">
          {error || (plan && !readings) ? (
            <>
              <p className="mb-5 text-subtle">{error || 'This plan doesn’t have that day.'}</p>
              <a href={link(plan ? planPath(id) : '/plans')} className="inline-flex h-11 items-center rounded-full bg-accent px-5 font-medium text-on-accent">
                {plan ? 'Back to the plan' : 'See other plans'}
              </a>
            </>
          ) : (
            <div className="mx-auto h-7 w-2/3 animate-pulse rounded-full bg-card" aria-label="Loading" />
          )}
        </main>
      </div>
    );
  }

  const done = Boolean(progress?.done.includes(day));
  const read = (r: Reading) => {
    // The guide here takes the place of the chapter overview, so the reader goes straight to the text.
    markStarted(...readings);
    navigate(readPath(r.book, r.chapter, r.from));
  };

  return (
    <div className="plan-page min-h-dvh overflow-x-clip pb-10">
      {top}
      <main className="mx-auto max-w-2xl px-5 pt-6 lg:pt-10">
        <a href={link(planPath(id))} className="text-xs font-semibold uppercase tracking-widest text-accent hover:underline">
          {plan.title}
        </a>
        <h1 className="mt-2 text-[1.7rem] font-semibold leading-tight tracking-tight sm:text-4xl">{title ?? dayLabel(readings)}</h1>
        {title && <p className="mt-1 text-subtle">{dayLabel(readings)}</p>}
        {day === 1 && plan.about && !progress && <p className="mt-4 text-[15px] leading-relaxed text-subtle">{plan.about}</p>}

        {readings.map((r, i) => (
          <ReadingGuide key={`${r.book}.${r.chapter}.${r.from ?? ''}.${i}`} reading={r} showTitle={readings.length > 1} guides={guides} onRead={read} />
        ))}

        <div className="mt-5 rounded-[28px] bg-card p-4 text-center">
          {done ? (
            <p className="flex items-center justify-center gap-2 font-semibold text-accent">
              <Check size={18} /> Day {day} read
            </p>
          ) : (
            <>
                            <button
                onClick={() => setDayDone(id, day, true)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full bg-tonal px-5 font-medium text-on-tonal hover:brightness-95"
              >
                <Check size={17} /> Mark day {day} as read
              </button>
            </>
          )}
        </div>

        <nav className="mt-4 grid grid-cols-2 gap-3">
          {day > 1 ? (
            <a href={link(planDayPath(id, day - 1))} className="flex min-h-12 items-center gap-1 rounded-full bg-tonal px-5 font-medium text-on-tonal hover:brightness-95">
              <ChevronLeft size={18} /> Day {day - 1}
            </a>
          ) : (
            <span />
          )}
          {day < plan.days.length ? (
            <a href={link(planDayPath(id, day + 1))} className="flex min-h-12 items-center justify-end gap-1 rounded-full bg-tonal px-5 font-medium text-on-tonal hover:brightness-95">
              Day {day + 1} <ChevronRight size={18} />
            </a>
          ) : (
            <span />
          )}
        </nav>
      </main>
    </div>
  );
}
