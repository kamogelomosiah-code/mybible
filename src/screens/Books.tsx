import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IconLink, TopBar } from '../components/ui.tsx';
import { BOOK_BY_CODE, BOOKS, type Book } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { loadChapterCounts } from '../lib/bible.ts';
import { usePlace } from '../lib/place.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link } from '../lib/router.ts';

/** Step 1: choose a book (Old and New Testament). Step 2: choose a chapter from a grid. */
export function Books({ book }: { book?: string }) {
  const place = usePlace();
  const { translation } = usePrefs();
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    loadChapterCounts(translation).then(
      (c) => live && setCounts(c),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [translation]);

  if (book) {
    const chosen = BOOK_BY_CODE[book];
    const total = counts?.[book] ?? 0;
    return (
      <div className="min-h-dvh">
        <TopBar
          left={
            <IconLink href={link('/')} label="All books">
              <ArrowLeft size={22} />
            </IconLink>
          }
          title={<h1 className="truncate text-base font-semibold">{chosen.name}</h1>}
        />
        <main className="mx-auto max-w-3xl px-4 py-6 sm:px-5 lg:py-10">
          <p className="mb-4 text-sm text-subtle">Choose a chapter</p>
          {failed ? (
            <p className="text-subtle">The chapter list didn’t load. Check your connection and try again.</p>
          ) : counts && !total ? (
            <p className="text-subtle">
              {chosen.name} isn’t in {TRANSLATION_BY_ID[translation]?.name ?? 'this translation'}. Choose another translation on the home page.
            </p>
          ) : (
            <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-7 lg:grid-cols-10">
              {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
                const here = place?.book === book && place.chapter === n;
                return (
                  <a
                    key={n}
                    href={link(`/read/${book}/${n}`)}
                    className={`flex aspect-square items-center justify-center rounded-2xl text-lg font-medium tabular-nums transition-colors ${
                      here ? 'bg-accent text-on-accent' : 'bg-card hover:bg-tonal'
                    }`}
                  >
                    {n}
                  </a>
                );
              })}
            </div>
          )}
        </main>
      </div>
    );
  }

  const section = (title: string, list: Book[]) => (
    <section className="mb-8">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">{title}</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
        {list.map((b) => (
          <li key={b.code}>
            <a
              href={link(`/books/${b.code}`)}
              className={`flex min-h-14 items-center rounded-2xl px-4 py-2 text-[17px] transition-colors hover:bg-tonal ${
                place?.book === b.code ? 'font-semibold text-accent' : ''
              }`}
            >
              {b.name}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link('/')} label="Home">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<h1 className="text-base font-semibold">Books of the Bible</h1>}
      />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-5 lg:py-10">
        {section('Old Testament', BOOKS.filter((b) => b.testament === 'OT'))}
        {section('New Testament', BOOKS.filter((b) => b.testament === 'NT'))}
      </main>
    </div>
  );
}
