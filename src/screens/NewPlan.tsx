import { ArrowLeft, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ShareAs } from '../components/ShareAs.tsx';
import { daysText } from '../components/PlanParts.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { BOOKS } from '../data/books.ts';
import { BOOK_GROUPS, chaptersOf, dayLabel, PLAN_LIMITS, spread } from '../lib/plan.ts';
import { sharePlan, useSharedPlansAvailable } from '../lib/planApi.ts';
import { startPlan } from '../lib/planProgress.ts';
import { link, navigate, planPath } from '../lib/router.ts';

const field = 'w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';
const QUICK_DAYS = [7, 30, 90, 365];

/** Make a reading plan from whole books, spread evenly over a number of days, and share it. */
export function NewPlan() {
  const available = useSharedPlansAvailable();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [books, setBooks] = useState<string[]>(['MRK']);
  const [days, setDays] = useState(16);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Books always in Bible order, whatever order they were tapped in.
  const ordered = useMemo(() => BOOKS.map((b) => b.code).filter((c) => books.includes(c)), [books]);
  const readings = useMemo(() => chaptersOf(ordered), [ordered]);
  const maxDays = Math.max(1, Math.min(PLAN_LIMITS.days, readings.length));
  const dayCount = Math.min(Math.max(1, days || 1), maxDays);
  const plan = useMemo(() => (readings.length ? spread(readings, dayCount) : []), [readings, dayCount]);
  const perDay = readings.length / Math.max(1, plan.length);
  const tooMuch = plan.some((d) => d.length > PLAN_LIMITS.readingsPerDay);

  const toggle = (code: string) => setBooks((b) => (b.includes(code) ? b.filter((x) => x !== code) : [...b, code]));
  // A sensible length for a group: a chapter a day for short ones, about three months or a year for long ones.
  const pickGroup = (g: string[]) => {
    const n = chaptersOf(g).length;
    setBooks(g);
    setDays(n <= 60 ? n : n <= 300 ? 90 : 365);
  };
  const groupOn = (g: string[]) => g.length === ordered.length && g.every((c) => books.includes(c));

  const publish = async (name: string) => {
    if (!title.trim()) return setError('Give your plan a name');
    if (!plan.length) return setError('Choose at least one book');
    if (tooMuch) return setError(`That’s more than ${PLAN_LIMITS.readingsPerDay} chapters a day. Choose more days`);
    setError('');
    setBusy(true);
    try {
      const made = await sharePlan({ title: title.trim(), description: description.trim(), days: plan, name });
      startPlan(made.id);
      navigate(planPath(made.id));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const chip = (on: boolean) => `min-h-9 rounded-full px-3.5 text-sm font-medium transition ${on ? 'bg-accent text-on-accent' : 'bg-card hover:bg-tonal'}`;

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href={link('/plans')} label="All plans">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">New reading plan</span>}
      />
      <main className="mx-auto max-w-2xl space-y-8 px-4 pt-6 sm:px-5 sm:pt-8 lg:pt-12">
        {available === false && (
          <p className="rounded-2xl bg-card p-4 text-subtle">Sharing plans isn’t switched on for this site yet. You can still follow the plans on the Plans page.</p>
        )}
        <section className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Name of the plan</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={PLAN_LIMITS.title} placeholder="e.g. Mark in a month" className={`${field} h-12`} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              What is it about? <span className="font-normal text-muted">(optional)</span>
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={PLAN_LIMITS.description}
              rows={3}
              placeholder="Who it’s for, or what you hope readers will find"
              className={`${field} resize-none py-3`}
            />
          </label>
        </section>

        <section>
          <h2 className="mb-1 font-semibold">What to read</h2>
          <p className="mb-3 text-sm text-subtle">Pick a group or tap books. {ordered.length ? `${ordered.length} ${ordered.length === 1 ? 'book' : 'books'}, ${readings.length} chapters.` : ''}</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {BOOK_GROUPS.map((g) => (
              <button key={g.id} onClick={() => pickGroup(g.books)} aria-pressed={groupOn(g.books)} className={chip(groupOn(g.books))}>
                {g.label}
              </button>
            ))}
            {books.length > 0 && (
              <button onClick={() => setBooks([])} className="min-h-9 rounded-full px-3.5 text-sm font-medium text-accent hover:bg-tonal">
                Clear
              </button>
            )}
          </div>
          {(['OT', 'NT'] as const).map((t) => (
            <details key={t} className="mb-2 rounded-2xl bg-card" open={t === 'NT'}>
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">{t === 'OT' ? 'Old Testament' : 'New Testament'}</summary>
              <div className="flex flex-wrap gap-1.5 px-3 pb-3">
                {BOOKS.filter((b) => b.testament === t).map((b) => (
                  <button
                    key={b.code}
                    onClick={() => toggle(b.code)}
                    aria-pressed={books.includes(b.code)}
                    className={`min-h-9 rounded-full px-3 text-sm transition ${books.includes(b.code) ? 'bg-accent font-medium text-on-accent' : 'bg-page hover:bg-tonal'}`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </details>
          ))}
        </section>

        <section>
          <h2 className="mb-1 font-semibold">How many days?</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={maxDays}
              value={days || ''}
              onChange={(e) => setDays(Math.floor(Number(e.target.value)))}
              aria-label="Number of days"
              className={`${field} h-11 w-28`}
            />
            {QUICK_DAYS.filter((d) => d <= maxDays).map((d) => (
              <button key={d} onClick={() => setDays(d)} className={chip(dayCount === d)}>
                {daysText(d)}
              </button>
            ))}
            {!QUICK_DAYS.includes(maxDays) && readings.length > 0 && (
              <button onClick={() => setDays(maxDays)} className={chip(dayCount === maxDays)}>
                One chapter a day
              </button>
            )}
          </div>
          {readings.length > 0 && (
            <p className="mt-3 text-sm text-subtle">
              {readings.length} chapters over {daysText(plan.length)}: about {perDay < 1.05 ? 'one chapter' : `${Math.round(perDay * 10) / 10} chapters`} a day.
              {tooMuch && <strong className="block font-medium text-[#b3261e] dark:text-[#f2b8b5]">That’s more than {PLAN_LIMITS.readingsPerDay} chapters a day. Choose more days.</strong>}
            </p>
          )}
        </section>

        {plan.length > 0 && (
          <section>
            <h2 className="mb-2 font-semibold">Preview</h2>
            <ol className="divide-y divide-line rounded-3xl bg-card">
              {plan.slice(0, 3).map((d, i) => (
                <li key={i} className="flex gap-3 px-4 py-3 text-sm">
                  <span className="w-14 shrink-0 text-muted">Day {i + 1}</span>
                  <span>{dayLabel(d)}</span>
                </li>
              ))}
              {plan.length > 3 && (
                <li className="flex gap-3 px-4 py-3 text-sm">
                  <span className="w-14 shrink-0 text-muted">Day {plan.length}</span>
                  <span>{dayLabel(plan[plan.length - 1])}</span>
                </li>
              )}
            </ol>
          </section>
        )}

        {available !== false && (
          <section>
            {error && <p className="mb-3 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
            <ShareAs action="Share this plan" icon={<Send size={18} />} busy={busy} onShare={publish} />
            <p className="mt-3 text-center text-xs text-muted">Everyone can see and follow plans you share. You can remove yours at any time.</p>
          </section>
        )}
      </main>
    </div>
  );
}
