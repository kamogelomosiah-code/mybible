// "Short sermons" in Explore: choose a chapter and the AI preaches a short sermon on it, in a South African language.
import { Mic } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BOOKS, refName } from '../data/books.ts';
import { DEFAULT_TRANSLATION } from '../data/translations.ts';
import { useAiAvailable } from '../lib/ai.ts';
import { loadBook, useChapterCounts } from '../lib/bible.ts';
import { link, readPath } from '../lib/router.ts';
import { AiParagraphs, LanguageChips, useAiText, useLanguage } from './AiWords.tsx';
import { Sheet } from './Sheet.tsx';

/** Chapters that preach well; a few are suggested each day. */
const SUGGESTED: [string, number][] = [
  ['PSA', 23], ['JHN', 15], ['ROM', 8], ['MAT', 5], ['ISA', 40], ['LUK', 15], ['PHP', 4], ['HEB', 11], ['GEN', 22], ['1CO', 13],
  ['JHN', 11], ['EPH', 6], ['PSA', 91], ['MAT', 14], ['RUT', 1], ['DAN', 3], ['JOS', 1], ['JAS', 1], ['MRK', 4], ['1KI', 19],
  ['PSA', 139], ['ACT', 2], ['GAL', 5], ['LUK', 10], ['JON', 2], ['EXO', 14], ['2CO', 4], ['COL', 3], ['REV', 21], ['NEH', 8],
];

export function SermonsSection() {
  const ai = useAiAvailable();
  const counts = useChapterCounts(DEFAULT_TRANSLATION);
  const [book, setBook] = useState('JHN');
  const [chapter, setChapter] = useState(1);
  const [open, setOpen] = useState<[string, number] | null>(null);
  const day = Math.floor(Date.now() / 86_400_000);
  const today = [0, 1, 2, 3].map((i) => SUGGESTED[(day * 4 + i) % SUGGESTED.length]);
  const max = counts?.[book] ?? 1;
  useEffect(() => setChapter((c) => Math.min(c, max)), [max]);
  if (!ai) return null;
  const field = 'h-11 min-w-0 rounded-2xl bg-page px-3 text-[15px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-accent';
  return (
    <section>
      <h2 className="mb-1 text-xl font-semibold">Short sermons</h2>
      <p className="mb-4 text-sm text-subtle">Choose any chapter and get a short sermon built around it.</p>
      <div className="rounded-3xl bg-card p-4 sm:p-5">
        <ul className="flex flex-wrap gap-2">
          {today.map(([b, c]) => (
            <li key={`${b}${c}`}>
              <button onClick={() => setOpen([b, c])} className="h-9 rounded-full bg-tonal px-4 text-sm font-medium text-on-tonal hover:brightness-95">
                {refName(b)} {c}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <select aria-label="Book" value={book} onChange={(e) => setBook(e.target.value)} className={`${field} flex-1 basis-40`}>
            {BOOKS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
          <select aria-label="Chapter" value={chapter} onChange={(e) => setChapter(Number(e.target.value))} className={`${field} w-24`}>
            {Array.from({ length: max }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          <button
            onClick={() => setOpen([book, chapter])}
            className="inline-flex h-11 flex-1 basis-40 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent shadow-sm hover:brightness-110"
          >
            <Mic size={16} /> Preach this chapter
          </button>
        </div>
      </div>
      {open && <SermonSheet book={open[0]} chapter={open[1]} onClose={() => setOpen(null)} />}
    </section>
  );
}

export function SermonSheet({ book, chapter, onClose }: { book: string; chapter: number; onClose: () => void }) {
  const [lang, setLang] = useLanguage();
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadBook(DEFAULT_TRANSLATION, book).then(
      (b) => setText((b[chapter - 1] ?? []).filter(Boolean).join(' ')),
      () => setFailed(true),
    );
  }, [book, chapter]);
  const reference = `${refName(book)} ${chapter}`;
  const sermon = useAiText(text ? { kind: 'sermon', reference, text, translation: DEFAULT_TRANSLATION, book, chapter, targetLanguage: lang } : null);
  return (
    <Sheet
      title={
        <span className="flex items-center gap-2">
          <Mic size={18} className="text-accent" /> A sermon on {reference}
        </span>
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        <LanguageChips value={lang} onChange={setLang} disabled={sermon.loading} />
        {failed || sermon.error ? (
          <p className="text-subtle">{sermon.error || 'The chapter could not be loaded. Try again.'}</p>
        ) : sermon.text ? (
          <AiParagraphs text={sermon.text} loading={sermon.loading} />
        ) : (
          <p className="animate-pulse text-subtle">Preparing a sermon on {reference}…</p>
        )}
        <a href={link(readPath(book, chapter))} className="inline-flex h-10 items-center rounded-full bg-tonal px-4 text-sm font-medium text-on-tonal">
          Read {reference}
        </a>
        <p className="text-xs text-muted">Written by AI. Test it against the chapter itself.</p>
      </div>
    </Sheet>
  );
}
