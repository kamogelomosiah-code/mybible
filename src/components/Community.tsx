import { Bookmark, Check, Heart, MessageCircle, MoreHorizontal, Send, Trash2, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { APP_NAME } from '../config.ts';
import { BOOK_BY_CODE, refName } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import {
  avatarTone,
  deletePost,
  feedChanged,
  followReader,
  initials,
  likePost,
  listPosts,
  onFeedChange,
  reportPost,
  savePost,
  setFollowed,
  useCommunityAvailable,
  useFollowed,
  type Feed,
  type Post,
} from '../lib/community.ts';
import { formatRef } from '../lib/refs.ts';
import { link, postPath, profilePath, readPath } from '../lib/router.ts';
import { timeAgo } from '../lib/time.ts';
import { STYLE_BY_ID } from '../lib/verseImage.ts';
import { useMe } from '../lib/me.ts';
import { usePrefs } from '../lib/prefs.ts';
import { MyGroupsStrip } from '../screens/Groups.tsx';
import { useAccount } from '../state/account.tsx';

const FEEDS: { id: Feed; label: string; empty: string }[] = [
  { id: 'all', label: 'For you', empty: 'Nothing shared yet. Be the first: open a chapter, tap a verse and choose Share.' },
  { id: 'following', label: 'Following', empty: 'Follow readers to see what they share here. Tap Follow on any post, or open someone’s profile.' },
  { id: 'saved', label: 'Saved', empty: 'Tap the bookmark on a post to keep it here. Only you can see what you saved.' },
];

/** The community on the home page: a feed of verses readers shared, with likes, comments, saves and follows. */
export function CommunityFeed() {
  const available = useCommunityAvailable();
  const account = useAccount();
  const me = useMe();
  const prefs = usePrefs();
  const [feed, setFeed] = useState<Feed>('all');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const feedRef = useRef(feed);
  feedRef.current = feed;

  const load = useCallback(async (which: Feed) => {
    setError('');
    setPosts(null);
    try {
      const r = await listPosts(1, which);
      if (feedRef.current !== which) return;
      setPosts(r.posts);
      setMore(r.more);
      setPage(1);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (available) void load(feed);
  }, [available, load, feed, account.user?.uid]);
  useEffect(() => onFeedChange(() => void load(feedRef.current)), [load]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const r = await listPosts(page + 1, feed);
      setPosts((p) => [...(p ?? []), ...r.posts.filter((x) => !p?.some((y) => y.id === x.id))]);
      setMore(r.more);
      setPage(page + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await deletePost(id);
      setPosts((p) => p?.filter((x) => x.id !== id) ?? null);
      feedChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (available === false) {
    return <Empty text="The community isn’t switched on for this site yet. Everything else works as usual." />;
  }

  const current = FEEDS.find((f) => f.id === feed)!;
  return (
    <div className="mx-auto max-w-xl">
 <MyGroupsStrip />
      <div role="tablist" aria-label="Which posts" className="mb-4 flex gap-1 overflow-x-auto">
        {FEEDS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={feed === f.id}
            onClick={() => setFeed(f.id)}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium transition ${feed === f.id ? 'bg-ink text-page' : 'bg-card text-subtle hover:bg-tonal'}`}
          >
            {f.label}
          </button>
        ))}
        {me?.author && (
          <a href={link(profilePath(me.author))} aria-label="Your profile" className="ml-auto flex h-9 shrink-0 items-center gap-2 rounded-full bg-card p-1 text-sm font-medium hover:bg-tonal sm:pr-3">
            <Avatar id={me.author} name={prefs.name || 'You'} size={28} />
            <span className="hidden sm:inline">Profile</span>
          </a>
        )}
      </div>
      {feed === 'all' && (
        <p className="mb-4 px-1 text-sm leading-relaxed text-subtle">
          What verses and chapters meant to other readers. To share your own, tap a verse while reading and choose <strong className="font-semibold text-ink">Share</strong>.
        </p>
      )}
      {error && (
        <div className="mb-4 rounded-2xl bg-card p-4 text-center">
          <p className="mb-3">{error}</p>
          <button onClick={() => load(feed)} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
            Try again
          </button>
        </div>
      )}
      {!posts && !error ? (
        <div className="space-y-4" aria-label="Loading">
          {[0, 1].map((i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-card" />
          ))}
        </div>
      ) : posts && posts.length === 0 ? (
        <Empty text={current.empty} />
      ) : (
        <ul className="space-y-4">
          {posts?.map((p) => (
            <li key={p.id}>
              <PostCard post={p} onDelete={p.mine ? () => remove(p.id) : undefined} />
            </li>
          ))}
        </ul>
      )}
      {more && (
        <div className="mt-5 flex justify-center">
          <button onClick={loadMore} disabled={loadingMore} className="h-11 rounded-full bg-tonal px-6 text-sm font-medium text-on-tonal disabled:opacity-60">
            {loadingMore ? 'Loading…' : 'Show more'}
          </button>
        </div>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{text}</p>;
}

/** A reader's round picture: their initials on a calm colour. */
export function Avatar({ id, name, size = 36 }: { id: string; name: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, background: avatarTone(id || name), fontSize: Math.round(size * 0.38) }}
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-[#2b261f]"
    >
      {initials(name)}
    </span>
  );
}

const ProfileLink = ({ id, children, className = '' }: { id: string; children: ReactNode; className?: string }) =>
  id ? (
    <a href={link(profilePath(id))} className={className}>
      {children}
    </a>
  ) : (
    <span className={className}>{children}</span>
  );

export function referenceOf(post: Post): string {
  if (!post.book) return 'Bible reflection';
  const book = BOOK_BY_CODE[post.book];
  if (!book) return post.book;
  return post.verses?.length ? formatRef(refName(post.book), post.chapter, post.verses) : `${refName(post.book)} ${post.chapter}`;
}

/** A follow button for a reader. Following needs no account (like likes, it can belong to this browser). */
export function FollowButton({ id, initial, compact = false, onChange }: { id: string; initial: boolean; compact?: boolean; onChange?: (followers: number) => void }) {
  const followed = useFollowed(id, initial);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (busy) return;
    const want = !followed;
    setFollowed(id, want);
    setBusy(true);
    try {
      const r = await followReader(id, want);
      setFollowed(id, r.followed);
      onChange?.(r.followers);
    } catch {
      setFollowed(id, !want);
    } finally {
      setBusy(false);
    }
  };
  if (compact) {
    return (
      <button onClick={toggle} aria-pressed={followed} className={`h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold transition ${followed ? 'text-subtle hover:bg-tonal' : 'text-accent hover:bg-tonal'}`}>
        {followed ? 'Following' : 'Follow'}
      </button>
    );
  }
  return (
    <button
      onClick={toggle}
      aria-pressed={followed}
      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-5 text-sm font-semibold transition ${followed ? 'bg-tonal text-on-tonal' : 'bg-accent text-on-accent shadow-sm hover:brightness-110'}`}
    >
      {followed ? <Check size={16} /> : <UserPlus size={16} />}
      {followed ? 'Following' : 'Follow'}
    </button>
  );
}

/** The verse as a square picture, in the look the sharer chose; a thought about a whole chapter is shown as a quote. */
export function PostTile({ post, small = false }: { post: Post; small?: boolean }) {
  const chapterPost = !post.verses?.length;
  const look = STYLE_BY_ID[post.style ?? (chapterPost ? 'sand' : 'paper')] ?? STYLE_BY_ID.paper;
  const words = chapterPost ? post.note : post.text;
  const n = words.length;
  const size = small ? (n < 60 ? 'text-[13px]' : 'text-[10px]') : n < 70 ? 'text-[26px] sm:text-[30px]' : n < 150 ? 'text-[21px] sm:text-[24px]' : n < 280 ? 'text-[17px] sm:text-[19px]' : 'text-[15px] sm:text-[16px]';
  const abbr = TRANSLATION_BY_ID[post.translation]?.abbr ?? post.translation;
  return (
    <div style={{ background: look.bg, color: look.ink }} className={`relative flex flex-col items-center justify-center overflow-hidden break-words text-center ${small ? 'aspect-square p-3' : 'min-h-[15rem] px-7 py-9 sm:min-h-[18rem] sm:px-12'}`}>
      {chapterPost && !small && (
        <span aria-hidden className="mb-1 font-serif text-5xl leading-none" style={{ color: look.accent }}>
          “
        </span>
      )}
      <p className={`font-serif leading-snug ${size} ${small ? 'line-clamp-5' : n > 420 ? 'line-clamp-[12]' : ''}`}>{words}</p>
      {!small && <span className="mx-auto mt-5 block h-0.5 w-8 rounded-full" style={{ background: look.accent }} aria-hidden />}
      <p className={`font-semibold uppercase tracking-wider ${small ? 'mt-1.5 text-[8px]' : 'mt-3 text-xs'}`} style={{ color: look.accent }}>
        {chapterPost ? `On ${referenceOf(post)}` : `${referenceOf(post)} · ${abbr}`}
      </p>
    </div>
  );
}

function ActionButton({ label, onClick, pressed, children, className = '' }: { label: string; onClick: () => void; pressed?: boolean; children: ReactNode; className?: string }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={pressed} className={`flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-tonal ${className}`}>
      {children}
    </button>
  );
}

async function sharePostLink(post: Post) {
  const url = `${location.origin}${link(postPath(post.id))}`;
  const reference = referenceOf(post);
  const text = post.note ? `“${post.note.length > 160 ? `${post.note.slice(0, 157)}…` : post.note}” ${post.name} on ${reference}` : `${reference} · shared on ${APP_NAME}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: `${post.name} on ${reference}`, text, url });
      return false;
    }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return true;
  } catch {
    return false; // the person closed the share menu
  }
}

/** One post: who shared it, the verse as a picture, then like, comment, share and save, and their words. */
export function PostCard({ post, onDelete, linked = true, onComment }: { post: Post; onDelete?: () => void; linked?: boolean; onComment?: () => void }) {
  const account = useAccount();
  const [likes, setLikes] = useState({ count: post.likes ?? 0, liked: Boolean(post.liked) });
  const [saved, setSaved] = useState(Boolean(post.saved));
  const [burst, setBurst] = useState(0);
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState<'' | 'open' | 'confirm' | 'report' | 'signin'>('');
  const [reportReason, setReportReason] = useState<'spam' | 'harassment' | 'inappropriate' | 'other'>('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reportError, setReportError] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const busy = useRef(false);
  useEffect(() => setLikes({ count: post.likes ?? 0, liked: Boolean(post.liked) }), [post.likes, post.liked]);
  useEffect(() => setSaved(Boolean(post.saved)), [post.saved]);

  const setLike = async (want: boolean) => {
    if (busy.current || want === likes.liked) return;
    const before = likes;
    setLikes({ count: Math.max(0, likes.count + (want ? 1 : -1)), liked: want });
    busy.current = true;
    try {
      const r = await likePost(post.id, want);
      setLikes({ count: r.likes, liked: r.liked });
    } catch {
      setLikes(before);
    } finally {
      busy.current = false;
    }
  };
  const toggleSave = async () => {
    const want = !saved;
    setSaved(want);
    try {
      setSaved((await savePost(post.id, want)).saved);
    } catch {
      setSaved(!want);
    }
  };
  const doubleTap = () => {
    setBurst((b) => b + 1);
    void setLike(true);
  };
  const sendReport = async () => {
    if (!account.user) {
      setMenu('signin');
      return;
    }
    setReportError('');
    try {
      await reportPost(post.id, reportReason, reportDetails);
      setReportSent(true);
      setMenu('');
    } catch (reason) {
      setReportError((reason as Error).message || 'Could not send the report. Try again.');
    }
  };

  const chapterPost = !post.verses?.length;
  const book = BOOK_BY_CODE[post.book];
  const reference = referenceOf(post);
  const href = link(postPath(post.id));
  const textOnly = !post.book;
  const caption = chapterPost || textOnly ? '' : post.note;
  const long = caption.length > 180;

  return (
    <article className="overflow-hidden rounded-3xl bg-card ring-1 ring-line">
      <header className="flex items-center gap-3 px-4 py-3">
        <ProfileLink id={post.author}>
          <Avatar id={post.author} name={post.name} />
        </ProfileLink>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex min-w-0 items-center gap-1 text-sm">
            <ProfileLink id={post.author} className="truncate font-semibold hover:underline">
              {post.name}
            </ProfileLink>
            {post.mine && <span className="shrink-0 text-xs text-muted">(you)</span>}
          </p>
          <p className="truncate text-xs text-muted">
            {book ? (
              <a href={link(readPath(post.book, post.chapter, post.verses?.[0]))} className="hover:underline">
                {reference}
              </a>
            ) : (
              reference
            )}
            {reference ? ' · ' : ''}
            {linked ? (
              <a href={href} className="hover:underline">
                {timeAgo(post.createdAt)}
              </a>
            ) : (
              timeAgo(post.createdAt)
            )}
          </p>
        </div>
        {!post.mine && post.author && <FollowButton id={post.author} initial={post.followed} compact />}
        {(onDelete || !post.mine) && (
          <div className="relative">
            <button onClick={() => setMenu(menu ? '' : 'open')} aria-label="More" aria-expanded={Boolean(menu)} className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-tonal">
              <MoreHorizontal size={19} />
            </button>
            {menu && (
              <div className="absolute right-0 top-10 z-10 w-56 rounded-2xl bg-page p-2 shadow-lg ring-1 ring-line">
                {menu === 'open' ? (
                  <div>
                    {onDelete && <button onClick={() => setMenu('confirm')} className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm hover:bg-tonal"><Trash2 size={16} /> Remove post</button>}
                    {!post.mine && <button onClick={() => setMenu('report')} className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm hover:bg-tonal">Report post</button>}
                  </div>
                ) : menu === 'confirm' ? (
                  <div className="p-1">
                    <p className="mb-2 text-sm">Remove this post for everyone?</p>
                    <div className="flex gap-1">
                      <button onClick={() => setMenu('')} className="h-9 flex-1 rounded-full text-sm hover:bg-tonal">
                        Keep
                      </button>
                      <button onClick={onDelete} className="h-9 flex-1 rounded-full bg-[#b3261e] text-sm font-medium text-white">
                        Remove
                      </button>
                    </div>
                  </div>
                ) : menu === 'signin' ? (
                  <div className="p-2 text-sm">
                    <p>Sign in to report a post.</p>
                    <a href={link(`/signin?return=${encodeURIComponent(location.pathname)}`)} className="mt-2 inline-block font-semibold text-accent">Sign in</a>
                  </div>
                ) : (
                  <div className="space-y-2 p-2">
                    <label className="block text-xs font-medium">Reason
                      <select value={reportReason} onChange={(event) => setReportReason(event.target.value as typeof reportReason)} className="mt-1 h-10 w-full rounded-xl bg-card px-2 text-sm">
                        <option value="spam">Spam</option><option value="harassment">Harassment</option><option value="inappropriate">Inappropriate content</option><option value="other">Other</option>
                      </select>
                    </label>
                    <label className="block text-xs font-medium">Details (optional)
                      <textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={300} rows={2} className="mt-1 w-full rounded-xl bg-card p-2 text-sm" />
                    </label>
                    {reportError && <p role="alert" className="text-xs text-[#b3261e]">{reportError}</p>}
                    <div className="flex gap-2"><button onClick={() => setMenu('')} className="h-9 flex-1 rounded-full text-sm">Cancel</button><button onClick={() => void sendReport()} className="h-9 flex-1 rounded-full bg-accent text-sm font-semibold text-on-accent">Send report</button></div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </header>
      {reportSent && <p role="status" className="px-4 text-sm text-accent">Report sent for admin review.</p>}

      {textOnly ? (
        <p onDoubleClick={doubleTap} className="whitespace-pre-line px-4 pb-1 text-[17px] leading-relaxed">
          {post.note}
        </p>
      ) : (
      <div className="relative select-none" onDoubleClick={doubleTap}>
        {linked ? (
          <a href={href} aria-label={`Open ${post.name}’s post on ${reference}`} onClick={(e) => e.detail > 1 && e.preventDefault()}>
            <PostTile post={post} />
          </a>
        ) : (
          <PostTile post={post} />
        )}
        {burst > 0 && (
          <Heart key={burst} aria-hidden size={96} fill="currentColor" className="heart-burst pointer-events-none absolute left-1/2 top-1/2 -ml-12 -mt-12 text-white drop-shadow-lg" />
        )}
      </div>
      )}

      <div className="flex items-center px-1.5 pt-1">
        <ActionButton label={likes.liked ? 'Unlike' : 'Like'} pressed={likes.liked} onClick={() => setLike(!likes.liked)} className={likes.liked ? 'text-[#c2410c] dark:text-[#fb923c]' : ''}>
          <Heart size={23} fill={likes.liked ? 'currentColor' : 'none'} className={likes.liked ? 'like-pop' : ''} />
        </ActionButton>
        {onComment ? (
          <ActionButton label="Comment" onClick={onComment}>
            <MessageCircle size={22} />
          </ActionButton>
        ) : (
          <a href={`${href}#comments`} aria-label="Comment" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal">
            <MessageCircle size={22} />
          </a>
        )}
        <ActionButton
          label="Share"
          onClick={async () => {
            if (await sharePostLink(post)) {
              setCopied(true);
              setTimeout(() => setCopied(false), 2500);
            }
          }}
        >
          {copied ? <Check size={21} /> : <Send size={21} />}
        </ActionButton>
        {copied && <span className="text-xs font-medium text-accent">Link copied</span>}
        <span className="flex-1" />
        <ActionButton label={saved ? 'Remove from saved' : 'Save'} pressed={saved} onClick={toggleSave}>
          <Bookmark size={22} fill={saved ? 'currentColor' : 'none'} />
        </ActionButton>
      </div>

      <div className="px-4 pb-4">
        {likes.count > 0 && <p className="text-sm font-semibold">{likes.count === 1 ? '1 like' : `${likes.count.toLocaleString()} likes`}</p>}
        {caption && (
          <p className={`mt-1 whitespace-pre-line break-words text-[15px] leading-relaxed ${long && !expanded ? 'line-clamp-3' : ''}`}>
            <ProfileLink id={post.author} className="mr-1.5 whitespace-nowrap font-semibold">
              {post.name}
            </ProfileLink>
            {caption}
          </p>
        )}
        {long && !expanded && (
          <button onClick={() => setExpanded(true)} className="text-sm text-muted hover:underline">
            more
          </button>
        )}
        {linked && (
          <a href={`${href}#comments`} className="mt-1 block text-sm text-muted hover:underline">
            {post.comments > 0 ? (post.comments === 1 ? 'View 1 comment' : `View all ${post.comments} comments`) : 'Add a comment…'}
          </a>
        )}
      </div>
    </article>
  );
}
