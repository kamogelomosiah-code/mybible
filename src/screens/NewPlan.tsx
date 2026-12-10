import { ArrowLeft, Check, Plus, Send, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { daysText, PlanPicture } from '../components/PlanParts.tsx';
import { ShareAs } from '../components/ShareAs.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { BOOKS, CHAPTER_COUNT } from '../data/books.ts';
import { refreshMe } from '../lib/me.ts';
import { BOOK_GROUPS, chaptersOf, cleanDays, dayLabel, PLAN_LIMITS, PLAN_PICTURES, spread, type Reading } from '../lib/plan.ts';
import { sharePlan, useSharedPlansAvailable } from '../lib/planApi.ts';
import { startPlan } from '../lib/planProgress.ts';
import { link, navigate, planPath } from '../lib/router.ts';

const field = 'w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';
const small = 'rounded-xl border-2 border-line bg-page px-2 text-sm outline-none focus:border-accent';
const QUICK_DAYS = [7, 30, 90, 365];

interface DraftDay {
  title: string;
  readings: Reading[];
}
const newDay = (book = 'PSA', chapter = 1): DraftDay => ({ title: '', readings: [{ book, chapter }] });

/**
 * Make a reading plan and share it. Two ways: whole books spread over a number of days, or day by day, choosing the
 * passages and a title for each day (like the starter plans). Shared plans are checked by an admin before others see them.
 */
export function NewPlan() {
  const available = useSharedPlansAvailable();
  const [mode, setMode] = useState<'books' | 'days'>('days');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [picture, setPicture] = useState<string>('');
  const [books, setBooks] = useState<string[]>(['MRK']);
  const [days, setDays] = useState(16);
  const [draft, setDraft] = useState<DraftDay[]>([newDay('PSA', 23), newDay('PSA', 46), newDay('PSA', 121)]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Whole books: always in Bible order, whatever order they were tapped in.
  const ordered = useMemo(() => BOOKS.map((b) => b.code).filter((c) => books.includes(c)), [books]);
  const readings = useMemo(() => chaptersOf(ordered), [ordered]);
  const maxDays = Math.max(1, Math.min(PLAN_LIMITS.days, readings.length));
  const dayCount = Math.min(Math.max(1, days || 1), maxDays);
  const bookPlan = useMemo(() => (readings.length ? spread(readings, dayCount) : []), [readings, dayCount]);
  const perDay = readings.length / Math.max(1, bookPlan.length);
  const tooMuch = bookPlan.some((d) => d.length > PLAN_LIMITS.readingsPerDay);

  const plan = mode === 'books' ? bookPlan : draft.map((d) => d.readings.map((r) => (r.from ? r : { book: r.book, chapter: r.chapter })));
  const dayTitles = mode === 'days' && draft.some((d) => d.title.trim()) ? draft.map((d) => d.title.trim()) : undefined;

  const toggle = (code: string) => setBooks((b) => (b.includes(code) ? b.filter((x) => x !== code) : [...b, code]));
  const pickGroup = (g: string[]) => {
    const n = chaptersOf(g).length;
    setBooks(g);
    setDays(n <= 60 ? n : n <= 300 ? 90 : 365);
  };
  const groupOn = (g: string[]) => g.length === ordered.length && g.every((c) => books.includes(c));

  const editDay = (i: number, change: (d: DraftDay) => DraftDay) => setDraft((all) => all.map((d, k) => (k === i ? change(d) : d)));
  const editReading = (i: number, j: number, r: Partial<Reading>) =>
    editDay(i, (d) => ({ ...d, readings: d.readings.map((x, k) => (k === j ? tidy({ ...x, ...r }) : x)) }));

  const publish = async (name: string) => {
    if (!title.trim()) return setError('Give your plan a name');
    if (!plan.length) return setError('Choose what to read');
    if (mode === 'books' && tooMuch) return setError(`That’s more than ${PLAN_LIMITS.readingsPerDay} chapters a day. Choose more days`);
    if (!cleanDays(plan)) return setError('Check the passages: each day needs at least one, and verse numbers must go up');
    setError('');
    setBusy(true);
    try {
      const made = await sharePlan({ title: title.trim(), description: description.trim(), days: plan, dayTitles, illustration: picture || undefined, name });
      startPlan(made.id);
      refreshMe();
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
          <IconLink href={link('/explore')} label="Explore">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">New reading plan</span>}
      />
      <main className="mx-auto max-w-2xl space-y-8 px-5 pt-8 lg:pt-12">
        {available === false && (
          <p className="rounded-2xl bg-card p-4 text-subtle">Sharing plans isn’t switched on for this site yet. You can still follow the plans on the Plans page.</p>
        )}
        <section className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Name of the plan</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={PLAN_LIMITS.title} placeholder="e.g. Courage for hard seasons" className={`${field} h-12`} />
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
          <h2 className="mb-1 font-semibold">
            Picture <span className="text-sm font-normal text-muted">(optional)</span>
          </h2>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
            <button onClick={() => setPicture('')} aria-pressed={!picture} className={`flex h-16 w-28 shrink-0 items-center justify-center rounded-2xl border-2 text-xs ${!picture ? 'border-accent' : 'border-transparent bg-card'}`}>
              None
            </button>
            {PLAN_PICTURES.map((p) => (
              <button key={p} onClick={() => setPicture(p)} aria-pressed={picture === p} aria-label={`Picture: ${p.replace('-', ' ')}`} className={`relative h-16 w-28 shrink-0 overflow-hidden rounded-2xl border-2 ${picture === p ? 'border-accent' : 'border-transparent'}`}>
                <PlanPicture name={p} className="h-full" />
                {picture === p && (
                  <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-on-accent">
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-2 font-semibold">What to read</h2>
          <div role="tablist" className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-card p-1">
            {(
              [
                ['days', 'Day by day'],
                ['books', 'Whole books'],
              ] as const
            ).map(([m, label]) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`h-10 rounded-full text-sm font-medium ${mode === m ? 'bg-tonal text-on-tonal shadow-sm' : 'text-subtle'}`}>
                {label}
              </button>
            ))}
          </div>

          {mode === 'days' ? (
            <>
              <p className="mb-3 text-sm text-subtle">Choose the passages for each day, and give each day a short title if you like. Leave the verses empty to read the whole chapter.</p>
              <ol className="space-y-3">
                {draft.map((d, i) => (
                  <li key={i} className="rounded-3xl bg-card p-4">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="shrink-0 text-xs font-semibold uppercase tracking-widest text-accent">Day {i + 1}</span>
                      <input
                        value={d.title}
                        onChange={(e) => editDay(i, (x) => ({ ...x, title: e.target.value }))}
                        maxLength={PLAN_LIMITS.dayTitle}
                        placeholder="Title (optional)"
                        aria-label={`Day ${i + 1} title`}
                        className={`${small} h-9 min-w-0 flex-1`}
                      />
                      {draft.length > 1 && (
                        <button onClick={() => setDraft((all) => all.filter((_, k) => k !== i))} aria-label={`Remove day ${i + 1}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tonal">
                          <X size={17} />
                        </button>
                      )}
                    </div>
                    <ul className="space-y-2">
                      {d.readings.map((r, j) => (
                        <li key={j} className="space-y-1.5 rounded-2xl bg-page/60 p-2">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={r.book}
                              onChange={(e) => editReading(i, j, { book: e.target.value, chapter: 1, from: undefined, to: undefined })}
                              aria-label="Book"
                              className={`${small} h-9 min-w-0 flex-1`}
                            >
                              {BOOKS.map((b) => (
                                <option key={b.code} value={b.code}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                            <span className="text-xs text-muted">Ch.</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={CHAPTER_COUNT[r.book]}
                              value={r.chapter}
                              onChange={(e) => editReading(i, j, { chapter: Math.floor(Number(e.target.value)) || 1 })}
                              aria-label="Chapter"
                              className={`${small} h-9 w-16`}
                            />
                            {d.readings.length > 1 && (
                              <button onClick={() => editDay(i, (x) => ({ ...x, readings: x.readings.filter((_, k) => k !== j) }))} aria-label="Remove passage" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tonal">
                                <X size={15} />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-muted">Verses</span>
                            <input type="number" inputMode="numeric" min={1} value={r.from ?? ''} placeholder="all" onChange={(e) => editReading(i, j, { from: Math.floor(Number(e.target.value)) || undefined })} aria-label="From verse" className={`${small} h-9 w-16`} />
                            <span className="text-sm text-muted">to</span>
                            <input type="number" inputMode="numeric" min={1} value={r.to ?? ''} placeholder="end" onChange={(e) => editReading(i, j, { to: Math.floor(Number(e.target.value)) || undefined })} aria-label="To verse" className={`${small} h-9 w-16`} />
                          </div>
                        </li>
                      ))}
                    </ul>
                    {d.readings.length < PLAN_LIMITS.readingsPerDay && (
                      <button
                        onClick={() => editDay(i, (x) => ({ ...x, readings: [...x.readings, nextReading(x.readings[x.readings.length - 1])] }))}
                        className="mt-2 inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal"
                      >
                        <Plus size={15} /> Add a passage
                      </button>
                    )}
                    <p className="mt-1 text-xs text-muted">{dayLabel(d.readings)}</p>
                  </li>
                ))}
              </ol>
              {draft.length < PLAN_LIMITS.days && (
                <button
                  onClick={() => setDraft((all) => [...all, { title: '', readings: [nextReading(all[all.length - 1]?.readings.at(-1))] }])}
                  className="mt-3 inline-flex h-11 items-center gap-1.5 rounded-full bg-tonal px-5 text-sm font-medium text-on-tonal"
                >
                  <Plus size={17} /> Add a day
                </button>
              )}
            </>
          ) : (
            <>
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
              <h3 className="mb-1 mt-6 font-semibold">How many days?</h3>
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
                  {readings.length} chapters over {daysText(bookPlan.length)}: about {perDay < 1.05 ? 'one chapter' : `${Math.round(perDay * 10) / 10} chapters`} a day.
                  {tooMuch && <strong className="block font-medium text-[#b3261e] dark:text-[#f2b8b5]">That’s more than {PLAN_LIMITS.readingsPerDay} chapters a day. Choose more days.</strong>}
                </p>
              )}
            </>
          )}
        </section>

        {mode === 'books' && bookPlan.length > 0 && (
          <section>
            <h2 className="mb-2 font-semibold">Preview</h2>
            <ol className="divide-y divide-line rounded-3xl bg-card">
              {bookPlan.slice(0, 3).map((d, i) => (
                <li key={i} className="flex gap-3 px-4 py-3 text-sm">
                  <span className="w-14 shrink-0 text-muted">Day {i + 1}</span>
                  <span>{dayLabel(d)}</span>
                </li>
              ))}
              {bookPlan.length > 3 && (
                <li className="flex gap-3 px-4 py-3 text-sm">
                  <span className="w-14 shrink-0 text-muted">Day {bookPlan.length}</span>
                  <span>{dayLabel(bookPlan[bookPlan.length - 1])}</span>
                </li>
              )}
            </ol>
          </section>
        )}

        {available !== false && (
          <section>
            {error && <p className="mb-3 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
            <ShareAs action="Send for review" icon={<Send size={18} />} busy={busy} onShare={publish} />
            <p className="mt-3 text-center text-xs leading-relaxed text-muted">
              Every shared plan is checked before it appears for everyone, usually within a day. You can follow it yourself straight away, and remove it at any time.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

/** Keeps the chapter within the book while a passage is typed. Verse numbers are checked when the plan is sent. */
function tidy(r: Reading): Reading {
  const chapter = Math.min(Math.max(1, r.chapter), CHAPTER_COUNT[r.book] ?? 1);
  const from = r.from && r.from >= 1 ? Math.min(r.from, 200) : undefined;
  const to = r.to && r.to >= 1 ? Math.min(r.to, 200) : undefined;
  return { book: r.book, chapter, ...(from ? { from } : {}), ...(to ? { to } : {}) };
}

/** A sensible next passage: the following chapter of the same book. */
function nextReading(last?: Reading): Reading {
  if (!last) return { book: 'PSA', chapter: 1 };
  return last.chapter < (CHAPTER_COUNT[last.book] ?? 1) ? { book: last.book, chapter: last.chapter + 1 } : { book: last.book, chapter: last.chapter };
}
