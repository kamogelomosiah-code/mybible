import { ArrowLeft, Church, Plus, Send, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PostCard } from '../components/Community.tsx';
import { ShareAs } from '../components/ShareAs.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { BOOKS, CHAPTER_COUNT, refName } from '../data/books.ts';
import { getPassage } from '../lib/bible.ts';
import { closeGroup, createGroup, deletePost, getGroup, joinGroup, listGroups, postInGroup, type Group, type Post } from '../lib/community.ts';
import { ApiError } from '../lib/http.ts';
import { formatRef } from '../lib/refs.ts';
import { groupPath, link, navigate, profilePath } from '../lib/router.ts';
import { applySeo } from '../lib/seo.ts';
import { STYLE_BY_ID, VERSE_STYLES, type VerseStyle } from '../lib/verseImage.ts';

const field = 'w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';
const membersText = (n: number) => (n === 1 ? '1 member' : `${n.toLocaleString()} members`);

/** A community's round badge: its first letter on its colour. */
function GroupBadge({ group, size = 48 }: { group: Pick<Group, 'title' | 'style'>; size?: number }) {
  const look = STYLE_BY_ID[group.style] ?? STYLE_BY_ID.sand;
  return (
    <span aria-hidden style={{ width: size, height: size, background: look.bg, color: look.accent, fontSize: size * 0.42 }} className="flex shrink-0 items-center justify-center rounded-2xl font-serif font-semibold ring-1 ring-line">
      {group.title.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function GroupCard({ group }: { group: Group }) {
  return (
    <a href={link(groupPath(group.id))} className="flex items-center gap-4 rounded-3xl bg-card p-4 transition hover:bg-tonal/60">
      <GroupBadge group={group} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{group.title}</span>
        <span className="block truncate text-sm text-subtle">{group.description || `Started by ${group.ownerName}`}</span>
        <span className="mt-0.5 block text-xs text-muted">
          {membersText(group.members)} · {group.posts === 1 ? '1 post' : `${group.posts} posts`}
          {group.joined ? ' · Joined' : ''}
          {group.status === 'pending' ? ' · Waiting for approval' : group.status === 'rejected' ? ' · Not approved' : ''}
        </span>
      </span>
    </a>
  );
}

/** The communities strip at the top of the Community feed: the ones you joined, and a way to start one. */
export function MyGroupsStrip() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  useEffect(() => {
    listGroups(1, true).then(
      (r) => setGroups(r.groups),
      () => setGroups([]),
    );
  }, []);
  if (groups === null) return null;
  return (
    <section className="mb-5">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold">Communities</h2>
        <a href={link('/groups')} className="text-sm font-medium text-accent hover:underline">
          See all
        </a>
      </div>
      <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        <li className="shrink-0">
          <a href={link('/groups/new')} className="flex w-20 flex-col items-center gap-1.5 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-dashed border-accent/50 text-accent">
              <Plus size={22} />
            </span>
            <span className="text-xs font-medium leading-tight">Start one</span>
          </a>
        </li>
        {groups.length === 0 && (
          <li className="shrink-0">
            <a href={link('/groups')} className="flex w-20 flex-col items-center gap-1.5 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-subtle">
                <Church size={22} />
              </span>
              <span className="text-xs font-medium leading-tight">Find one</span>
            </a>
          </li>
        )}
        {groups.map((g) => (
          <li key={g.id} className="shrink-0">
            <a href={link(groupPath(g.id))} className="flex w-20 flex-col items-center gap-1.5 text-center">
              <GroupBadge group={g} size={56} />
              <span className="line-clamp-2 text-xs font-medium leading-tight">{g.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Back({ title, href = '/community' }: { title: string; href?: string }) {
  return (
    <TopBar
      left={
        <IconLink href={link(href)} label="Back">
          <ArrowLeft size={22} />
        </IconLink>
      }
      title={<span className="truncate text-base font-semibold">{title}</span>}
    />
  );
}

/** Every community, newest first. */
export function GroupsScreen() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    applySeo({ title: `Communities – ${APP_NAME}`, description: 'Churches, study groups and friends reading the Bible together.', path: 'groups/' });
    listGroups().then(
      (r) => setGroups(r.groups),
      (e) => setError((e as Error).message),
    );
  }, []);
  return (
    <div className="min-h-dvh pb-16">
      <Back title="Communities" />
      <main className="mx-auto max-w-xl px-4 pt-6 lg:pt-10">
        <div className="mb-6 rounded-[28px] bg-tonal p-5 text-on-tonal">
          <Church size={26} />
          <h1 className="mt-2 text-xl font-semibold">Read the Bible together</h1>
          <p className="mt-1 text-sm leading-relaxed opacity-85">
            Start a community for your church, small group, family or friends. Share news, prayer requests and verses, and read plans together.
          </p>
          <a href={link('/groups/new')} className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent shadow-sm">
            <Plus size={17} /> Start a community
          </a>
        </div>
        {error ? (
          <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{error}</p>
        ) : !groups ? (
          <div className="h-24 animate-pulse rounded-3xl bg-card" />
        ) : groups.length === 0 ? (
          <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">No communities yet. Start the first one.</p>
        ) : (
          <ul className="space-y-3">
            {groups.map((g) => (
              <li key={g.id}>
                <GroupCard group={g} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

/** Start a community: a name, a few words about it, and a colour. Needs an account with a real name, asked for right here. */
export function NewGroupScreen() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [style, setStyle] = useState<VerseStyle>('sage');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => applySeo({ title: `Start a community – ${APP_NAME}`, path: 'groups/new/', noindex: true }), []);
  const start = async (name: string) => {
    if (title.trim().length < 3) return setError('Give your community a name');
    setBusy(true);
    setError('');
    try {
      const g = await createGroup({ title: title.trim(), description: description.trim(), style, name });
      navigate(groupPath(g.id));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="min-h-dvh pb-16">
      <Back title="Start a community" href="/groups" />
      <main className="mx-auto max-w-xl space-y-6 px-5 pt-8">
        <div className="flex items-center gap-4">
          <GroupBadge group={{ title: title || 'C', style }} size={64} />
          <p className="text-sm leading-relaxed text-subtle">Like a church noticeboard: members share news, prayer requests and verses, and you look after what is posted. The admin verifies each new community before it opens to everyone.</p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Name</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="e.g. Grace Church Soweto, or Tuesday Bible Study" className={`${field} h-12`} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            About <span className="font-normal text-muted">(optional)</span>
          </span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={400} rows={3} placeholder="Who it’s for, and when you meet" className={`${field} resize-none py-3`} />
        </label>
        <div>
          <span className="mb-2 block text-sm font-medium">Colour</span>
          <div className="flex flex-wrap gap-2">
            {VERSE_STYLES.map((s) => (
              <button
                key={s.id}
                onClick={() => setStyle(s.id)}
                aria-label={s.label}
                aria-pressed={style === s.id}
                style={{ background: s.bg }}
                className={`h-10 w-10 rounded-full ring-1 ring-line ${style === s.id ? 'outline outline-2 outline-offset-2 outline-accent' : ''}`}
              />
            ))}
          </div>
        </div>
        {error && <p className="text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        <ShareAs action="Start community" icon={<Users size={18} />} busy={busy} onShare={start} />
        <p className="text-center text-xs text-muted">Keep it kind: posts are checked for unkind words, and you can remove anything posted in your community.</p>
      </main>
    </div>
  );
}

/** One community: who it is, a place to post, and what members shared. */
export function GroupScreen({ id }: { id: string }) {
  const [data, setData] = useState<{ group: Group; posts: Post[]; more: boolean } | null>(null);
  const [error, setError] = useState('');
  const [closing, setClosing] = useState(false);
  const load = useCallback(() => {
    getGroup(id).then(
      (d) => setData(d),
      (e) => setError(e instanceof ApiError && e.status === 404 ? 'This community was closed, or the link is wrong.' : (e as Error).message),
    );
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (data) applySeo({ title: `${data.group.title} – ${APP_NAME}`, description: data.group.description || `A community on ${APP_NAME}.`, path: `groups/${id}/`, noindex: true });
  }, [data, id]);

  if (!data)
    return (
      <div className="min-h-dvh">
        <Back title="Community" href="/groups" />
        <main className="mx-auto max-w-xl px-4 pt-6">{error ? <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{error}</p> : <div className="h-48 animate-pulse rounded-3xl bg-card" />}</main>
      </div>
    );

  const { group, posts } = data;
  const look = STYLE_BY_ID[group.style] ?? STYLE_BY_ID.sand;
  const toggleJoin = async () => {
    const want = !group.joined;
    setData({ ...data, group: { ...group, joined: want, members: group.members + (want ? 1 : -1) } });
    try {
      const r = await joinGroup(id, want);
      setData((d) => (d ? { ...d, group: { ...d.group, joined: r.joined, members: r.members } } : d));
    } catch {
      load();
    }
  };
  const remove = async (pid: string) => {
    try {
      await deletePost(pid);
      setData((d) => (d ? { ...d, posts: d.posts.filter((p) => p.id !== pid), group: { ...d.group, posts: d.group.posts - 1 } } : d));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="min-h-dvh pb-16">
      <Back title={group.title} href="/groups" />
      <main className="mx-auto max-w-xl px-4 pt-6 lg:pt-10">
        <section style={{ background: look.bg, color: look.ink }} className="rounded-[28px] p-6">
          <div className="flex items-center gap-4">
            <span style={{ background: look.accent, color: look.bg }} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-serif text-3xl font-semibold">
              {group.title.trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold leading-tight sm:text-2xl">{group.title}</h1>
              <p className="mt-1 text-sm" style={{ color: look.muted }}>
                {membersText(group.members)} · started by{' '}
                {group.owner ? (
                  <a href={link(profilePath(group.owner))} className="underline-offset-2 hover:underline">
                    {group.ownerName}
                  </a>
                ) : (
                  group.ownerName
                )}
              </p>
            </div>
          </div>
          {group.description && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed">{group.description}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            {group.mine ? (
              <span className="inline-flex h-10 items-center rounded-full px-1 text-sm font-semibold" style={{ color: look.accent }}>
                You lead this community
              </span>
            ) : (
              <button
                onClick={toggleJoin}
                style={group.joined ? { color: look.accent, boxShadow: `inset 0 0 0 1.5px ${look.accent}` } : { background: look.accent, color: look.bg }}
                className="h-10 rounded-full px-6 text-sm font-semibold"
              >
                {group.joined ? 'Joined' : 'Join'}
              </button>
            )}
            <button
              onClick={() => navigator.share?.({ title: group.title, url: location.href }) ?? navigator.clipboard.writeText(location.href)}
              className="h-10 rounded-full px-4 text-sm font-medium"
              style={{ color: look.accent }}
            >
              Invite people
            </button>
          </div>
        </section>

        {group.status && group.status !== 'approved' && (
          <p className="mb-4 rounded-2xl bg-tonal p-4 text-[15px] leading-relaxed text-on-tonal">
            {group.status === 'pending'
              ? 'Your community is waiting for the admin to verify it. Once approved it appears for everyone, and members can join and post.'
              : 'The admin did not approve this community. You can close it and start again with more details.'}
          </p>
        )}
        {(group.status ?? 'approved') === 'approved' && (group.joined || group.mine) && <Composer group={group} onPosted={(p) => setData((d) => (d ? { ...d, posts: [p, ...d.posts], group: { ...d.group, posts: d.group.posts + 1 } } : d))} />}

        <h2 className="mb-3 mt-8 px-1 text-base font-semibold">Posts</h2>
        {posts.length === 0 ? (
          <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{group.joined || group.mine ? 'Nothing posted yet. Say hello, share a verse or a prayer request.' : 'Join to post here.'}</p>
        ) : (
          <ul className="space-y-4">
            {posts.map((p) => (
              <li key={p.id}>
                <PostCard post={p} onDelete={p.canRemove ? () => remove(p.id) : undefined} />
              </li>
            ))}
          </ul>
        )}

        {group.mine && (
          <div className="mt-10 text-center">
            {closing ? (
              <span className="inline-flex flex-wrap items-center justify-center gap-2">
                <span className="text-sm">Close it for everyone?</span>
                <button onClick={() => setClosing(false)} className="h-10 rounded-full px-4 text-sm hover:bg-tonal">
                  Keep it
                </button>
                <button onClick={() => closeGroup(id).then(() => navigate('/groups'), (e) => setError((e as Error).message))} className="h-10 rounded-full bg-[#b3261e] px-4 text-sm font-medium text-white">
                  Close community
                </button>
              </span>
            ) : (
              <button onClick={() => setClosing(true)} className="h-10 rounded-full px-4 text-sm text-subtle hover:bg-tonal">
                Close this community
              </button>
            )}
          </div>
        )}
        {error && <p className="mt-3 text-center text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      </main>
    </div>
  );
}

/** Post words, and optionally a verse, into a community. */
function Composer({ group, onPosted }: { group: Group; onPosted: (p: Post) => void }) {
  const [note, setNote] = useState('');
  const [withVerse, setWithVerse] = useState(false);
  const [book, setBook] = useState('PSA');
  const [chapter, setChapter] = useState(23);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!withVerse) return;
    let live = true;
    getPassage('BSB', book, chapter, from, Math.max(from, to)).then(
      (p) => live && setText(p.verses.map((v) => v.text).join(' ')),
      () => live && setText(''),
    );
    return () => {
      live = false;
    };
  }, [withVerse, book, chapter, from, to]);

  const verses = Array.from({ length: Math.max(from, to) - from + 1 }, (_, i) => from + i);
  const post = async (name: string) => {
    if (!note.trim() && !withVerse) return setError('Write something to post');
    if (withVerse && !text) return setError('That verse isn’t there. Check the chapter and verse');
    setBusy(true);
    setError('');
    try {
      const p = await postInGroup(group.id, withVerse ? { note: note.trim(), name, book, chapter, verses, translation: 'BSB', text, style: group.style } : { note: note.trim(), name });
      onPosted(p);
      setNote('');
      setWithVerse(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const small = 'h-9 rounded-xl border-2 border-line bg-page px-2 text-sm outline-none focus:border-accent';
  return (
    <section className="mt-4 rounded-3xl bg-card p-4">
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={2000}
        rows={3}
        placeholder="Share news, a prayer request or an encouragement…"
        aria-label="Your post"
        className="w-full resize-none rounded-2xl border-2 border-line bg-page px-4 py-3 text-base outline-none focus:border-accent"
      />
      {withVerse ? (
        <div className="mt-3 rounded-2xl bg-page p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <select value={book} onChange={(e) => (setBook(e.target.value), setChapter(1), setFrom(1), setTo(1))} aria-label="Book" className={`${small} min-w-0 flex-1`}>
              {BOOKS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
            <input type="number" min={1} max={CHAPTER_COUNT[book]} value={chapter} onChange={(e) => setChapter(Math.min(CHAPTER_COUNT[book], Math.max(1, Math.floor(Number(e.target.value)) || 1)))} aria-label="Chapter" className={`${small} w-16`} />
            <span className="text-muted">:</span>
            <input type="number" min={1} value={from} onChange={(e) => setFrom(Math.max(1, Math.floor(Number(e.target.value)) || 1))} aria-label="From verse" className={`${small} w-16`} />
            <span className="text-muted">–</span>
            <input type="number" min={1} value={to} onChange={(e) => setTo(Math.max(1, Math.floor(Number(e.target.value)) || 1))} aria-label="To verse" className={`${small} w-16`} />
          </div>
          {text && (
            <p className="mt-3 font-serif text-[15px] leading-relaxed">
              {text} <span className="font-sans text-xs font-semibold uppercase tracking-wider text-accent">{formatRef(refName(book), chapter, verses)}</span>
            </p>
          )}
          <button onClick={() => setWithVerse(false)} className="mt-2 text-sm text-subtle hover:underline">
            Remove verse
          </button>
        </div>
      ) : (
        <button onClick={() => setWithVerse(true)} className="mt-2 inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal">
          <Plus size={15} /> Add a verse
        </button>
      )}
      {error && <p className="mt-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      <div className="mt-3">
        <ShareAs action="Post" icon={<Send size={17} />} busy={busy} onShare={post} />
      </div>
    </section>
  );
}

