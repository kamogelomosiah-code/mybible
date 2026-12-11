import { ArrowLeft, Check, Flame, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IconLink, LinkButton, SecondaryButton, TopBar } from '../components/ui.tsx';
import { BOOK_BY_CODE } from '../data/books.ts';
import { CHAPTER_TOTAL } from '../data/chapters.ts';
import { chaptersFinished, dateKey, nextLessonNumber, progressOf, streak, useProgress } from '../lib/planProgress.ts';
import { inviteMessage, togetherChapter, weekOf } from '../lib/together.ts';
import { planPath, readPath } from '../lib/router.ts';
import { shareLink } from '../lib/share.ts';
import { useChapterPlan } from '../lib/useChapterPlan.ts';

const chapterName = (c: { book: string; chapter: number }) => `${BOOK_BY_CODE[c.book].name} ${c.chapter}`;

function Heading({ children }: { children: string }) {
  return <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">{children}</h2>;
}

function Stat({ icon, value, label }: { icon?: React.ReactNode; value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-card px-3 py-4 text-center">
      <p className="flex items-center justify-center gap-1 font-serif text-3xl font-semibold tabular-nums">
        {icon}
        {value}
      </p>
      <p className="mt-1 text-xs text-subtle">{label}</p>
    </div>
  );
}

export function Community() {
  const [now, setNow] = useState(() => new Date());
  const { plans, days } = useProgress();
  const [note, setNote] = useState('');

  // Coming back to the page on a new day moves to the new chapter.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const today = togetherChapter(now);
  const todayName = chapterName(today);
  const { plan } = useChapterPlan(today.book, today.chapter);
  const progress = progressOf(plans, today.book, today.chapter);
  const total = plan?.lessons.length ?? 0;
  const next = nextLessonNumber(progress, total);
  const finished = Boolean(progress?.finishedAt);
  const started = Boolean(progress);

  const invite = async () => {
    const result = await shareLink(`Reading ${todayName} together`, inviteMessage(todayName), planPath(today.book, today.chapter));
    setNote(result === 'copied' ? 'Link copied. Paste it into a message.' : result === 'failed' ? 'Could not share from here.' : '');
  };

  const dayLabel = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const todayKey = dateKey(now);

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href="#/" label="Back to home">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<h1 className="text-base font-semibold">Community</h1>}
      />
      <main className="mx-auto max-w-2xl px-6 pt-8">
        <p className="font-serif text-2xl leading-snug">One chapter a day, the same one for everyone reading here.</p>
        <p className="mt-2 text-subtle">Read it on your own, then talk about it with family, friends or your group.</p>

        <section className="mt-8 rounded-3xl bg-card p-5" aria-label="Today">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">Today · {dayLabel}</p>
          <h2 className="mt-1 font-serif text-4xl font-semibold">{todayName}</h2>
          <p className="mt-2 text-subtle">
            {plan ? `${plan.guide.label} · ${plan.verseCount} verses · about ${plan.totalMinutes} min` : ' '}
          </p>

          {finished ? (
            <p className="mt-4 flex items-center gap-2 font-semibold text-accent">
              <Check size={18} strokeWidth={3} /> You have read today’s chapter
            </p>
          ) : started && total > 0 ? (
            <p className="mt-4 text-subtle">
              {progress!.done.length} of {total} lessons done
            </p>
          ) : null}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <LinkButton href={`#${planPath(today.book, today.chapter, started && !finished && next ? next : undefined)}`}>
              {finished ? 'Open the plan' : started ? 'Continue plan' : 'Start plan'}
            </LinkButton>
            <LinkButton href={`#${readPath(today.book, today.chapter)}`} variant="secondary">
              Just read it
            </LinkButton>
          </div>
          <div className="mt-3">
            <SecondaryButton onClick={invite} className="border-0 !min-h-11 text-sm underline sm:min-w-0">
              <Share2 size={16} /> Invite someone to read it with you
            </SecondaryButton>
            {note && (
              <p className="text-sm text-subtle" role="status">
                {note}
              </p>
            )}
          </div>
        </section>

        <section className="mt-10" aria-label="This week">
          <Heading>This week</Heading>
          <ul className="overflow-hidden rounded-2xl border border-line">
            {weekOf(now).map((day) => {
              const ch = togetherChapter(day);
              const key = dateKey(day);
              const isToday = key === todayKey;
              const done = Boolean(progressOf(plans, ch.book, ch.chapter)?.finishedAt);
              const future = key > todayKey;
              return (
                <li key={key} className="border-b border-line last:border-b-0">
                  <a
                    href={`#${planPath(ch.book, ch.chapter)}`}
                    className={`flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-card ${isToday ? 'bg-card' : ''}`}
                    aria-current={isToday ? 'date' : undefined}
                  >
                    <span className="w-12 shrink-0">
                      <span className={`block text-sm font-semibold ${isToday ? 'text-accent' : ''}`}>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                      <span className="block text-xs text-muted">{day.getDate()}</span>
                    </span>
                    <span className={`min-w-0 flex-1 truncate ${future ? 'text-subtle' : ''}`}>{chapterName(ch)}</span>
                    <span
                      aria-label={done ? 'Read' : isToday ? 'Today' : future ? 'Coming up' : 'Not read'}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-on-accent ${done ? 'bg-accent' : 'border border-line'}`}
                    >
                      {done && <Check size={14} strokeWidth={3} />}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-10" aria-label="Your reading">
          <Heading>Your reading</Heading>
          <div className="grid grid-cols-3 gap-3">
            <Stat icon={<Flame size={22} className="text-accent" />} value={streak(days, todayKey)} label="day streak" />
            <Stat value={days.length} label="days read" />
            <Stat value={chaptersFinished(plans)} label={`of ${CHAPTER_TOTAL.toLocaleString()} chapters`} />
          </div>
          <p className="mt-2 text-xs text-muted">Counted from the lessons you finish. Kept on this device.</p>
        </section>

        <section className="mt-10" aria-label="Read with a group">
          <Heading>Read with a group</Heading>
          <p className="mb-4 text-subtle">A simple way to meet over today’s chapter, in person, on a call or in a chat. About 30 minutes.</p>
          <ol className="space-y-4">
            {[
              ['Read first', 'Everyone reads the chapter on their own before you meet. The plan above takes about 15 to 20 minutes.'],
              ['Open with one sentence', 'Each person says one thing they noticed. No explaining yet.'],
              ['Go through it together', 'Take the lessons in turn. Read the passage aloud, then ask the “Notice” and “Understand” questions.'],
              ['Bring it home', 'Each person shares one way they will respond this week.'],
              ['Pray', 'Pray for one another, and for the thing you each said you will do.'],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-accent text-sm font-semibold text-accent">{i + 1}</span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-subtle">{body}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <p className="mt-10 text-xs leading-relaxed text-muted">
          The shared reading began at Genesis 1 on 1 January 2026 and moves on one chapter a day, so the whole Bible takes about three and a quarter
          years, then starts again. Every chapter also has its own plan: open any chapter and tap the checklist icon.
        </p>
      </main>
    </div>
  );
}
