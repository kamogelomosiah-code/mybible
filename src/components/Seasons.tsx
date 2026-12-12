// "Seasons of life" in Explore: what the word says in different challenges and seasons, with AI translation into SA languages.
import { ArrowRight, HandHeart } from 'lucide-react';
import { useState } from 'react';
import { refName } from '../data/books.ts';
import { SEASONS, type Season } from '../data/seasons.ts';
import { useAiAvailable } from '../lib/ai.ts';
import { link, readPath } from '../lib/router.ts';
import { AiParagraphs, LanguageChips, useAiText, useLanguage } from './AiWords.tsx';
import { ChapterIllustration } from './ChapterIllustration.tsx';
import { Sheet } from './Sheet.tsx';

export function SeasonsSection() {
  const [open, setOpen] = useState<Season | null>(null);
  return (
    <section>
      <h2 className="mb-1 text-xl font-semibold">Seasons of life</h2>
      <p className="mb-4 text-sm text-subtle">What the word says in the challenges and seasons you face.</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {SEASONS.map((s) => (
          <li key={s.id}>
            <button
              onClick={() => setOpen(s)}
              className="flex h-full w-full flex-col overflow-hidden rounded-3xl bg-card text-left transition hover:bg-tonal/60 active:scale-[0.98]"
            >
              <ChapterIllustration scene={s.scene} className="block aspect-[16/9] w-full" />
              <span className="px-4 pt-3 font-semibold leading-snug">{s.title}</span>
              <span className="mt-1 px-4 pb-4 text-[13px] leading-snug text-subtle">{s.tagline}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <SeasonSheet season={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

const asText = (s: Season) =>
  [s.summary, ...s.verses.map((v) => `${refName(v.book)} ${v.chapter}${v.verse ? `:${v.verse}` : ''}: ${v.note}`), `Prayer: ${s.prayer}`].join('\n\n');

function SeasonSheet({ season, onClose }: { season: Season; onClose: () => void }) {
  const ai = useAiAvailable();
  const [lang, setLang] = useLanguage();
  const translating = ai && lang !== 'English';
  const t = useAiText(translating ? { kind: 'translate', plain: true, reference: season.title, text: asText(season), translation: '', targetLanguage: lang } : null);
  return (
    <Sheet title={season.title} onClose={onClose}>
      <div className="space-y-5">
        <ChapterIllustration scene={season.scene} className="block aspect-[16/7] w-full rounded-2xl" />
        {ai && <LanguageChips value={lang} onChange={setLang} disabled={t.loading} />}
        {translating ? (
          t.error ? (
            <p className="text-subtle">{t.error}</p>
          ) : t.text ? (
            <>
              <AiParagraphs text={t.text} loading={t.loading} />
              <p className="text-xs text-muted">Translated by AI into {lang}. Check the passages in your Bible too.</p>
            </>
          ) : (
            <p className="animate-pulse text-subtle">Translating into {lang}…</p>
          )
        ) : (
          <>
            <p className="text-[16.5px] leading-relaxed">{season.summary}</p>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Read</h3>
              <ul className="space-y-2">
                {season.verses.map((v) => (
                  <li key={`${v.book}${v.chapter}${v.verse}`}>
                    <a href={link(readPath(v.book, v.chapter, v.verse))} className="group flex items-center gap-3 rounded-2xl bg-card p-3 hover:bg-tonal">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-accent">
                          {refName(v.book)} {v.chapter}
                          {v.verse ? `:${v.verse}` : ''}
                        </span>
                        <span className="block text-[15px] leading-snug">{v.note}</span>
                      </span>
                      <ArrowRight size={16} className="shrink-0 text-muted group-hover:text-accent" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-tonal p-4 text-on-tonal">
              <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest">
                <HandHeart size={15} aria-hidden /> Pray
              </h3>
              <p className="font-serif text-[17px] italic leading-relaxed">{season.prayer}</p>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
