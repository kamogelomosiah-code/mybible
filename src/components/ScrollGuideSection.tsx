import { ArrowRight, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { refName } from '../data/books.ts';
import { useGuide, useGuidesAvailable } from '../lib/guide.ts';
import { link } from '../lib/router.ts';

const DAILY_READINGS: [string, number][] = [
  ['PSA', 23], ['JHN', 15], ['ROM', 8], ['MAT', 5], ['ISA', 40], ['LUK', 15], ['PHP', 4],
  ['HEB', 11], ['GEN', 22], ['1CO', 13], ['PSA', 91], ['JHN', 11], ['EPH', 6], ['MAT', 14],
];

export function ScrollGuideSection() {
  const availability = useGuidesAvailable();
  const [enabled, setEnabled] = useState(false);
  const [retry, setRetry] = useState(0);
  const sentinel = useRef<HTMLElement>(null);
  const day = Math.floor(Date.now() / 86_400_000);
  const [book, chapter] = DAILY_READINGS[day % DAILY_READINGS.length];
  const state = useGuide(book, chapter, undefined, undefined, enabled || retry > 0);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || enabled || availability === false) return;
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
  }, [enabled, availability]);

  if (availability === false) return null;
  const reference = `${refName(book)} ${chapter}`;

  return (
    <section ref={sentinel} aria-labelledby="scroll-guide-heading">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles size={18} className="text-accent" aria-hidden />
        <h2 id="scroll-guide-heading" className="text-xl font-semibold">A thought for your next read</h2>
      </div>
      {!enabled && <div className="h-32 animate-pulse rounded-3xl bg-card" aria-label="Loading reading reflection" />}
      {enabled && state.guide && (
        <article className="rounded-3xl bg-card p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">AI reading guide · {reference}</p>
          <h3 className="mt-2 font-serif text-xl font-semibold">{state.guide.title || `A closer look at ${reference}`}</h3>
          <p className="mt-2 leading-relaxed text-subtle">{state.guide.summary}</p>
          {state.guide.reflect && <p className="mt-4 border-l-2 border-accent pl-3 text-sm">{state.guide.reflect}</p>}
          <a href={link(`/read/${book}/${chapter}`)} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-tonal px-4 text-sm font-semibold text-on-tonal">
            Read {reference}<ArrowRight size={16} />
          </a>
        </article>
      )}
      {enabled && !state.guide && state.error && (
        <div className="rounded-3xl bg-card p-5">
          <p className="text-sm text-subtle">The reading guide could not load. Your Explore collection is still available.</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-3 rounded-full bg-tonal px-4 py-2 text-sm font-medium text-on-tonal">Try again</button>
        </div>
      )}
      {enabled && !state.guide && !state.error && <div className="h-32 animate-pulse rounded-3xl bg-card" aria-label="Preparing reading guide" />}
    </section>
  );
}
