import { ArrowLeft, ArrowRight, Check, Link2, Share2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { dayHref, daysText, PlanPicture, ProgressBar } from '../components/PlanParts.tsx';
import { StatusChip } from '../components/PlansTab.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { STARTER_BY_ID } from '../data/plans.ts';
import { dayLabel } from '../lib/plan.ts';
import { deleteSharedPlan, sharePlanLink, usePlan } from '../lib/planApi.ts';
import { nextDay, setDayDone, startPlan, stopPlan, usePlans } from '../lib/planProgress.ts';
import { link, navigate, planPath, profilePath } from '../lib/router.ts';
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
        <IconLink href={link('/explore')} label="Explore">
          <ArrowLeft size={22} />
        </IconLink>
      }
      title={<span className="text-sm font-semibold sm:text-base">Reading plan</span>}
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
              <a href={link('/explore')} className="inline-flex h-11 items-center rounded-full bg-accent px-5 font-medium text-on-accent">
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
      navigate('/explore');
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  return (
    <div className="min-h-dvh pb-16">
      {top}
      <main className="mx-auto max-w-2xl px-5 pt-8 lg:pt-12">
        {plan.illustration && <PlanPicture name={plan.illustration} className="mb-6 aspect-[16/7] rounded-[28px]" />}
        {plan.status && plan.status !== 'approved' && (
          <div className={`mb-5 rounded-3xl p-4 ${plan.status === 'rejected' ? 'bg-[#f9dedc] text-[#410e0b] dark:bg-[#4a2423] dark:text-[#f9dedc]' : 'bg-tonal text-on-tonal'}`}>
            <StatusChip status={plan.status} />
            <p className="mt-2 text-sm leading-relaxed">
              {plan.status === 'pending'
                ? plan.mine
                  ? 'Thanks for sharing! Your plan will appear for everyone once it has been checked, usually within a day. You can already follow it yourself.'
                  : 'This plan is waiting for review. Only you and its author can see it.'
                : plan.reason
                  ? `Not approved: ${plan.reason}`
                  : 'This plan wasn’t approved for everyone. You can still follow it yourself, or make a new one.'}
            </p>
          </div>
        )}
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">
          {daysText(total)}
          {plan.name ? ' · by ' : starter ? ` · from ${APP_NAME}` : ''}
          {plan.name &&
            (plan.mine ? (
              'you'
            ) : plan.author ? (
              <a href={link(profilePath(plan.author))} className="hover:underline">
                {plan.name}
              </a>
            ) : (
              plan.name
            ))}
        </p>
        <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">{plan.title}</h1>
        {plan.description && <p className="mt-3 text-sm leading-relaxed text-subtle sm:text-base">{plan.description}</p>}
        {plan.about && (
          <details className="group mt-5 rounded-3xl bg-card p-5" open={!progress}>
            <summary className="cursor-pointer list-none font-semibold marker:hidden">
              About this plan <span className="text-sm font-normal text-muted group-open:hidden">· show</span>
            </summary>
            <p className="mt-3 text-[15px] leading-relaxed text-subtle">{plan.about}</p>
            {plan.helps?.length ? (
              <>
                <p className="mt-4 text-sm font-semibold">How it helps</p>
                <ul className="mt-2 space-y-1.5">
                  {plan.helps.map((h) => (
                    <li key={h} className="flex gap-2 text-[15px] leading-relaxed">
                      <Check size={17} className="mt-1 shrink-0 text-accent" />
                      {h}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </details>
        )}
        {shared === 'copied' && <p className="mt-3 text-xs font-medium text-accent sm:text-sm">Link copied. Paste it anywhere to share this plan.</p>}

        {!progress ? (
          <button
            onClick={() => startPlan(id)}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-sm font-medium text-on-accent shadow-sm hover:brightness-110 sm:w-auto sm:px-8 sm:text-base"
          >
            Start this plan
          </button>
        ) : (
          <section className="mt-6 rounded-[28px] bg-card p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3 text-xs sm:text-sm">
              <span className="font-medium">{finished ? 'Finished. Well done!' : `${done.size} of ${total} days read`}</span>
              <span className="text-muted">{Math.round((done.size / total) * 100)}%</span>
            </div>
            <ProgressBar value={done.size / total} label={`${done.size} of ${total} days read`} />
            {today && (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">Today · Day {today}</p>
                {plan.dayTitles?.[today - 1] && <p className="mt-1 font-semibold">{plan.dayTitles[today - 1]}</p>}
                <p className="mt-1 font-serif text-lg sm:text-xl">{dayLabel(plan.days[today - 1])}</p>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
                  <a href={dayHref(plan, today)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-accent px-5 text-sm font-medium text-on-accent shadow-sm hover:brightness-110 sm:text-base">
                    Read now <ArrowRight size={16} />
                  </a>
                  <button onClick={() => setDayDone(id, today, true)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-tonal px-5 text-sm font-medium text-on-tonal hover:brightness-95 sm:text-base">
                    <Check size={17} /> Mark as read
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        <h2 className="mb-2 mt-9 text-base font-semibold sm:text-lg">Every day</h2>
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
                  <span className="block text-xs font-medium text-muted">
                    Day {n}
                    {plan.dayTitles?.[i] ? ` · ${dayLabel(day)}` : ''}
                  </span>
                  <span className={`block truncate text-sm sm:text-base ${isDone ? 'text-subtle' : ''}`}>{plan.dayTitles?.[i] || dayLabel(day)}</span>
                </a>
                <ArrowRight size={16} className="shrink-0 text-muted" aria-hidden />
              </li>
            );
          })}
        </ol>

        <div className="mt-8 flex flex-wrap gap-2">
          <button
            onClick={async () => setShared(await sharePlanLink(plan, `${location.origin}${link(planPath(id))}`))}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-tonal px-5 text-sm font-medium text-on-tonal hover:brightness-95 sm:text-base"
          >
            <Link2 size={17} /> {shared === 'copied' ? 'Link copied' : 'Share this plan'}
          </button>
          {progress &&
            (confirm === 'stop' ? (
              <span className="inline-flex items-center gap-1">
                <button onClick={() => setConfirm('')} className="h-11 rounded-full px-4 text-sm hover:bg-tonal sm:text-base">
                  Keep going
                </button>
                <button onClick={() => (stopPlan(id), setConfirm(''))} className="h-11 rounded-full bg-[#b3261e] px-4 text-sm font-medium text-white sm:text-base">
                  Stop and clear progress
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirm('stop')} className="h-11 rounded-full px-5 text-sm font-medium text-subtle hover:bg-tonal sm:text-base">
                Stop plan
              </button>
            ))}
          {plan.mine &&
            (confirm === 'delete' ? (
              <span className="inline-flex items-center gap-1">
                <button onClick={() => setConfirm('')} className="h-11 rounded-full px-4 text-sm hover:bg-tonal sm:text-base">
                  Keep it
                </button>
                <button onClick={remove} className="h-11 rounded-full bg-[#b3261e] px-4 text-sm font-medium text-white sm:text-base">
                  Remove for everyone
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirm('delete')} className="inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-medium text-subtle hover:bg-tonal sm:text-base">
                <Trash2 size={16} /> Remove my plan
              </button>
            ))}
        </div>
        {problem && <p className="mt-3 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{problem}</p>}
        <div aria-hidden="true" className="mt-8 min-h-[100px] w-full sm:min-h-[90px]" />
      </main>
    </div>
  );
}
