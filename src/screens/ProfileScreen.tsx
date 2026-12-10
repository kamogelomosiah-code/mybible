import { ArrowLeft, CalendarDays, Grid3x3, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar, FollowButton, PostTile } from '../components/Community.tsx';
import { PlanTile } from '../components/PlanParts.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { getProfile, setFollowed, type Post, type Profile } from '../lib/community.ts';
import { ApiError, call } from '../lib/http.ts';
import type { PlanSummary } from '../lib/plan.ts';
import { link, postPath } from '../lib/router.ts';
import { applySeo } from '../lib/seo.ts';

/** A reader's public page: name, a short bio, followers, and everything they shared as a grid. */
export function ProfileScreen({ id }: { id: string }) {
  const [data, setData] = useState<{ profile: Profile; posts: Post[]; plans: PlanSummary[] } | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'posts' | 'plans'>('posts');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let live = true;
    getProfile(id).then(
      (d) => {
        if (!live) return;
        setData(d);
        setFollowed(id, d.profile.followed);
      },
      (e) => live && setError(e instanceof ApiError && e.status === 404 ? 'We couldn’t find this reader.' : (e as Error).message),
    );
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    if (data) applySeo({ title: `${data.profile.name} – ${APP_NAME}`, description: data.profile.bio || `Verses ${data.profile.name} shared.`, path: `u/${id}/`, noindex: true });
  }, [data, id]);

  const p = data?.profile;
  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href={link('/community')} label="Community">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="truncate text-base font-semibold">{p?.name ?? 'Profile'}</span>}
      />
      <main className="mx-auto max-w-2xl px-4 pt-6 lg:pt-10">
        {!data ? (
          error ? (
            <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{error}</p>
          ) : (
            <div className="h-40 animate-pulse rounded-3xl bg-card" aria-label="Loading" />
          )
        ) : (
          <>
            <section className="flex items-start gap-5 px-1 sm:gap-8">
              <Avatar id={p!.id} name={p!.name} size={84} />
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-xl font-semibold sm:text-2xl">{p!.name}</h1>
                <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {(
                    [
                      [p!.posts, p!.posts === 1 ? 'post' : 'posts'],
                      [p!.followers, p!.followers === 1 ? 'follower' : 'followers'],
                      [p!.following, 'following'],
                    ] as const
                  ).map(([n, label]) => (
                    <div key={label}>
                      <dt className="sr-only">{label}</dt>
                      <dd>
                        <strong className="font-semibold">{n.toLocaleString()}</strong> <span className="text-subtle">{label}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
            {editing ? (
              <BioEditor
                bio={p!.bio}
                onDone={(bio) => {
                  setEditing(false);
                  if (bio !== null) setData((d) => (d ? { ...d, profile: { ...d.profile, bio } } : d));
                }}
              />
            ) : (
              p!.bio && <p className="mt-4 whitespace-pre-line px-1 text-[15px] leading-relaxed">{p!.bio}</p>
            )}
            {p!.since && <p className="mt-2 px-1 text-xs text-muted">Sharing since {new Date(p!.since).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>}
            <div className="mt-5 flex gap-2 px-1">
              {p!.me ? (
                !editing && (
                  <button onClick={() => setEditing(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-tonal px-5 text-sm font-semibold text-on-tonal">
                    <Pencil size={15} /> {p!.bio ? 'Edit bio' : 'Add a bio'}
                  </button>
                )
              ) : (
                <FollowButton id={p!.id} initial={p!.followed} onChange={(followers) => setData((d) => (d ? { ...d, profile: { ...d.profile, followers } } : d))} />
              )}
            </div>

            <div role="tablist" className="mt-6 grid grid-cols-2 border-b border-line">
              {(
                [
                  ['posts', 'Posts', Grid3x3],
                  ['plans', 'Plans', CalendarDays],
                ] as const
              ).map(([t, label, Icon]) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`-mb-px flex h-11 items-center justify-center gap-1.5 border-b-2 text-sm font-medium ${tab === t ? 'border-ink text-ink' : 'border-transparent text-muted'}`}
                >
                  <Icon size={16} /> {label}
                  {t === 'plans' && data.plans.length > 0 ? ` · ${data.plans.length}` : ''}
                </button>
              ))}
            </div>
            {tab === 'posts' ? (
              data.posts.length ? (
                <ul className="mt-1 grid grid-cols-3 gap-1">
                  {data.posts.map((post) => (
                    <li key={post.id}>
                      <a href={link(postPath(post.id))} className="block overflow-hidden rounded-md transition hover:opacity-90" aria-label={`Post on ${post.book} ${post.chapter}`}>
                        <PostTile post={post} small />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-10 text-center text-subtle">Nothing shared yet.</p>
              )
            ) : data.plans.length ? (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {data.plans.map((plan) => (
                  <li key={plan.id}>
                    <PlanTile plan={plan} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-10 text-center text-subtle">No reading plans shared yet.</p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function BioEditor({ bio, onDone }: { bio: string; onDone: (bio: string | null) => void }) {
  const [text, setText] = useState(bio);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const clean = text.replace(/\s+\n/g, '\n').trim();
      await call('PUT', '/api/profile', { bio: clean });
      onDone(clean);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 px-1">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={160}
        rows={3}
        placeholder="A line about you, or a verse you love"
        aria-label="Your bio"
        className="w-full resize-none rounded-2xl border-2 border-line bg-card px-4 py-3 text-base outline-none focus:border-accent"
      />
      <p className="mt-1 text-right text-xs text-muted">{text.length}/160</p>
      {error && <p className="text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button onClick={save} disabled={busy} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent disabled:opacity-60">
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button onClick={() => onDone(null)} className="h-10 rounded-full px-4 text-sm hover:bg-tonal">
          Cancel
        </button>
      </div>
    </div>
  );
}
