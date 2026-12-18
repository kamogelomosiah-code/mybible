import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { STARTER_PLANS } from '../data/plans.ts';
import { summarize, type PlanSummary } from '../lib/plan.ts';
import { activePlans, listSharedPlans, onPlansChange, useSharedPlansAvailable } from '../lib/planApi.ts';
import { usePlans } from '../lib/planProgress.ts';
import { link } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';
import { ActivePlanCard, PlanTile } from './PlanParts.tsx';

/** The Plans tab on the home page: plans in progress, starter plans, and plans readers shared. */
export function PlansTab() {
  const progress = usePlans();
  const active = activePlans(progress.items);
  const shared = useSharedPlansAvailable();
  const account = useAccount();
  const [plans, setPlans] = useState<PlanSummary[] | null>(null);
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

  useEffect(() => {
    if (shared) void load();
  }, [shared, load, account.user?.uid]);
  useEffect(() => onPlansChange(() => void load()), [load]);

  const following = new Set(Object.keys(progress.items));

  return (
    <div className="space-y-9">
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

      <section>
        <h2 className="mb-1 text-xl font-semibold">Start a plan</h2>
        <p className="mb-4 text-sm text-subtle">A little each day. Your progress stays on this device{account.user ? ' and your account' : ''}.</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {STARTER_PLANS.filter((p) => !following.has(p.id)).map((p) => (
            <li key={p.id}>
              <PlanTile plan={summarize(p)} />
            </li>
          ))}
        </ul>
      </section>

      {shared !== false && (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">Shared by readers</h2>
              <p className="text-sm text-subtle">Plans other readers made.</p>
            </div>
            <a
              href={link('/plans/new')}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm hover:brightness-110"
            >
              <Plus size={17} />
              New plan
            </a>
          </div>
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
            <p className="rounded-3xl bg-card px-6 py-8 text-center text-subtle">No shared plans yet. Make the first one and share it with friends.</p>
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
