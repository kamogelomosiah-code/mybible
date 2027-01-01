import { ArrowRight, Clock, PenLine, Plus, ShieldCheck, Wrench } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ARTICLES } from '../data/explore.ts';
import { BOOKS } from '../data/books.ts';
import { BOOK_DESCRIPTIONS } from '../data/bookDescriptions.ts';
import { STARTER_PLANS } from '../data/plans.ts';
import { SermonsSection } from './Sermons.tsx';
import { SeasonsSection } from './Seasons.tsx';
import { ArticleCard } from '../screens/ArticleScreen.tsx';
import { useMe } from '../lib/me.ts';
import { PLAN_TOPICS, summarize, type PlanSummary, type PlanTopic } from '../lib/plan.ts';
import { activePlans, listSharedPlans, myPlans, onPlansChange, useSharedPlansAvailable } from '../lib/planApi.ts';
import { usePlans } from '../lib/planProgress.ts';
import { link, planPath } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';
import { ActivePlanCard, daysText, PlanPicture, PlanTile } from './PlanParts.tsx';
import { LibraryBrowse } from '../screens/Library.tsx';
import { DailyStorySection } from './DailyStorySection.tsx';
import { ScrollGuideSection } from './ScrollGuideSection.tsx';

/** The Plans tab on the home page: plans in progress, starter plans by theme, and plans readers made (once approved). */
export function PlansTab() {
  const progress = usePlans();
  const active = activePlans(progress.items);
  const shared = useSharedPlansAvailable();
  const account = useAccount();
  const me = useMe();
  const [topic, setTopic] = useState<PlanTopic | 'all'>('all');
  const [plans, setPlans] = useState<PlanSummary[] | null>(null);
  const [mine, setMine] = useState<PlanSummary[]>([]);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback(async (p = 1) => {
    setError('');
    try {
      const r = await listSharedPlans(p);
      setPlans((old) => (p === 1 ? r.plans : [...(old ?? []), ...r.plans.filter((x) => !old?.some((y) => y.id === x.id))]));
      setMore(r.more);
      setPage(p);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  const loadMine = useCallback(() => {
    if (account.user) myPlans().then(setMine, () => setMine([]));
    else setMine([]);
  }, [account.user]);

  useEffect(() => {
    if (shared) void load();
  }, [shared, load, account.user?.uid]);
  useEffect(() => {
    if (shared) loadMine();
  }, [shared, loadMine]);
  useEffect(() => onPlansChange(() => (void load(), loadMine())), [load, loadMine]);

  const following = new Set(Object.keys(progress.items));
  const starters = STARTER_PLANS.filter((p) => !following.has(p.id) && (topic === 'all' || p.topic === topic));
  const featured = topic === 'all' ? STARTER_PLANS.find((p) => p.id === 'big-story-14' && !following.has(p.id)) : undefined;
  const waiting = mine.filter((p) => p.status !== 'approved');

  const chip = (on: boolean) => `h-9 shrink-0 rounded-full px-4 text-sm font-medium transition ${on ? 'bg-ink text-page' : 'bg-card text-subtle hover:bg-tonal'}`;

  return (
    <div className="space-y-10">
      <LibraryBrowse />
      <DailyStorySection />
      <a href={link('/tools')} className="flex items-center gap-3 rounded-3xl bg-card p-5 transition hover:bg-tonal">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tonal text-accent"><Wrench size={20} /></span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">Handy tools</span><span className="block text-sm text-subtle">Word counter, QR codes, PDF tools, and more</span></span>
        <ArrowRight size={18} className="text-muted" />
      </a>
      <section>
        <h2 className="mb-1 text-xl font-semibold">Books of the Bible</h2>
        <p className="mb-4 text-sm text-subtle">A quick introduction to every book. Choose one to start reading.</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {BOOKS.map((book) => (
            <li key={book.code}>
              <a href={link(`/books/${book.code}`)} className="block h-full rounded-3xl bg-card p-4 transition hover:bg-tonal/60">
                <span className="font-semibold">{book.name}</span>
                <span className="mt-1 block text-sm leading-relaxed text-subtle">{BOOK_DESCRIPTIONS[book.code]}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 text-xl font-semibold">Reading for how you feel</h2>
        <p className="mb-4 text-sm text-subtle">Choose a short plan for the season you’re in.</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            ['Feeling anxious', 'peace-7'],
            ['Grieving or carrying a lot', 'psalms-hard-days'],
            ['Looking for hope', 'promised-kept-7'],
            ['Trying to forgive', 'forgiveness-7'],
            ['Wanting joy in a hard season', 'philippians-4'],
          ].map(([feeling, id]) => {
            const plan = STARTER_PLANS.find((item) => item.id === id);
            return plan ? (
              <li key={id} className="rounded-3xl bg-card p-4">
                <p className="mb-2 text-sm font-medium text-subtle">{feeling}</p>
                <PlanTile plan={summarize(plan)} />
              </li>
            ) : null;
          })}
        </ul>
      </section>

      {me?.admin && (
        <a href={link('/admin')} className="flex items-center gap-3 rounded-3xl bg-tonal px-5 py-4 text-on-tonal transition hover:brightness-95">
          <ShieldCheck size={22} className="shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Review shared plans</span>
            <span className="block text-sm opacity-80">{me.pending ? `${me.pending} waiting for your approval` : 'Nothing waiting right now'}</span>
          </span>
          <ArrowRight size={18} className="shrink-0" />
        </a>
      )}

      {active.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Your plans</h2>
          <div className="grid gap-3 xl:grid-cols-2">
            {active.map((a) => (
              <ActivePlanCard key={a.plan.id} {...a} />
            ))}
          </div>
        </section>
      )}

      {!following.has('bible-in-a-year') && !following.has('bible-in-6-months') && (
        <section className="rounded-[28px] bg-tonal p-5 text-on-tonal sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-widest">Read the entire Bible</p>
          <p className="mt-1 text-lg font-semibold leading-snug">Every chapter, Genesis to Revelation, with a short guide each day.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {[
              ['bible-in-a-year', 'In a year', 'About 15 minutes a day'],
              ['bible-in-6-months', 'In 6 months', 'About 25 minutes a day'],
            ].map(([id, title, note]) => (
              <a key={id} href={link(planPath(id))} className="flex items-center justify-between gap-3 rounded-2xl bg-page px-4 py-3 text-ink transition hover:brightness-95">
                <span className="min-w-0">
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-subtle">{note}</span>
                </span>
                <ArrowRight size={18} className="shrink-0 text-accent" />
              </a>
            ))}
          </div>
        </section>
      )}

      <SeasonsSection />

      <SermonsSection />

      <ScrollGuideSection />

      <section>
        <h2 className="mb-1 text-xl font-semibold">Read and reflect</h2>
        <p className="mb-4 text-sm text-subtle">Short reads to help you find your way around the Bible.</p>
        <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-2 lg:mx-0 lg:px-0">
          {ARTICLES.map((a) => (
            <li key={a.slug} className="shrink-0">
              <ArticleCard article={a} wide />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 text-xl font-semibold">Reading plans</h2>
        <p className="mb-4 text-sm text-subtle">A little each day, with a short guide to every reading. Your progress stays on this device{account.user ? ' and your account' : ''}.</p>
        <div role="tablist" aria-label="Themes" className="-mx-1 mb-4 flex flex-wrap gap-2 px-1">
          <button role="tab" aria-selected={topic === 'all'} onClick={() => setTopic('all')} className={`${chip(topic === 'all')} px-3 text-xs sm:text-sm`}>
            All
          </button>
          {PLAN_TOPICS.map((t) => (
            <button key={t.id} role="tab" aria-selected={topic === t.id} onClick={() => setTopic(t.id)} className={`${chip(topic === t.id)} px-3 text-xs sm:text-sm`}>
              {t.label}
            </button>
          ))}
        </div>
        {featured && (
          <a href={link(planPath(featured.id))} className="mb-3 block overflow-hidden rounded-[28px] bg-card transition hover:bg-tonal/60 sm:flex">
            <PlanPicture name={featured.illustration} className="aspect-[16/7] sm:aspect-auto sm:w-1/2" />
            <div className="p-5 sm:flex sm:w-1/2 sm:flex-col sm:justify-center sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">New here? Start with this</p>
              <p className="mt-1.5 text-lg font-semibold leading-snug">{featured.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-subtle">{featured.description}</p>
              <span className="mt-4 inline-flex h-10 w-fit items-center gap-1 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent">
                Take a look <ArrowRight size={15} />
              </span>
            </div>
          </a>
        )}
        <ul className="grid gap-3 sm:grid-cols-2">
          {starters
            .filter((p) => p !== featured)
            .map((p) => (
              <li key={p.id}>
                <PlanTile plan={summarize(p)} />
              </li>
            ))}
        </ul>
        {starters.length === 0 && <p className="rounded-3xl bg-card px-6 py-8 text-center text-subtle">You’re following every plan in this group.</p>}
      </section>

      {shared !== false && (
        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">From the community</h2>
              <p className="text-sm text-subtle">Plans readers made, checked before they appear here.</p>
            </div>
            <a
              href={link('/plans/new')}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm hover:brightness-110"
            >
              <Plus size={17} />
              New plan
            </a>
          </div>

          {waiting.length > 0 && (
            <div className="mb-4 rounded-3xl bg-card p-4">
              <p className="mb-2 px-1 text-sm font-semibold">Plans you shared</p>
              <ul className="divide-y divide-line">
                {waiting.map((p) => (
                  <li key={p.id}>
                    <a href={link(planPath(p.id))} className="flex items-center gap-3 px-1 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.title}</span>
                        <span className="block truncate text-xs text-muted">{p.status === 'rejected' ? p.reason || 'Not approved. Open it to see why.' : `${daysText(p.dayCount)} · usually checked within a day`}</span>
                      </span>
                      <StatusChip status={p.status} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error ? (
            <div className="rounded-2xl bg-card p-4 text-center">
              <p className="mb-3">{error}</p>
              <button onClick={() => load()} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
                Try again
              </button>
            </div>
          ) : !plans ? (
            <div className="grid gap-3 sm:grid-cols-2" aria-label="Loading">
              {[0, 1].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-3xl bg-card" />
              ))}
            </div>
          ) : plans.length === 0 ? (
            <a href={link('/plans/new')} className="flex flex-col items-center rounded-3xl bg-card px-6 py-8 text-center transition hover:bg-tonal/60">
              <PenLine size={22} className="mb-2 text-accent" />
              <span className="font-semibold">Make the first one</span>
              <span className="mt-1 text-sm text-subtle">Pick the passages, give each day a title, and share it. We check every plan before it goes up.</span>
            </a>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {plans.map((p) => (
                <li key={p.id}>
                  <PlanTile plan={p} byline={p.mine ? 'by you' : `by ${p.name}`} />
                </li>
              ))}
            </ul>
          )}
          {more && (
            <div className="mt-5 flex justify-center">
              <button onClick={() => load(page + 1)} className="h-11 rounded-full bg-tonal px-6 text-sm font-medium text-on-tonal">
                Show more
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function StatusChip({ status }: { status?: PlanSummary['status'] }) {
  if (!status) return null;
  const look =
    status === 'approved'
      ? 'bg-[#dcefd9] text-[#1f4d23] dark:bg-[#23402a] dark:text-[#cfe9cf]'
      : status === 'rejected'
        ? 'bg-[#f9dedc] text-[#8c1d18] dark:bg-[#4a2423] dark:text-[#f2b8b5]'
        : 'bg-tonal text-on-tonal';
  return (
    <span className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold ${look}`}>
      {status === 'pending' && <Clock size={12} />}
      {status === 'approved' ? 'Approved' : status === 'rejected' ? 'Not approved' : 'Waiting for review'}
    </span>
  );
}
