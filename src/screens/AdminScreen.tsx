import { Activity, ArrowLeft, Check, ImagePlus, RefreshCw, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { daysText, PlanPicture } from '../components/PlanParts.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { useMe, refreshMe } from '../lib/me.ts';
import { dayLabel, type Plan } from '../lib/plan.ts';
import { pendingPlans, pendingReaders, reviewGroup, reviewPlan, reviewReader, type VerifyRequest } from '../lib/planApi.ts';
import { pendingGroups, type Group } from '../lib/community.ts';
import { groupPath, link, profilePath } from '../lib/router.ts';
import { timeAgo } from '../lib/time.ts';
import { useAccount } from '../state/account.tsx';
import { call } from '../lib/http.ts';
import { defaultSiteIcon, resetSiteIcon, uploadSiteIcon, type SiteIconSettings } from '../lib/siteIcon.ts';
import { BookAdminManager } from './Library.tsx';
import { listPostReports, resolvePostReport, type PostReport } from '../lib/community.ts';

/** The admin's review queue: plans readers shared, waiting to be approved before everyone can see them. */
export function AdminScreen() {
  const account = useAccount();
  const me = useMe();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ title: string; approved: boolean }[]>([]);

  useEffect(() => {
    if (!me?.admin) return;
    let live = true;
    pendingPlans().then(
      (p) => live && setPlans(p),
      (e) => live && setError((e as Error).message),
    );
    return () => {
      live = false;
    };
  }, [me?.admin]);

  const decide = async (plan: Plan, approve: boolean, reason: string) => {
    await reviewPlan(plan.id, approve ? 'approve' : 'reject', reason);
    refreshMe();
    setPlans((p) => p?.filter((x) => x.id !== plan.id) ?? null);
    setDone((d) => [{ title: plan.title, approved: approve }, ...d]);
  };

  let body;
  if (!account.ready || (account.user && !me)) body = <div className="h-32 animate-pulse rounded-3xl bg-card" aria-label="Loading" />;
  else if (!account.user || !me?.admin)
    body = (
      <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">
        This page is for the site’s admins.{' '}
        {!account.user && (
          <a href={link('/signin')} className="font-medium text-accent underline-offset-2 hover:underline">
            Sign in
          </a>
        )}
      </p>
    );
  else if (error) body = <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{error}</p>;
  else if (!plans) body = <div className="h-32 animate-pulse rounded-3xl bg-card" aria-label="Loading" />;
  else
    body = (
      <>
        {done.length > 0 && (
          <ul className="mb-4 space-y-1 text-sm text-subtle">
            {done.map((d, i) => (
              <li key={i} className="flex items-center gap-2">
                {d.approved ? <Check size={15} className="text-accent" /> : <X size={15} />} {d.title}: {d.approved ? 'approved, now visible to everyone' : 'declined'}
              </li>
            ))}
          </ul>
        )}
        {plans.length === 0 ? (
          <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">All caught up. New plans readers share will wait here for you.</p>
        ) : (
          <ul className="space-y-4">
            {plans.map((p) => (
              <li key={p.id}>
                <ReviewCard plan={p} onDecide={decide} />
              </li>
            ))}
          </ul>
        )}
      </>
    );

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href={link('/explore')} label="Explore">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">Admin review</span>}
      />
      <main className="mx-auto max-w-2xl px-5 pt-8 lg:pt-12">
        <div className="mb-6 flex items-start gap-3">
          <ShieldCheck size={24} className="mt-0.5 shrink-0 text-accent" />
          <p className="text-[15px] leading-relaxed text-subtle">
            New communities, readers asking to post on the board, and shared plans all wait here for you. Plans readers share appear for everyone only after you approve them. Check the title, description and readings, then approve or decline. If you decline, say why: the
            author sees your note.
          </p>
        </div>
        {me?.admin && <TrafficDashboard />}
        {me?.admin && <SiteIconManager />}
        {me?.admin && <BookAdminManager />}
        {me?.admin && <ReviewQueues />}
        {me?.admin && <PostReportQueue />}
        <h2 className="mb-3 mt-10 text-lg font-semibold">Plans</h2>
        {body}
      </main>
    </div>
  );
}

