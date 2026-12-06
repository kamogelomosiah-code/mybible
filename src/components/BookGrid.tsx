import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BOOKS, type Testament } from '../data/books.ts';
import { useChapterCounts } from '../lib/bible.ts';
import { usePlace } from '../lib/place.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link, readPath } from '../lib/router.ts';

/** Old/New Testament tabs, a "find a book" box and the books as tiles. Tapping a book opens it. */
export function BookGrid() {
  const place = usePlace();
  const counts = useChapterCounts(usePrefs().translation);
  const [tab, setTab] = useState<Testament>(() => (place && BOOKS.find((b) => b.code === place.book)?.testament === 'NT' ? 'NT' : 'OT'));
  const [query, setQuery] = useState('');

  // A translation with only one testament (the Hebrew Old Testament, the Greek New Testament) opens on that one.
  useEffect(() => {
    if (!counts) return;
    const has = (t: Testament) => BOOKS.some((b) => b.testament === t && counts[b.code]);
    setTab((t) => (!has(t) && has(t === 'OT' ? 'NT' : 'OT') ? (t === 'OT' ? 'NT' : 'OT') : t));
  }, [counts]);

  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      q
        ? BOOKS.filter((b) => b.name.toLowerCase().includes(q) || b.name.toLowerCase().replace(/\s/g, '').includes(q) || b.aliases.some((a) => a.startsWith(q)))
        : BOOKS.filter((b) => b.testament === tab),
    [q, tab],
  );

  // Open where the reader was in that book, or at chapter 1.
  const href = (code: string) => link(place?.book === code ? readPath(code, place.chapter, place.verse) : readPath(code, 1));

  return (
    <div>
      <label className="relative mb-4 block">
        <span className="sr-only">Find a book</span>
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a book"
          className="h-12 w-full rounded-full bg-card pl-11 pr-4 text-base outline-none ring-accent transition focus:ring-2"
        />
      </label>
      {!q && (
        <div role="tablist" aria-label="Testament" className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-card p-1">
          {(['OT', 'NT'] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`min-h-10 rounded-full text-[15px] font-medium transition-colors ${tab === t ? 'bg-tonal text-on-tonal shadow-sm' : 'hover:bg-tonal/60'}`}
            >
              {t === 'OT' ? 'Old Testament' : 'New Testament'}
            </button>
          ))}
        </div>
      )}
      {list.length === 0 ? (
        <p className="py-6 text-center text-subtle">No book called “{query.trim()}”.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {list.map((b) => {
            const here = place?.book === b.code;
            const absent = counts !== null && !counts[b.code]; // e.g. Genesis in a New Testament only
            return (
              <li key={b.code}>
                <a
                  href={href(b.code)}
                  title={absent ? 'Not in this translation' : undefined}
                  className={`flex min-h-14 min-w-0 items-center break-words rounded-2xl px-3 py-3 text-[15px] leading-snug transition active:scale-[0.98] min-[380px]:px-4 min-[400px]:text-[16px] ${
                    here ? 'bg-tonal font-semibold text-on-tonal' : 'bg-card hover:bg-tonal'
                  } ${absent ? 'text-muted opacity-60' : ''}`}
                >
                  {b.name}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
