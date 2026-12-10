import { ArrowLeft, Send, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Avatar, PostCard, referenceOf } from '../components/Community.tsx';
import { ShareAs } from '../components/ShareAs.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { addComment, deletePost, feedChanged, getPost, listComments, removeComment, type Comment, type Post } from '../lib/community.ts';
import { ApiError } from '../lib/http.ts';
import { link, navigate, profilePath } from '../lib/router.ts';
import { applySeo, clip } from '../lib/seo.ts';
import { timeAgo } from '../lib/time.ts';

/** One community post on its own page, with its comments, so it can be shared as a link. */
export function PostScreen({ id }: { id: string }) {
  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    getPost(id).then(
      (p) => live && setPost(p),
      (e) => live && setError(e instanceof ApiError && e.status === 404 ? 'This post was removed, or the link is wrong.' : (e as Error).message),
    );
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    if (!post) return;
    applySeo({ title: `${post.name} on ${referenceOf(post)} – ${APP_NAME}`, description: clip(post.note || post.text, 155), path: `community/${id}/`, noindex: true });
  }, [post, id]);

  const remove = async () => {
    try {
      await deletePost(id);
      feedChanged();
      navigate('/community');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const commentBox = useRef<HTMLTextAreaElement>(null);

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href={link('/community')} label="Community">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">Post</span>}
      />
      <main className="mx-auto max-w-xl px-4 pt-6 lg:pt-10">
        {post ? (
          <>
            <PostCard
              post={post}
              linked={false}
              onDelete={post.mine ? remove : undefined}
              onComment={() => {
                commentBox.current?.focus();
                commentBox.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
              }}
            />
            <Comments post={post} box={commentBox} onCount={(n) => setPost((p) => (p ? { ...p, comments: n } : p))} />
          </>
        ) : error ? (
          <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{error}</p>
        ) : (
          <div className="aspect-[4/5] animate-pulse rounded-3xl bg-card" aria-label="Loading" />
        )}
        <div className="mt-6 text-center">
          <a href={link('/community')} className="inline-flex min-h-11 items-center rounded-full bg-tonal px-5 font-medium text-on-tonal hover:brightness-95">
            More from the community
          </a>
        </div>
      </main>
    </div>
  );
}

/** Comments under a post. Anyone reads them; writing one needs an account with a real name, asked for right here. */
function Comments({ post, box, onCount }: { post: Post; box: React.RefObject<HTMLTextAreaElement | null>; onCount: (n: number) => void }) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    listComments(post.id).then(
      (c) => live && setComments(c),
      (e) => live && setError((e as Error).message),
    );
    if (location.hash === '#comments') setTimeout(() => document.getElementById('comments')?.scrollIntoView({ block: 'start' }), 50);
    return () => {
      live = false;
    };
  }, [post.id]);

  const send = async (name: string) => {
    const words = text.trim();
    if (!words) {
      setError('Write a comment first');
      box.current?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const r = await addComment(post.id, words, name);
      setComments((c) => [...(c ?? []), r.comment]);
      onCount(r.count);
      setText('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (cid: string) => {
    try {
      const r = await removeComment(post.id, cid);
      setComments((c) => c?.filter((x) => x.id !== cid) ?? null);
      onCount(r.count);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section id="comments" className="mt-4 scroll-mt-20 rounded-3xl bg-card p-4">
      <h2 className="mb-3 px-1 text-base font-semibold">Comments{comments?.length ? ` · ${comments.length}` : ''}</h2>
      {!comments && !error ? (
        <div className="h-12 animate-pulse rounded-2xl bg-page" aria-label="Loading" />
      ) : comments && comments.length === 0 ? (
        <p className="px-1 pb-2 text-sm text-subtle">No comments yet. Say something kind.</p>
      ) : (
        <ul className="space-y-4 pb-2">
          {comments?.map((c) => (
            <li key={c.id} className="flex gap-3">
              <a href={link(profilePath(c.author))}>
                <Avatar id={c.author} name={c.name} size={32} />
              </a>
              <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
                <p>
                  <a href={link(profilePath(c.author))} className="mr-1.5 font-semibold hover:underline">
                    {c.name}
                  </a>
                  <span className="whitespace-pre-line">{c.text}</span>
                </p>
                <p className="text-xs text-muted">{timeAgo(c.createdAt)}</p>
              </div>
              {c.canRemove && (
                <button onClick={() => remove(c.id)} aria-label="Remove comment" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tonal">
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 border-t border-line pt-4">
        <textarea
          ref={box}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder={`Add a comment for ${post.name}…`}
          aria-label="Your comment"
          className="mb-3 w-full resize-none rounded-2xl border-2 border-line bg-page px-4 py-3 text-base outline-none transition-colors focus:border-accent"
        />
        {error && <p className="mb-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        <ShareAs action="Post comment" icon={<Send size={17} />} busy={busy} onShare={send} />
      </div>
    </section>
  );
}
