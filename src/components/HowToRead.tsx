import { Clock } from 'lucide-react';
import { partLabel, questionFor, type HowToRead as Plan } from '../lib/readingPlan.ts';

const label = 'mb-2 text-xs font-semibold uppercase tracking-widest text-accent';

/** A plan for reading one passage well: what kind of writing it is, steps, and the passage in short parts with a question for each. */
export function HowToRead({ plan, chapter, partHref, onOpen }: { plan: Plan; chapter: number; partHref: (verse: number) => string; onOpen: (verse: number) => void }) {
  const { guide } = plan;
  return (
    <div className="mb-4 rounded-[28px] bg-card p-5 sm:p-7">
      <p className={label}>How to read it</p>
      <p className="font-serif text-[22px] leading-snug sm:text-2xl">{guide.label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-subtle">
        <Clock size={15} aria-hidden /> About {plan.totalMinutes} min, {plan.verseCount} {plan.verseCount === 1 ? 'verse' : 'verses'}
      </p>
      <p className="mt-3 text-[16px] leading-relaxed text-subtle">{guide.intro}</p>

      <ol className="mt-4 space-y-3">
        {[...guide.steps, plan.parts.length > 1 ? `Read it in ${plan.parts.length} short parts, below.` : 'Read it slowly, then once more.'].map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-on-accent">{i + 1}</span>
            <span className="text-[16px] leading-snug">{step}</span>
          </li>
        ))}
      </ol>

      {plan.parts.length > 1 && (
        <>
          <p className={`${label} mt-6`}>In {plan.parts.length} parts</p>
          <ul className="space-y-2">
            {plan.parts.map((p) => (
              <li key={p.number}>
                <a href={partHref(p.from)} onClick={() => onOpen(p.from)} className="group block rounded-2xl bg-page p-3">
                  <span className="block text-xs font-semibold text-muted group-hover:text-accent">
                    Part {p.number} · {partLabel(p)}
                  </span>
                  <span className="mt-0.5 block truncate font-serif text-[16px]">{p.opening}</span>
                  <span className="mt-1 block text-sm leading-snug text-subtle">Ask: {questionFor(plan.genre, chapter, p.number)}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      {plan.parts.length === 1 && <p className="mt-4 text-sm leading-snug text-subtle">Ask: {questionFor(plan.genre, chapter, 1)}</p>}
    </div>
  );
}
