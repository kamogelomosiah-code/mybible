import type { ReactNode } from 'react';
import { BOOK_BY_CODE, refName } from '../data/books.ts';
import type { Guide } from '../lib/guide.ts';

const label = 'mb-2 text-xs font-semibold uppercase tracking-widest text-accent';

/**
 * A chapter guide: what is happening, the key verses (in the reader's translation) with what each means,
 * and how they fit together.
 */
export function GuideBody({ guide, verseText, verseHref }: { guide: Guide; verseText: (v: number) => string | undefined; verseHref: (v: number) => string }) {
  return (
    <div className="space-y-7">
      <section>
        <h2 className={label}>What’s happening</h2>
        <p className="text-[17px] leading-relaxed">{guide.summary}</p>
      </section>
      {guide.keyVerses.length > 0 && (
        <section>
          <h2 className={label}>Key verses</h2>
          <ol className="space-y-3">
            {guide.keyVerses.map((k) => (
              <li key={k.verse} className="rounded-2xl bg-page p-4">
                <a href={verseHref(k.verse)} className="group block">
                  <span className="text-xs font-semibold text-muted group-hover:text-accent">
                    {refName(guide.book)} {guide.chapter}:{k.verse}
                  </span>
                  {verseText(k.verse) && <span className="mt-1 block font-serif text-[17px] leading-relaxed">{verseText(k.verse)}</span>}
                </a>
                <p className="mt-2 text-[15px] leading-relaxed text-subtle">{k.why}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {guide.together && (
        <section>
          <h2 className={label}>Putting it together</h2>
          <p className="text-[17px] leading-relaxed">{guide.together}</p>
        </section>
      )}
      <p className="text-xs text-muted">Written with AI from the Berean Standard Bible. Read the passage for yourself too.</p>
    </div>
  );
}

/** While the guide is on its way (the first reader of a chapter waits a few seconds while it is written). */
export function GuideLoading({ children }: { children?: ReactNode }) {
  return (
    <div aria-label="Loading the overview" className="space-y-3">
      {children && <p className="mb-4 text-sm text-subtle">{children}</p>}
      {[92, 100, 84, 60].map((w, i) => (
        <div key={i} className="h-4 animate-pulse rounded-full bg-tonal/70" style={{ width: `${w}%` }} />
      ))}
      <div className="!mt-6 h-24 animate-pulse rounded-2xl bg-tonal/50" />
      <div className="h-24 animate-pulse rounded-2xl bg-tonal/50" />
    </div>
  );
}

/** "5 people reading Genesis now", with a small live dot. */
export function ReadersNow({ count, book, className = '' }: { count: number | null; book: string; className?: string }) {
  if (!count) return null;
  return (
    <p className={`flex items-center gap-2 text-sm text-subtle ${className}`} aria-live="polite">
      <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#3f9a57] opacity-50" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#3f9a57]" />
      </span>
      <span>
        {count === 1 ? '1 person' : `${count.toLocaleString()} people`} reading {BOOK_BY_CODE[book]?.name ?? book} now
      </span>
    </p>
  );
}
