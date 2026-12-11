import { ChevronDown, Clock, Eye, Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';
import { BOOK_BY_CODE, refName } from '../data/books.ts';
import type { Guide } from '../lib/guide.ts';

const label = 'mb-2 text-xs font-semibold uppercase tracking-widest text-accent';

/**
 * A chapter guide, built to be scanned in under a minute: a headline, reading time and themes, what is happening,
 * the background, how the passage unfolds (each part opens at its verse), who is in it, the key verses (in the
 * reader's translation), what to watch for, the big idea and one question to carry.
 * Guides written before these parts existed only have the summary, key verses and big idea, and still look right.
 */
export function GuideBody({
  guide,
  verseText,
  verseHref,
  minutes,
  onOpenVerse,
  compact,
}: {
  /** Short version: what's happening and the big idea, with the rest folded away. */
  compact?: boolean;
  guide: Guide;
  verseText: (v: number) => string | undefined;
  verseHref: (v: number) => string;
  /** Called when the reader taps through to a verse, before the link is followed (e.g. to mark the chapter as started). */
  onOpenVerse?: (v: number) => void;
  /** Reading time of the passage, when known. */
  minutes?: number;
}) {
  const range = (a: number, b: number) => (a === b ? `v. ${a}` : `vv. ${a}–${b}`);
  return (
    <div className="space-y-7">
      <header>
        {guide.title && <p className="font-serif text-[22px] leading-snug sm:text-2xl">{guide.title}</p>}
        {(minutes || guide.themes?.length) && (
          <ul className={`flex flex-wrap gap-2 ${guide.title ? 'mt-3' : ''}`} aria-label="At a glance">
            {minutes ? (
              <li className="flex h-8 items-center gap-1.5 rounded-full bg-page px-3 text-sm text-subtle">
                <Clock size={15} aria-hidden /> {minutes} min read
              </li>
            ) : null}
            {guide.themes?.map((t) => (
              <li key={t} className="flex h-8 items-center rounded-full bg-tonal px-3 text-sm font-medium text-on-tonal">
                {t}
              </li>
            ))}
          </ul>
        )}
      </header>

      <section>
        <h2 className={label}>What’s happening</h2>
        <p className="text-[17px] leading-relaxed">{guide.summary}</p>
      </section>

      {compact && (
guide.together && (
        <section className="rounded-2xl bg-tonal p-4 text-on-tonal sm:p-5">
          <h2 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest">
            <Lightbulb size={15} aria-hidden /> The big idea
          </h2>
          <p className="text-[17px] leading-relaxed">{guide.together}</p>
        </section>
      )
      )}
      <div className={compact ? 'contents' : 'space-y-7'}>
      {compact ? (
        <details className="group rounded-2xl bg-page p-4 [&_section]:mt-6 [&_section:first-of-type]:mt-4">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-accent">
            More about this chapter
            <ChevronDown size={18} className="transition group-open:rotate-180" aria-hidden />
          </summary>
      {guide.background && (
        <section>
          <h2 className={label}>Setting the scene</h2>
          <p className="text-[16px] leading-relaxed text-subtle">{guide.background}</p>
        </section>
      )}

      {guide.flow && guide.flow.length > 1 && (
        <section>
          <h2 className={label}>How it unfolds</h2>
          <ol className="relative space-y-1 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-line">
            {guide.flow.map((f, i) => (
              <li key={f.from}>
                <a href={verseHref(f.from)} onClick={() => onOpenVerse?.(f.from)} className="group relative flex items-start gap-3 rounded-2xl py-1.5 pr-2">
                  <span className="z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-on-accent">{i + 1}</span>
                  <span className="min-w-0 pt-1">
                    <span className="block text-[16px] font-medium leading-snug group-hover:text-accent">{f.title}</span>
                    <span className="block text-xs text-muted">{range(f.from, f.to)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      {guide.people && guide.people.length > 0 && (
        <section>
          <h2 className={label}>Who’s here</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {guide.people.map((p) => (
              <li key={p.name} className="flex items-start gap-3 rounded-2xl bg-page p-3">
                <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tonal text-sm font-semibold text-on-tonal">
                  {p.name.replace(/^the\s+/i, '').charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-snug">{p.name}</span>
                  {p.note && <span className="block text-sm leading-snug text-subtle">{p.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guide.keyVerses.length > 0 && (
        <section>
          <h2 className={label}>Key verses</h2>
          <ol className="space-y-3">
            {guide.keyVerses.map((k) => (
              <li key={k.verse} className="rounded-2xl bg-page p-4">
                <a href={verseHref(k.verse)} onClick={() => onOpenVerse?.(k.verse)} className="group block">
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

      {guide.watchFor && guide.watchFor.length > 0 && (
        <section>
          <h2 className={label}>Watch for</h2>
          <ul className="space-y-2.5">
            {guide.watchFor.map((w) => (
              <li key={w} className="flex items-start gap-3 text-[16px] leading-relaxed">
                <Eye size={18} className="mt-1 shrink-0 text-accent" aria-hidden />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guide.reflect && (
        <section>
          <h2 className={label}>Take this with you</h2>
          <p className="font-serif text-[18px] italic leading-relaxed">{guide.reflect}</p>
        </section>
      )}

        </details>
      ) : (
        <>
      {guide.background && (
        <section>
          <h2 className={label}>Setting the scene</h2>
          <p className="text-[16px] leading-relaxed text-subtle">{guide.background}</p>
        </section>
      )}

      {guide.flow && guide.flow.length > 1 && (
        <section>
          <h2 className={label}>How it unfolds</h2>
          <ol className="relative space-y-1 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:w-px before:bg-line">
            {guide.flow.map((f, i) => (
              <li key={f.from}>
                <a href={verseHref(f.from)} onClick={() => onOpenVerse?.(f.from)} className="group relative flex items-start gap-3 rounded-2xl py-1.5 pr-2">
                  <span className="z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-on-accent">{i + 1}</span>
                  <span className="min-w-0 pt-1">
                    <span className="block text-[16px] font-medium leading-snug group-hover:text-accent">{f.title}</span>
                    <span className="block text-xs text-muted">{range(f.from, f.to)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      )}

      {guide.people && guide.people.length > 0 && (
        <section>
          <h2 className={label}>Who’s here</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {guide.people.map((p) => (
              <li key={p.name} className="flex items-start gap-3 rounded-2xl bg-page p-3">
                <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tonal text-sm font-semibold text-on-tonal">
                  {p.name.replace(/^the\s+/i, '').charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-snug">{p.name}</span>
                  {p.note && <span className="block text-sm leading-snug text-subtle">{p.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guide.keyVerses.length > 0 && (
        <section>
          <h2 className={label}>Key verses</h2>
          <ol className="space-y-3">
            {guide.keyVerses.map((k) => (
              <li key={k.verse} className="rounded-2xl bg-page p-4">
                <a href={verseHref(k.verse)} onClick={() => onOpenVerse?.(k.verse)} className="group block">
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

      {guide.watchFor && guide.watchFor.length > 0 && (
        <section>
          <h2 className={label}>Watch for</h2>
          <ul className="space-y-2.5">
            {guide.watchFor.map((w) => (
              <li key={w} className="flex items-start gap-3 text-[16px] leading-relaxed">
                <Eye size={18} className="mt-1 shrink-0 text-accent" aria-hidden />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guide.together && (
        <section className="rounded-2xl bg-tonal p-4 text-on-tonal sm:p-5">
          <h2 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest">
            <Lightbulb size={15} aria-hidden /> The big idea
          </h2>
          <p className="text-[17px] leading-relaxed">{guide.together}</p>
        </section>
      )}

      {guide.reflect && (
        <section>
          <h2 className={label}>Take this with you</h2>
          <p className="font-serif text-[18px] italic leading-relaxed">{guide.reflect}</p>
        </section>
      )}

        </>
      )}
      </div>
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
