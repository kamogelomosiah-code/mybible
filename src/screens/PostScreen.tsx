import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PostCard } from '../components/Community.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { refName } from '../data/books.ts';
import { deletePost, feedChanged, getPost, type Post } from '../lib/community.ts';
import { ApiError } from '../lib/http.ts';
import { formatRef } from '../lib/refs.ts';
import { link, navigate } from '../lib/router.ts';
import { applySeo, clip } from '../lib/seo.ts';

/** One community post on its own page, so it can be shared as a link. */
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
    const ref = post.verses.length ? formatRef(refName(post.book), post.chapter, post.verses) : `${refName(post.book)} ${post.chapter}`;
    applySeo({ title: `${post.name} on ${ref} – ${APP_NAME}`, description: clip(post.note || post.text, 155), path: `community/${id}/`, noindex: true });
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

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={
          <IconLink href={link('/community')} label="Community">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">Community</span>}
      />
      <main className="mx-auto max-w-xl px-4 pt-6 sm:px-5 sm:pt-8 lg:pt-12">
        {post ? (
          <PostCard post={post} linked={false} onDelete={post.mine ? remove : undefined} />
        ) : error ? (
          <p className="rounded-3xl bg-card px-6 py-10 text-center text-subtle">{error}</p>
        ) : (
          <div className="h-48 animate-pulse rounded-3xl bg-card" aria-label="Loading" />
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
