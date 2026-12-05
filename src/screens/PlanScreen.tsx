import { ArrowLeft, ArrowRight, Check, Link2, Share2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { dayHref, daysText, PlanPicture, ProgressBar } from '../components/PlanParts.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { STARTER_BY_ID } from '../data/plans.ts';
import { dayLabel } from '../lib/plan.ts';
import { deleteSharedPlan, sharePlanLink, usePlan } from '../lib/planApi.ts';
import { nextDay, setDayDone, startPlan, stopPlan, usePlans } from '../lib/planProgress.ts';
import { link, navigate, planPath } from '../lib/router.ts';
import { applySeo, clip } from '../lib/seo.ts';

/** One reading plan: what it is, today's reading, and every day with a tick. */
export function PlanScreen({ id }: { id: string }) {
  const { plan, error } = usePlan(id);
  const progress = usePlans().items[id];
  const [shared, setShared] = useState('');
  const [confirm, setConfirm] = useState<'' | 'stop' | 'delete'>('');
  const [problem, setProblem] = useState('');
  const starter = Boolean(STARTER_BY_ID[id]);

  useEffect(() => {
    if (plan) applySeo({ title: `${plan.title}: reading plan – ${APP_NAME}`, description: clip(`${plan.description} ${daysText(plan.days.length)}.`, 155), path: `plans/${id}/` });
  }, [plan, id]);

  const top = (
    <TopBar
      left={
        <IconLink href={link('/plans')} label="All plans">
          <ArrowLeft size={22} />
        </IconLink>
      }
      title={<span className="text-base font-semibold">Reading plan</span>}
      right={
        plan && (
          <button
            onClick={async () => setShared(await sharePlanLink(plan, `${location.origin}${link(planPath(id))}`))}
            aria-label="Share this plan"
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal"
          >
            <Share2 size={20} />
          </button>
        )
      }
    />
  );

  if (!plan) {
    return (
      <div className="min-h-dvh">
        {top}
        <main className="mx-auto max-w-md px-6 py-16 text-center">
          {error ? (
            <>
              <p className="mb-5 text-subtle">{error}</p>
              <a href={link('/plans')} className="inline-flex h-11 items-center rounded-full bg-accent px-5 font-medium text-on-accent">
                See other plans
              </a>
            </>
          ) : (
            <div className="space-y-3" aria-label="Loading">
              <div className="mx-auto h-7 w-2/3 animate-pulse rounded-full bg-card" />
              <div className="mx-auto h-4 w-1/2 animate-pulse rounded-full bg-card" />
            </div>
          )}
        </main>
      </div>
    );
  }

  const total = plan.days.length;
  const done = new Set(progress?.done ?? []);
  const today = progress ? nextDay(progress, total) : null;
  const finished = Boolean(progress) && today === null;

  const remove = async () => {
    try {
      await deleteSharedPlan(id);
      stopPlan(id);
      navigate('/plans');
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  return (
    <div className="min-h-dvh pb-16">
      {top}
      <main className="mx-auto max-w-2xl px-5 pt-8 lg:pt-12">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">
          {daysText(total)}
          {plan.name ? ` · by ${plan.mine ? 'you' : plan.name}` : starter ? ` · from ${APP_NAME}` : ''}
        </p>
        {plan.illustration && <PlanPicture name={plan.illustration} className="mb-6 aspect-[16/7] rounded-[28px]" />}
        <h1 className="text-[1.8rem] font-semibold leading-tight tracking-tight sm:text-4xl">{plan.title}</h1>
        {plan.description && <p className="mt-3 text-[15px] leading-relaxed text-subtle sm:text-base">{plan.description}</p>}
        {plan.about && (
          <section className="mt-6">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">What it’s about</h2>
            <p className="text-[16px] leading-relaxed">{plan.about}</p>
          </section>
        )}
        {plan.helps && plan.helps.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">How it will help you</h2>
            <ul className="space-y-2">
              {plan.helps.map((h) => (
                <li key={h} className="flex gap-3 text-[16px] leading-relaxed">
                  <Check size={18} className="mt-1 shrink-0 text-accent" />
                  {h}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-subtle">Each day opens with a short guide: what is happening, the key verses, and what they mean together.</p>
          </section>
        )}
        {shared === 'copied' && <p className="mt-3 text-sm font-medium text-accent">Link copied. Paste it anywhere to share this plan.</p>}

        {!progress ? (
          <button
            onClick={() => startPlan(id)}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-base font-medium text-on-accent shadow-sm hover:brightness-110 sm:w-auto sm:px-8"
          >
            Start this plan
          </button>
        ) : (
          <section className="mt-6 rounded-[28px] bg-card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">{finished ? 'Finished. Well done!' : `${done.size} of ${total} days read`}</span>
              <span className="text-muted">{Math.round((done.size / total) * 100)}%</span>
            </div>
            <ProgressBar value={done.size / total} label={`${done.size} of ${total} days read`} />
            {today && (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">Today · Day {today}</p>
                <p className="mt-1 font-serif text-xl">{plan.dayTitles?.[today - 1] ?? dayLabel(plan.days[today - 1])}</p>
                {plan.dayTitles?.[today - 1] && <p className="mt-0.5 text-sm text-subtle">{dayLabel(plan.days[today - 1])}</p>}
                <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
                  <a href={dayHref(plan, today)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-accent px-5 font-medium text-on-accent shadow-sm hover:brightness-110">
                    Open day {today} <ArrowRight size={16} />
                  </a>
                  <button onClick={() => setDayDone(id, today, true)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-tonal px-5 font-medium text-on-tonal hover:brightness-95">
                    <Check size={17} /> Mark as read
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        <h2 className="mb-2 mt-9 text-lg font-semibold">Every day</h2>
        <ol className="divide-y divide-line overflow-hidden rounded-3xl bg-card">
          {plan.days.map((day, i) => {
            const n = i + 1;
            const isDone = done.has(n);
            return (
              <li key={n} className={`flex items-center gap-3 px-4 py-3 ${n === today ? 'bg-tonal/60' : ''}`}>
                <button
                  onClick={() => setDayDone(id, n, !isDone)}
                  aria-label={isDone ? `Day ${n}: mark as not read` : `Day ${n}: mark as read`}
                  aria-pressed={isDone}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition ${
                    isDone ? 'border-accent bg-accent text-on-accent' : 'border-muted/50 hover:border-accent'
                  }`}
                >
                  {isDone && <Check size={16} strokeWidth={3} />}
                </button>
                <a href={dayHref(plan, n)} className="min-w-0 flex-1 py-1">
                  <span className="block truncate text-xs font-medium text-muted">
                    Day {n}
                    {plan.dayTitles?.[i] ? ` · ${dayLabel(day)}` : ''}
                  </span>
                  <span className={`block truncate ${isDone ? 'text-subtle' : ''}`}>{plan.dayTitles?.[i] ?? dayLabel(day)}</span>
                </a>
                <ArrowRight size={16} className="shrink-0 text-muted" aria-hidden />
              </li>
            );
          })}
        </ol>

        <div className="mt-8 flex flex-wrap gap-2">
          <button
            onClick={async () => setShared(await sharePlanLink(plan, `${location.origin}${link(planPath(id))}`))}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-tonal px-5 font-medium text-on-tonal hover:brightness-95"
          >
            <Link2 size={17} /> {shared === 'copied' ? 'Link copied' : 'Share this plan'}
          </button>
          {progress &&
            (confirm === 'stop' ? (
              <span className="inline-flex items-center gap-1">
                <button onClick={() => setConfirm('')} className="h-11 rounded-full px-4 hover:bg-tonal">
                  Keep going
                </button>
                <button onClick={() => (stopPlan(id), setConfirm(''))} className="h-11 rounded-full bg-[#b3261e] px-4 font-medium text-white">
                  Stop and clear progress
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirm('stop')} className="h-11 rounded-full px-5 font-medium text-subtle hover:bg-tonal">
                Stop plan
              </button>
            ))}
          {plan.mine &&
            (confirm === 'delete' ? (
              <span className="inline-flex items-center gap-1">
                <button onClick={() => setConfirm('')} className="h-11 rounded-full px-4 hover:bg-tonal">
                  Keep it
                </button>
                <button onClick={remove} className="h-11 rounded-full bg-[#b3261e] px-4 font-medium text-white">
                  Remove for everyone
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirm('delete')} className="inline-flex h-11 items-center gap-1.5 rounded-full px-5 font-medium text-subtle hover:bg-tonal">
                <Trash2 size={16} /> Remove my plan
              </button>
            ))}
        </div>
        {problem && <p className="mt-3 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{problem}</p>}
      </main>
    </div>
  );
}
