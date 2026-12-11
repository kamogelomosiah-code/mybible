import { ChevronDown, Clock } from 'lucide-react';
import { partLabel, questionFor, type HowToRead as Plan } from '../lib/readingPlan.ts';

const label = 'mb-2 text-xs font-semibold uppercase tracking-widest text-accent';

/** A plan for reading one passage well, folded away until wanted: the kind of writing, steps, and the passage in short parts with a question for each. */
export function HowToRead({ plan, chapter, partHref, onOpen }: { plan: Plan; chapter: number; partHref: (verse: number) => string; onOpen: (verse: number) => void }) {
  const { guide } = plan;
  return (
    <details className="group rounded-2xl bg-page">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-[15px] font-semibold marker:hidden">
        How to read it
        <span className="flex items-center gap-1 text-sm font-normal text-subtle">
          <Clock size={14} aria-hidden /> {plan.totalMinutes} min · {guide.label}
        </span>
        <ChevronDown size={18} className="ml-auto shrink-0 text-muted transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-4">
        <p className="text-[15px] leading-relaxed text-subtle">{guide.intro}</p>
        <ol className="mt-3 space-y-2.5">
          {[...guide.steps, plan.parts.length > 1 ? `Read it in ${plan.parts.length} short parts, below.` : 'Read it slowly, then once more.'].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-on-accent">{i + 1}</span>
              <span className="text-[15px] leading-snug">{step}</span>
            </li>
          ))}
        </ol>
        {plan.parts.length > 1 && (
          <>
            <p className={`${label} mt-5`}>In {plan.parts.length} parts</p>
            <ul className="space-y-2">
              {plan.parts.map((p) => (
                <li key={p.number}>
                  <a href={partHref(p.from)} onClick={() => onOpen(p.from)} className="group/part block rounded-xl bg-card p-3">
                    <span className="block text-xs font-semibold text-muted group-hover/part:text-accent">
                      Part {p.number} · {partLabel(p)}
                    </span>
                    <span className="mt-0.5 block truncate font-serif text-[15px]">{p.opening}</span>
                    <span className="mt-1 block text-sm leading-snug text-subtle">Ask: {questionFor(plan.genre, chapter, p.number)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        {plan.parts.length === 1 && <p className="mt-3 text-sm leading-snug text-subtle">Ask: {questionFor(plan.genre, chapter, 1)}</p>}
      </div>
    </details>
  );
}