interface TrafficDay {
  date: string;
  apiRequests: number;
  pageViews: number;
  incomingBytes: number;
  outgoingBytes: number;
  errors: number;
  popularPages: { path: string; count: number }[];
  endpoints: { path: string; count: number }[];
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function TrafficDashboard() {
  const [days, setDays] = useState<TrafficDay[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await call<{ days: TrafficDay[] }>('GET', '/api/admin/analytics');
      setDays(result.days);
    } catch (reason) {
      setError((reason as Error).message || 'Traffic could not be loaded.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void refresh(); }, []);

  const totals = (days ?? []).reduce((sum, day) => ({
    apiRequests: sum.apiRequests + day.apiRequests,
    pageViews: sum.pageViews + day.pageViews,
    incomingBytes: sum.incomingBytes + day.incomingBytes,
    outgoingBytes: sum.outgoingBytes + day.outgoingBytes,
    errors: sum.errors + day.errors,
  }), { apiRequests: 0, pageViews: 0, incomingBytes: 0, outgoingBytes: 0, errors: 0 });

  return (
    <section className="mb-8 rounded-3xl bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Activity size={19} className="text-accent" />Traffic overview</h2>
          <p className="mt-1 text-sm text-subtle">Anonymous page views and API traffic, grouped by day. Counts are kept in memory and reset when the server restarts; no visitor addresses are stored.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} aria-label="Refresh traffic" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tonal text-on-tonal disabled:opacity-50">
          <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      {!days && !error ? (
        <div className="mt-5 h-20 animate-pulse rounded-2xl bg-page" aria-label="Loading traffic" />
      ) : days && (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              ['Page views', totals.pageViews],
              ['API requests', totals.apiRequests],
              ['Incoming', formatBytes(totals.incomingBytes)],
              ['Outgoing', formatBytes(totals.outgoingBytes)],
              ['API errors', totals.errors],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-page p-3">
                <dt className="text-xs text-subtle">{label}</dt>
                <dd className="mt-1 text-lg font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">Page views by day</h3>
              <ul className="space-y-2">
                {days.slice(-7).map((day) => {
                  const max = Math.max(1, ...days.map((item) => item.pageViews));
                  return <li key={day.date} className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-2 text-xs"><span className="text-subtle">{day.date.slice(5)}</span><span className="h-2 overflow-hidden rounded-full bg-page"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(day.pageViews ? 3 : 0, day.pageViews / max * 100)}%` }} /></span><span className="text-right tabular-nums">{day.pageViews}</span></li>;
                })}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Popular pages</h3>
              {days.at(-1)?.popularPages.length ? (
                <ul className="space-y-1.5 text-sm">
                  {days.at(-1)!.popularPages.map((page) => <li key={page.path} className="flex justify-between gap-3"><span className="truncate text-subtle">{page.path}</span><span className="tabular-nums">{page.count}</span></li>)}
                </ul>
              ) : <p className="text-sm text-subtle">No page views recorded yet.</p>}
              <h3 className="mb-2 mt-4 text-sm font-semibold">API transfer</h3>
              <p className="text-sm text-subtle">Today: {formatBytes(days.at(-1)?.incomingBytes ?? 0)} in · {formatBytes(days.at(-1)?.outgoingBytes ?? 0)} out</p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function PostReportQueue() {
  const [reports, setReports] = useState<PostReport[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    let live = true;
    listPostReports().then(
      (items) => live && setReports(items),
      (reason) => live && setError((reason as Error).message || 'Could not load reports.'),
    );
    return () => { live = false; };
  }, []);

  const resolve = async (item: PostReport, action: 'dismiss' | 'delete') => {
    setBusyId(item.id);
    setError('');
    try {
      await resolvePostReport(item.id, action);
      setReports((items) => items?.filter((report) => report.id !== item.id && (action !== 'delete' || report.post.id !== item.post.id)) ?? null);
    } catch (reason) {
      setError((reason as Error).message || 'Could not resolve the report.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-semibold">Community reports</h2>
      {error && <p role="alert" className="mb-3 text-sm text-[#b3261e]">{error}</p>}
      {!reports ? <div className="h-20 animate-pulse rounded-3xl bg-card" aria-label="Loading reports" /> :
        reports.length === 0 ? <p className="rounded-3xl bg-card p-5 text-center text-sm text-subtle">No community reports waiting.</p> :
          <ul className="space-y-3">{reports.map((item) => (
            <li key={item.id} className="rounded-3xl bg-card p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">{item.reason} · {timeAgo(item.createdAt)}</p>
              <p className="mt-2 text-sm font-medium">Post by {item.post.name}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-subtle">{item.post.note || item.post.text || 'Shared Bible verse'}</p>
              {item.details && <p className="mt-2 rounded-xl bg-page p-3 text-sm">Reporter’s note: {item.details}</p>}
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item, 'dismiss')} className="h-10 rounded-full bg-tonal px-4 text-sm font-medium text-on-tonal disabled:opacity-60">Dismiss</button>
                <button type="button" disabled={busyId === item.id} onClick={() => void resolve(item, 'delete')} className="h-10 rounded-full bg-[#b3261e] px-4 text-sm font-medium text-white disabled:opacity-60">Delete post</button>
              </div>
            </li>
          ))}</ul>}
    </section>
  );
}

function SiteIconManager() {
  const [icon, setIcon] = useState<SiteIconSettings | null>(null);
  const [imageStatus, setImageStatus] = useState<'loading' | 'active' | 'unavailable'>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let live = true;
    call<{ icon: SiteIconSettings }>('GET', '/api/site/icon').then(
      ({ icon: settings }) => {
        if (!live) return;
        setIcon(settings);
        setImageStatus('loading');
      },
      (reason: Error) => live && setError(reason.message),
    );
    return () => { live = false; };
  }, []);

  const choose = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await uploadSiteIcon(file);
      setIcon(saved);
      setImageStatus('loading');
      setNotice('Site icon updated. It is now active across the site.');
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await resetSiteIcon();
      setIcon(saved);
      setImageStatus('loading');
      setNotice('The original site icon has been restored.');
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const activeIcon = icon?.dataUrl || defaultSiteIcon();
  return (
    <section className="mb-8 rounded-3xl bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <ImagePlus size={23} className="mt-0.5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">Site icon</h2>
          <p className="mt-1 text-sm leading-relaxed text-subtle">Upload a PNG, JPEG or WebP (up to 96 KB). The icon is saved on the site and used in the browser tab and site header.</p>
        </div>
      </div>
      <div className="mt-5 flex items-center gap-4 rounded-2xl bg-page p-4">
        <img src={activeIcon} alt="Current site icon preview" onLoad={() => setImageStatus('active')} onError={() => setImageStatus('unavailable')} className="h-16 w-16 rounded-2xl object-cover shadow-sm ring-1 ring-line" />
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Activity size={16} className={imageStatus === 'active' ? 'text-[#39864b]' : 'text-muted'} />
            {imageStatus === 'loading' ? 'Checking current icon…' : imageStatus === 'active' ? 'Icon is loading correctly' : 'Icon could not be loaded'}
          </p>
          <p className="mt-1 text-xs text-muted">{icon?.updatedAt ? `Last changed ${new Date(icon.updatedAt).toLocaleString()}` : 'Using the original site icon'}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <label className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          <ImagePlus size={17} /> {busy ? 'Saving…' : 'Choose icon'}
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(event) => { void choose(event.target.files?.[0]); event.currentTarget.value = ''; }} className="sr-only" />
        </label>
        {icon?.dataUrl && (
          <button onClick={() => void reset()} disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-tonal px-4 text-sm font-medium text-on-tonal disabled:opacity-60">
            <RotateCcw size={16} /> Restore original
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm font-medium text-accent">{notice}</p>}
    </section>
  );
}

function ReviewCard({ plan, onDecide }: { plan: Plan; onDecide: (plan: Plan, approve: boolean, reason: string) => Promise<void> }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [all, setAll] = useState(false);
  const go = async (approve: boolean) => {
    setBusy(true);
    setError('');
    try {
      await onDecide(plan, approve, approve ? '' : reason.trim());
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  const shown = all ? plan.days : plan.days.slice(0, 7);
  return (
    <article className="overflow-hidden rounded-3xl bg-card">
      {plan.illustration && <PlanPicture name={plan.illustration} className="aspect-[16/5]" />}
      <div className="p-5">
        <p className="text-xs font-medium text-muted">
          {daysText(plan.days.length)} · by{' '}
          {plan.author ? (
            <a href={link(profilePath(plan.author))} className="hover:underline">
              {plan.name}
            </a>
          ) : (
            plan.name
          )}
          {plan.createdAt ? ` · ${timeAgo(plan.createdAt)}` : ''}
        </p>
        <h2 className="mt-1 text-lg font-semibold leading-snug">{plan.title}</h2>
        {plan.description && <p className="mt-1.5 text-[15px] leading-relaxed text-subtle">{plan.description}</p>}
        <ol className="mt-4 divide-y divide-line rounded-2xl bg-page">
          {shown.map((d, i) => (
            <li key={i} className="flex gap-3 px-4 py-2.5 text-sm">
              <span className="w-12 shrink-0 text-muted">Day {i + 1}</span>
              <span className="min-w-0">
                {plan.dayTitles?.[i] && <span className="block font-medium">{plan.dayTitles[i]}</span>}
                <span className="block text-subtle">{dayLabel(d)}</span>
              </span>
            </li>
          ))}
        </ol>
        {plan.days.length > 7 && (
          <button onClick={() => setAll(!all)} className="mt-2 text-sm font-medium text-accent hover:underline">
            {all ? 'Show fewer days' : `Show all ${plan.days.length} days`}
          </button>
        )}
        {declining && (
          <label className="mt-4 block">
            <span className="mb-1.5 block text-sm font-medium">Why not? The author will see this.</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="e.g. Please add a short description of who it’s for"
              className="w-full resize-none rounded-2xl border-2 border-line bg-page px-4 py-3 text-base outline-none focus:border-accent"
            />
          </label>
        )}
        {error && <p className="mt-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {declining ? (
            <>
              <button onClick={() => go(false)} disabled={busy} className="h-11 rounded-full bg-[#b3261e] px-5 text-sm font-semibold text-white disabled:opacity-60">
                Decline plan
              </button>
              <button onClick={() => setDeclining(false)} className="h-11 rounded-full px-4 text-sm hover:bg-tonal">
                Cancel
              </button>
            </>
          ) : (
            <>
              <button onClick={() => go(true)} disabled={busy} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-6 text-sm font-semibold text-on-accent shadow-sm disabled:opacity-60">
                <Check size={17} /> Approve
              </button>
              <button onClick={() => setDeclining(true)} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-tonal px-5 text-sm font-medium text-on-tonal">
                <X size={17} /> Decline
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

/** Communities and readers waiting to be verified. */
function ReviewQueues() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [readers, setReaders] = useState<VerifyRequest[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    pendingGroups().then(setGroups, (e) => setError((e as Error).message));
    pendingReaders().then(setReaders, (e) => setError((e as Error).message));
  }, []);
  const act = async (run: () => Promise<unknown>, after: () => void) => {
    try {
      await run();
      refreshMe();
      after();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const buttons = (yes: () => void, no: () => void) => (
    <div className="mt-3 flex gap-2">
      <button onClick={yes} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
        <Check size={16} /> Verify
      </button>
      <button onClick={no} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-tonal px-4 text-sm font-medium text-on-tonal">
        <X size={16} /> Decline
      </button>
    </div>
  );
  return (
    <div className="space-y-8">
      {error && <p className="text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Communities</h2>
        {!groups ? (
          <div className="h-20 animate-pulse rounded-3xl bg-card" />
        ) : groups.length === 0 ? (
          <p className="rounded-3xl bg-card px-5 py-6 text-center text-sm text-subtle">No communities waiting.</p>
        ) : (
          <ul className="space-y-3">
            {groups.map((g) => (
              <li key={g.id} className="rounded-3xl bg-card p-4">
                <a href={link(groupPath(g.id))} className="font-semibold hover:underline">
                  {g.title}
                </a>
                <p className="text-sm text-subtle">
                  Started by {g.ownerName} · {timeAgo(g.createdAt)}
                </p>
                {g.description && <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed">{g.description}</p>}
                {buttons(
                  () => act(() => reviewGroup(g.id, 'approve'), () => setGroups((l) => l?.filter((x) => x.id !== g.id) ?? null)),
                  () => act(() => reviewGroup(g.id, 'reject'), () => setGroups((l) => l?.filter((x) => x.id !== g.id) ?? null)),
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Readers asking to post</h2>
        {!readers ? (
          <div className="h-20 animate-pulse rounded-3xl bg-card" />
        ) : readers.length === 0 ? (
          <p className="rounded-3xl bg-card px-5 py-6 text-center text-sm text-subtle">No one waiting.</p>
        ) : (
          <ul className="space-y-3">
            {readers.map((r) => (
              <li key={r.id} className="rounded-3xl bg-card p-4">
                <a href={link(profilePath(r.id))} className="font-semibold hover:underline">
                  {r.name || 'A reader'}
                </a>
                <p className="break-all text-sm text-subtle">
                  {r.email} · {timeAgo(r.at)}
                </p>
                {r.note && <p className="mt-2 text-[15px] leading-relaxed">“{r.note}”</p>}
                {buttons(
                  () => act(() => reviewReader(r.id, 'approve'), () => setReaders((l) => l?.filter((x) => x.id !== r.id) ?? null)),
                  () => act(() => reviewReader(r.id, 'reject'), () => setReaders((l) => l?.filter((x) => x.id !== r.id) ?? null)),
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
