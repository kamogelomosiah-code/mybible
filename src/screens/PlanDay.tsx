import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { GuideBody, GuideLoading } from '../components/Guide.tsx';
import { HowToRead } from '../components/HowToRead.tsx';
import { ShareSheet } from '../components/ShareSheet.tsx';
import { VersePicture } from '../components/VersePicture.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { refName } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { loadBook, type BookText } from '../lib/bible.ts';
import { markStarted } from '../lib/chapterIntro.ts';
import { readingMinutes, useGuide, useGuidesAvailable } from '../lib/guide.ts';
import { dayLabel, readingLabel, type Reading } from '../lib/plan.ts';
import { usePlan } from '../lib/planApi.ts';
import { setDayDone, usePlans } from '../lib/planProgress.ts';
import { usePrefs } from '../lib/prefs.ts';
import { buildHowToRead, pickKeyVerse, versesOf } from '../lib/readingPlan.ts';
import { link, navigate, planDayPath, planPath, readPath } from '../lib/router.ts';
import { applySeo } from '../lib/seo.ts';
import type { VerseStyle } from '../lib/verseImage.ts';

const PICTURE_STYLES: VerseStyle[] = ['sand', 'sage', 'sky', 'lavender', 'rose', 'ocean', 'mint', 'sunset', 'paper'];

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

/** One passage of the day: a picture of its key verse, a plan for reading it, the AI guide when there is one, then the way into the text. */
function ReadingGuide({ reading, showTitle, guides, seed, day, onRead }: { reading: Reading; showTitle: boolean; guides: boolean | null; seed: number; day: number; onRead: (r: Reading) => void }) {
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

  return (
    <section className="mt-6">
      {showTitle && <h2 className="mb-3 font-serif text-xl">{label}</h2>}
      {key && (
        <div className="mb-4">
          <VersePicture
            text={key.text}
            reference={reference}
            translation={translation}
            style={PICTURE_STYLES[seed % PICTURE_STYLES.length]}
            label={`Day ${day}`}
            onShare={() => setSharing(true)}
          />
        </div>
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
        <div className="mb-4 rounded-[28px] bg-card p-5 sm:p-7">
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
      )}
      <button
        onClick={() => onRead(reading)}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-medium text-on-accent shadow-sm transition hover:brightness-110 active:scale-[0.98] sm:w-auto"
      >
        Read {label} <ArrowRight size={18} />
      </button>
      {sharing && key && (
        <ShareSheet
          book={reading.book}
          chapter={reading.chapter}
          verses={[key.verse]}
          reference={reference}
          text={key.text}
          translation={translation}
          label={`Day ${day}`}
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
    <div className="min-h-dvh pb-16">
      {top}
      <main className="mx-auto max-w-2xl px-5 pt-8 lg:pt-12">
        <a href={link(planPath(id))} className="text-xs font-semibold uppercase tracking-widest text-accent hover:underline">
          {plan.title}
        </a>
        <h1 className="mt-2 text-[1.7rem] font-semibold leading-tight tracking-tight sm:text-4xl">{title ?? dayLabel(readings)}</h1>
        {title && <p className="mt-1 text-subtle">{dayLabel(readings)}</p>}
        {day === 1 && plan.about && !progress && <p className="mt-4 text-[15px] leading-relaxed text-subtle">{plan.about}</p>}

        {readings.map((r, i) => (
          <ReadingGuide key={`${r.book}.${r.chapter}.${r.from ?? ''}.${i}`} reading={r} showTitle={readings.length > 1} guides={guides} seed={day + i} day={day} onRead={read} />
        ))}

        <div className="mt-10 rounded-[28px] bg-card p-5 text-center">
          {done ? (
            <p className="flex items-center justify-center gap-2 font-semibold text-accent">
              <Check size={18} /> Day {day} read
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-subtle">Read it? Tick the day off.</p>
              <button
                onClick={() => setDayDone(id, day, true)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full bg-tonal px-5 font-medium text-on-tonal hover:brightness-95"
              >
                <Check size={17} /> Mark day {day} as read
              </button>
            </>
          )}
        </div>

        <nav className="mt-6 grid grid-cols-2 gap-3">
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
        <p className="mt-8 text-center text-xs text-muted">Key verses are shown in {TRANSLATION_BY_ID[translation]?.name ?? translation}.</p>
      </main>
    </div>
  );
}
