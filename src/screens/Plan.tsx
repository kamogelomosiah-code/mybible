import { ArrowLeft, BookOpen, Check, Users } from 'lucide-react';
import { useState } from 'react';
import { IconLink, LinkButton, PrimaryButton, SecondaryButton, TopBar } from '../components/ui.tsx';
import { BOOK_BY_CODE } from '../data/books.ts';
import { nextChapter } from '../data/chapters.ts';
import {
  finishLesson,
  getProgress,
  nextLessonNumber,
  progressOf,
  restartPlan,
  saveNote,
  startPlan,
  useProgress,
} from '../lib/planProgress.ts';
import { lessonLabel, promptsFor, type ChapterPlan, type Lesson } from '../lib/plans.ts';
import { navigate, planPath, readPath } from '../lib/router.ts';
import { shareLink, type ShareResult } from '../lib/share.ts';
import { useChapterPlan } from '../lib/useChapterPlan.ts';

const SHARE_NOTE: Record<ShareResult, string> = { shared: '', copied: 'Link copied. Paste it into a message.', cancelled: '', failed: 'Could not share from here.' };

export function PlanScreen({ book, chapter, lesson }: { book: string; chapter: number; lesson?: number }) {
  const { plan, loading, failed, retry } = useChapterPlan(book, chapter);
  const name = `${BOOK_BY_CODE[book].name} ${chapter}`;

  if (plan) {
    const n = lesson && lesson <= plan.lessons.length ? lesson : undefined;
    return n ? <LessonView key={n} plan={plan} lesson={plan.lessons[n - 1]} /> : <Overview plan={plan} />;
  }
  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={`#${readPath(book, chapter)}`} label="Back to the chapter">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<h1 className="truncate text-base font-semibold">{name}</h1>}
      />
      <main className="mx-auto max-w-2xl px-6 py-10">
        {loading ? (
          <div className="space-y-3" aria-label="Loading">
            {[60, 90, 75].map((w) => (
              <div key={w} className="h-4 animate-pulse rounded bg-card" style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : failed ? (
          <div className="rounded-2xl bg-card p-6 text-center">
            <p className="mb-4">This plan didn’t load. Check your connection.</p>
            <PrimaryButton onClick={retry}>Try again</PrimaryButton>
          </div>
        ) : (
          <p className="text-center text-subtle">
            {BOOK_BY_CODE[book].name} has no chapter {chapter}.{' '}
            <a href={`#/books/${book}`} className="text-accent underline">
              Choose a chapter
            </a>
          </p>
        )}
      </main>
    </div>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function Overview({ plan }: { plan: ChapterPlan }) {
  const { plans } = useProgress();
  const progress = progressOf(plans, plan.book, plan.chapter);
  const total = plan.lessons.length;
  const doneCount = progress?.done.length ?? 0;
  const next = nextLessonNumber(progress, total);
  const finished = Boolean(progress?.finishedAt) && next === 0;
  const name = `${BOOK_BY_CODE[plan.book].name} ${plan.chapter}`;
  const after = nextChapter(plan.book, plan.chapter);
  const [shareNote, setShareNote] = useState('');

  const share = async () => setShareNote(SHARE_NOTE[await shareLink(`${name} reading plan`, `Read ${name} with me.`, planPath(plan.book, plan.chapter))]);

  const start = () => {
    startPlan(plan.book, plan.chapter);
    navigate(planPath(plan.book, plan.chapter, 1));
  };

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href={`#${readPath(plan.book, plan.chapter)}`} label="Back to the chapter">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">Reading plan</span>}
        right={
          <IconLink href="#/community" label="Community">
            <Users size={20} />
          </IconLink>
        }
      />
      <main className="mx-auto max-w-2xl px-6 pt-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">{plan.guide.label}</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold">{name}</h1>
        <p className="mt-2 text-subtle">
          {plural(plan.verseCount, 'verse')} · {plural(total, 'lesson')} · about {plan.totalMinutes} min
        </p>

        <div className="mt-6">
          {finished ? (
            <div className="rounded-2xl bg-card p-5">
              <p className="flex items-center gap-2 font-semibold">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent">
                  <Check size={14} strokeWidth={3} />
                </span>
                You finished {name}
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {after && <LinkButton href={`#${planPath(after.book, after.chapter)}`}>Plan for {BOOK_BY_CODE[after.book].name} {after.chapter}</LinkButton>}
                <SecondaryButton
                  onClick={() => {
                    if (confirm(`Start ${name} again? Your notes for it will be cleared.`)) restartPlan(plan.book, plan.chapter);
                  }}
                >
                  Start over
                </SecondaryButton>
              </div>
            </div>
          ) : progress ? (
            <LinkButton href={`#${planPath(plan.book, plan.chapter, next || 1)}`} className="flex-col gap-0.5">
              <span>Continue plan</span>
              <span className="text-xs font-normal opacity-85">
                Lesson {next} of {total} · {doneCount} done
              </span>
            </LinkButton>
          ) : (
            <PrimaryButton onClick={start}>Start plan</PrimaryButton>
          )}
        </div>

        <section className="mt-10">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">How to read this chapter</h2>
          <p className="font-serif text-lg leading-relaxed">{plan.guide.intro}</p>
          <ol className="mt-4 space-y-3">
            {[...plan.guide.steps, `Work through ${total === 1 ? 'the lesson' : `the ${total} lessons`}. Each has the passage, three questions and a place to write.`].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent text-sm font-semibold text-accent">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-10">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">Lessons</h2>
          <ul className="overflow-hidden rounded-2xl border border-line">
            {plan.lessons.map((l) => {
              const done = progress?.done.includes(l.number);
              const note = progress?.notes[l.number];
              return (
                <li key={l.number} className="border-b border-line last:border-b-0">
                  <a href={`#${planPath(plan.book, plan.chapter, l.number)}`} className="flex min-h-14 items-start gap-3 px-4 py-3 hover:bg-card">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                        done ? 'bg-accent text-on-accent' : 'border border-line text-subtle'
                      }`}
                    >
                      {done ? <Check size={15} strokeWidth={3} /> : l.number}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold">{lessonLabel(l)}</span>
                      <span className="block truncate font-serif text-subtle">{l.opening}</span>
                      {note && <span className="mt-1 block truncate text-sm italic text-muted">Your note: {note}</span>}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <LinkButton href={`#${readPath(plan.book, plan.chapter)}`} variant="secondary">
            <BookOpen size={18} /> Read the whole chapter
          </LinkButton>
          <SecondaryButton onClick={share}>Invite someone</SecondaryButton>
        </div>
        {shareNote && <p className="mt-3 text-sm text-subtle" role="status">{shareNote}</p>}
      </main>
    </div>
  );
}

function Prompt({ label, children }: { label: string; children: string }) {
  return (
    <div className="rounded-2xl bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">{label}</p>
      <p className="mt-1 text-[17px] leading-snug">{children}</p>
    </div>
  );
}

function LessonView({ plan, lesson }: { plan: ChapterPlan; lesson: Lesson }) {
  const { plans } = useProgress();
  const progress = progressOf(plans, plan.book, plan.chapter);
  const total = plan.lessons.length;
  const done = Boolean(progress?.done.includes(lesson.number));
  const prompts = promptsFor(plan.genre, plan.chapter, lesson.number);
  const [note, setNote] = useState(progress?.notes[lesson.number] ?? '');
  const isLast = lesson.number === total;
  const name = `${BOOK_BY_CODE[plan.book].name} ${plan.chapter}`;
  const overview = `#${planPath(plan.book, plan.chapter)}`;

  const complete = () => {
    finishLesson(plan.book, plan.chapter, lesson.number, total, true);
    const fresh = progressOf(getProgress().plans, plan.book, plan.chapter);
    const undone = plan.lessons.map((l) => l.number).filter((n) => !fresh?.done.includes(n));
    const target = undone.find((n) => n > lesson.number) ?? undone[0];
    navigate(planPath(plan.book, plan.chapter, target)); // no lesson left: the plan page, which shows it finished
  };

  const prev = lesson.number > 1 ? lesson.number - 1 : 0;

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href={overview} label="Back to the plan">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={
          <span className="block truncate text-base font-semibold">
            {name} · {lesson.number} of {total}
          </span>
        }
        right={
          <IconLink href={`#${readPath(plan.book, plan.chapter, lesson.from)}`} label="Read in the chapter">
            <BookOpen size={20} />
          </IconLink>
        }
      />
      <div className="h-1 bg-card" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={progress?.done.length ?? 0} aria-label="Plan progress">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${((progress?.done.length ?? 0) / total) * 100}%` }} />
      </div>

      <main className="mx-auto max-w-2xl px-6 pt-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Lesson {lesson.number} of {total}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold">{lessonLabel(lesson)}</h1>

        <section className="mt-6" aria-label="Read">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">1 · Read slowly</h2>
          <div className="scripture">
            {lesson.verses.map((v) => (
              <span key={v.verse}>
                <sup className="verse-number">{v.verse}</sup>
                {v.text}{' '}
              </span>
            ))}
          </div>
        </section>

        <section className="mt-10 space-y-3" aria-label="Think it through">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">2 · Think it through</h2>
          <Prompt label="Notice">{prompts.observe}</Prompt>
          <Prompt label="Understand">{prompts.reflect}</Prompt>
          <Prompt label="Respond">{prompts.respond}</Prompt>
        </section>

        <section className="mt-10" aria-label="Write">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">3 · Write it down</h2>
          <textarea
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              saveNote(plan.book, plan.chapter, lesson.number, e.target.value);
            }}
            placeholder={plan.guide.notePrompt}
            rows={4}
            maxLength={2000}
            aria-label="Your note"
            className="w-full resize-y rounded-xl border border-line bg-card p-4 text-base outline-none focus:border-accent"
          />
          <p className="mt-1 text-xs text-muted">Saved on this device as you type.</p>
        </section>

        <section className="mt-8" aria-label="Pray">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">4 · Pray</h2>
          <p className="font-serif text-lg leading-relaxed">{prompts.pray}</p>
        </section>

        <div className="mt-10 flex flex-col gap-3">
          {done ? (
            <>
              <p className="flex items-center gap-2 font-semibold text-accent">
                <Check size={18} strokeWidth={3} /> Lesson done
              </p>
              <LinkButton href={isLast ? overview : `#${planPath(plan.book, plan.chapter, lesson.number + 1)}`}>{isLast ? 'Back to the plan' : 'Next lesson'}</LinkButton>
              <button
                onClick={() => finishLesson(plan.book, plan.chapter, lesson.number, total, false)}
                className="min-h-11 self-center text-sm text-subtle underline"
              >
                Mark as not done
              </button>
            </>
          ) : (
            <PrimaryButton onClick={complete}>{isLast ? 'Finish plan' : 'Done · next lesson'}</PrimaryButton>
          )}
          {prev > 0 && (
            <a href={`#${planPath(plan.book, plan.chapter, prev)}`} className="flex min-h-11 items-center justify-center text-sm text-subtle underline">
              Previous lesson
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
