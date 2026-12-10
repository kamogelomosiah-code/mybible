import { ArrowRight, Check } from 'lucide-react';
import { useState } from 'react';
import { dayLabel, readingLabel } from '../lib/plan.ts';
import { activePlans } from '../lib/planApi.ts';
import { setDayDone, usePlans } from '../lib/planProgress.ts';
import { link, planDayPath, planPath, readPath } from '../lib/router.ts';

/**
 * Shown under a chapter that is part of today's reading in a plan the reader follows:
 * a link to the next passage of the day, or "Mark day N as read" on the last one.
 */
export function PlanBanner({ book, chapter }: { book: string; chapter: number }) {
  const plans = usePlans();
  const [justDone, setJustDone] = useState<{ id: string; title: string; day: number; next: { label: string; href: string } | null } | null>(null);

  if (justDone) {
    return (
      <div className="mx-auto mt-10 max-w-[65ch] rounded-3xl bg-tonal p-5 text-center text-on-tonal">
        <p className="flex items-center justify-center gap-2 font-semibold">
          <Check size={18} /> Day {justDone.day} done
        </p>
        {justDone.next ? (
          <>
            <p className="mt-1 text-sm opacity-90">Come back tomorrow, or read ahead.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <a href={justDone.next.href} className="inline-flex h-10 items-center gap-1 rounded-full bg-accent px-4 text-sm font-medium text-on-accent hover:brightness-110">
                {justDone.next.label} <ArrowRight size={15} />
              </a>
              <a href={link(planPath(justDone.id))} className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium hover:bg-page/40">
                See the plan
              </a>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm opacity-90">You finished {justDone.title}. Well done!</p>
            <a href={link('/explore')} className="mt-3 inline-flex h-10 items-center gap-1 rounded-full px-4 text-sm font-medium hover:bg-page/40">
              Find another plan <ArrowRight size={15} />
            </a>
          </>
        )}
      </div>
    );
  }

  for (const { plan, day } of activePlans(plans.items)) {
    const readings = plan.days[day - 1];
    const i = readings.findIndex((r) => r.book === book && r.chapter === chapter);
    if (i < 0) continue;
    const after = readings.slice(i + 1).find((r) => !(r.book === book && r.chapter === chapter));
    return (
      <div className="mx-auto mt-10 max-w-[65ch] rounded-3xl bg-card p-5 text-center">
        <a href={link(planPath(plan.id))} className="text-xs font-semibold uppercase tracking-widest text-accent hover:underline">
          {plan.title} · Day {day} of {plan.days.length}
        </a>
        <p className="mt-1 text-sm text-subtle">{dayLabel(readings)}</p>
        {after ? (
          <a
            href={link(readPath(after.book, after.chapter, after.from))}
            className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-5 font-medium text-on-accent shadow-sm hover:brightness-110"
          >
            Next: {readingLabel(after)} <ArrowRight size={16} />
          </a>
        ) : (
          <button
            onClick={() => {
              setDayDone(plan.id, day, true);
              const nextDay = plan.days[day];
              setJustDone({
                id: plan.id,
                title: plan.title,
                day,
                next: nextDay ? { label: `Day ${day + 1}: ${plan.dayTitles?.[day] ?? dayLabel(nextDay)}`, href: link(planDayPath(plan.id, day + 1)) } : null,
              });
            }}
            className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-5 font-medium text-on-accent shadow-sm hover:brightness-110"
          >
            <Check size={17} /> Mark day {day} as read
          </button>
        )}
      </div>
    );
  }
  return null;
}
