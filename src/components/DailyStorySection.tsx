import { ArrowRight, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { call } from '../lib/http.ts';

interface DailyStory {
  title: string;
  story: string;
  guide: string[];
  reflection: string;
}

export function DailyStorySection() {
  const [enabled, setEnabled] = useState(false);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ date: string; story: DailyStory } | null>(null);
  const [error, setError] = useState('');
  const sentinel = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || enabled) return;
    if (typeof IntersectionObserver === 'undefined') {
      setEnabled(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setEnabled(true);
        observer.disconnect();
      }
    }, { rootMargin: '240px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setError('');
    call<{ date: string; story: DailyStory }>('GET', '/api/explore/daily').then(
      (response) => live && setResult(response),
      (reason) => live && setError((reason as Error).message || 'Today’s story could not load.'),
    );
    return () => { live = false; };
  }, [enabled, retry]);

  return (
    <section ref={sentinel} aria-labelledby="daily-story-heading">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles size={18} className="text-accent" aria-hidden />
        <h2 id="daily-story-heading" className="text-xl font-semibold">A little encouragement for today</h2>
      </div>
      {!enabled && <div className="h-40 animate-pulse rounded-3xl bg-card" aria-label="Loading today’s story" />}
      {enabled && !result && !error && <div className="h-40 animate-pulse rounded-3xl bg-card" aria-label="Preparing today’s story" />}
      {enabled && error && (
        <div className="rounded-3xl bg-card p-5">
          <p className="text-sm text-subtle">{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-3 rounded-full bg-tonal px-4 py-2 text-sm font-medium text-on-tonal">Try again</button>
        </div>
      )}
      {enabled && result && (
        <article className="rounded-3xl bg-card p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">Shared story · {result.date}</p>
          <h3 className="mt-2 font-serif text-xl font-semibold">{result.story.title}</h3>
          <p className="mt-3 leading-relaxed text-subtle">{result.story.story}</p>
          <ol className="mt-4 space-y-2">
            {result.story.guide.map((step, index) => <li key={`${index}-${step}`} className="flex gap-3 text-sm leading-relaxed"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tonal text-xs font-semibold text-on-tonal">{index + 1}</span><span>{step}</span></li>)}
          </ol>
          <p className="mt-4 border-l-2 border-accent pl-3 text-sm text-subtle">{result.story.reflection}</p>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-muted"><ArrowRight size={14} aria-hidden /> Everyone sees the same story today</div>
        </article>
      )}
    </section>
  );
}
