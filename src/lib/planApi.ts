// Reading plans readers shared. Starter plans ship with the app; shared ones come from the server and are kept on this
// device once opened, so a plan someone follows still works offline.
import { useEffect, useState } from 'react';
import { serverInfo } from '../cloud/api.ts';
import { API_URL } from '../config.ts';
import { STARTER_BY_ID } from '../data/plans.ts';
import { call } from './http.ts';
import { cleanDays, type Plan, type PlanSummary, type Reading } from './plan.ts';
import type { PlanProgress } from './types.ts';

const CACHE = 'app.planCache';
const MAX_CACHED = 60;

function readCache(): Record<string, Plan> {
  try {
    return JSON.parse(localStorage.getItem(CACHE) || '{}') as Record<string, Plan>;
  } catch {
    return {};
  }
}

function remember(plan: Plan) {
  const all = readCache();
  delete all[plan.id];
  const next = { [plan.id]: plan, ...all };
  try {
    localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries(Object.entries(next).slice(0, MAX_CACHED))));
  } catch {
    /* storage full: the plan is fetched again next time */
  }
}

function forget(id: string) {
  const all = readCache();
  delete all[id];
  localStorage.setItem(CACHE, JSON.stringify(all));
}

/** A plan we already have without asking the server: a starter plan, or a shared one opened before. */
export function knownPlan(id: string): Plan | null {
  if (STARTER_BY_ID[id]) return STARTER_BY_ID[id];
  const cached = typeof localStorage === 'undefined' ? null : readCache()[id];
  const days = cached && cleanDays(cached.days);
  return cached && days ? { ...cached, days } : null;
}

export const listSharedPlans = (page = 1) => call<{ plans: PlanSummary[]; more: boolean }>('GET', `/api/plans?page=${page}`);

export async function fetchPlan(id: string): Promise<Plan> {
  const { plan } = await call<{ plan: Plan }>('GET', `/api/plans/${encodeURIComponent(id)}`);
  const days = cleanDays(plan.days);
  if (!days) throw new Error('That plan can’t be opened');
  const clean = { ...plan, days };
  remember(clean);
  return clean;
}

export interface NewPlan {
  title: string;
  description: string;
  days: Reading[][];
  dayTitles?: string[];
  illustration?: string;
  name: string;
}

/** Plans this reader shared, with where each is in review. */
export const myPlans = () => call<{ plans: PlanSummary[] }>('GET', '/api/plans/mine').then((r) => r.plans);

/** The signed-in reader's profile id, whether they review plans, and how many are waiting. */
export type VerifyState = 'verified' | 'pending' | 'none';
export const meStatus = () => call<{ author: string; admin: boolean; pending: number; verify?: VerifyState }>('GET', '/api/me');
/** Ask an admin to verify you, so you can post to the community board. */
export const requestVerify = (note: string) => call<{ verify: VerifyState }>('POST', '/api/verify', { note }).then((r) => r.verify);
export interface VerifyRequest {
  id: string;
  email: string;
  name: string;
  note: string;
  at: number;
}
export const pendingReaders = () => call<{ readers: VerifyRequest[] }>('GET', '/api/admin/verify').then((r) => r.readers);
export const reviewReader = (id: string, decision: 'approve' | 'reject') => call<{ ok: true }>('POST', `/api/admin/verify/${encodeURIComponent(id)}`, { decision });
export const reviewGroup = (id: string, decision: 'approve' | 'reject') => call<{ ok: true }>('POST', `/api/admin/groups/${encodeURIComponent(id)}`, { decision });
export const pendingPlans = () => call<{ plans: Plan[] }>('GET', '/api/admin/plans').then((r) => r.plans);
export async function reviewPlan(id: string, decision: 'approve' | 'reject', reason = ''): Promise<Plan> {
  const { plan } = await call<{ plan: Plan }>('POST', `/api/admin/plans/${encodeURIComponent(id)}`, { decision, reason });
  plansChanged();
  return plan;
}

export async function sharePlan(p: NewPlan): Promise<Plan> {
  const { plan } = await call<{ plan: Plan }>('POST', '/api/plans', p);
  remember(plan);
  plansChanged();
  return plan;
}

export async function deleteSharedPlan(id: string): Promise<void> {
  await call('DELETE', `/api/plans/${encodeURIComponent(id)}`);
  forget(id);
  plansChanged();
}

const listeners = new Set<() => void>();
export const onPlansChange = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const plansChanged = () => listeners.forEach((l) => l());

/** A plan by id: at once when it's known here, otherwise from the server. */
export function usePlan(id: string): { plan: Plan | null; error: string } {
  const [state, setState] = useState(() => ({ id, plan: knownPlan(id), error: '' }));
  const current = state.id === id ? state : { id, plan: knownPlan(id), error: '' };
  useEffect(() => {
    let live = true;
    if (STARTER_BY_ID[id]) return;
    // Refresh shared plans quietly, so a removed plan or a newer copy shows up.
    fetchPlan(id).then(
      (plan) => live && setState({ id, plan, error: '' }),
      (e: Error) => live && setState((s) => ({ id, plan: s.id === id ? s.plan : knownPlan(id), error: e.message })),
    );
    return () => {
      live = false;
    };
  }, [id]);
  return { plan: current.plan, error: current.plan ? '' : current.error };
}

/** null while we ask the server, then whether readers can share plans here. */
export function useSharedPlansAvailable(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    serverInfo(API_URL).then((i) => live && setOn(Boolean(i?.plans)));
    return () => {
      live = false;
    };
  }, []);
  return on;
}

/** Plans this reader follows that are known on this device and not finished, most recently used first. */
export function activePlans(items: Record<string, PlanProgress>): { plan: Plan; progress: PlanProgress; day: number }[] {
  const out: { plan: Plan; progress: PlanProgress; day: number }[] = [];
  for (const [id, progress] of Object.entries(items)) {
    const plan = knownPlan(id);
    if (!plan) continue;
    const done = new Set(progress.done);
    const day = plan.days.findIndex((_, i) => !done.has(i + 1)) + 1;
    if (day > 0) out.push({ plan, progress, day });
  }
  return out.sort((a, b) => b.progress.at - a.progress.at);
}

/** Share a plan's address (the share menu on phones, the clipboard elsewhere). Returns 'copied' when it was copied. */
export async function sharePlanLink(plan: { id: string; title: string; description: string }, url: string): Promise<'shared' | 'copied' | 'cancelled'> {
  try {
    if (navigator.share) {
      await navigator.share({ title: plan.title, text: `${plan.title}: a Bible reading plan. ${plan.description}`.trim(), url });
      return 'shared';
    }
    await navigator.clipboard.writeText(`${plan.title}\n${url}`);
    return 'copied';
  } catch {
    return 'cancelled';
  }
}
