import { Check, ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LANGUAGES, TRANSLATIONS, TRANSLATION_BY_ID, type Translation } from '../data/translations.ts';
import { updatePrefs, usePrefs } from '../lib/prefs.ts';
import { Sheet } from './Sheet.tsx';

/** A chip showing the current translation; tapping it opens the list. */
export function TranslationChip({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  const prefs = usePrefs();
  const [open, setOpen] = useState(false);
  const t = TRANSLATION_BY_ID[prefs.translation];
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={`Translation: ${t.name}. Change`}
        className={`inline-flex min-h-11 items-center gap-1 rounded-full bg-tonal font-semibold text-on-tonal transition hover:brightness-95 ${
          compact ? 'px-1.5 text-xs lg:px-3 lg:text-sm' : 'px-3 text-sm'
        } ${className}`}
      >
        <span lang={t.lang}>{t.abbr}</span>
        <span className={`hidden max-w-[16rem] truncate font-normal opacity-80 ${compact ? 'lg:inline' : 'sm:inline'}`}>· {t.name}</span>
        <ChevronDown size={compact ? 14 : 15} />
      </button>
      {open && <TranslationSheet onClose={() => setOpen(false)} />}
    </>
  );
}

export function TranslationSheet({ onClose }: { onClose: () => void }) {
  const prefs = usePrefs();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    if (!q) return LANGUAGES;
    const match = (t: Translation) =>
      [t.abbr, t.name, t.language, t.english, t.year ?? ''].some((s) => s.toLowerCase().includes(q));
    return LANGUAGES.map((g) => ({ ...g, translations: g.translations.filter(match) })).filter((g) => g.translations.length);
  }, [q]);
  const count = TRANSLATIONS.length;
  const languages = new Set(TRANSLATIONS.map((t) => t.english.replace(/ \(.*\)$/, ''))).size;

  return (
    <Sheet title="Choose a translation" onClose={onClose}>
      <div className="sticky top-0 z-10 -mx-1 bg-page px-1 pb-3">
        <label className="relative block">
          <span className="sr-only">Search translations or languages</span>
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${count} translations in ${languages} languages`}
            className="h-12 w-full rounded-full bg-card pl-11 pr-4 text-base outline-none ring-accent transition focus:ring-2"
          />
        </label>
      </div>
      {groups.length === 0 && <p className="py-6 text-center text-subtle">Nothing matches “{query.trim()}”.</p>}
      {groups.map((g) => (
        <section key={`${g.english}|${g.language}`} className="mb-3">
          <h3 className="mb-1 mt-2 text-xs font-semibold uppercase tracking-widest text-muted">
            <span lang={g.translations[0].lang}>{g.language}</span>
            {g.english !== g.language && <span className="font-normal normal-case tracking-normal"> · {g.english}</span>}
          </h3>
          <ul>
            {g.translations.map((t) => {
              const on = t.id === prefs.translation;
              return (
                <li key={t.id}>
                  <button
                    onClick={() => {
                      if (!on) updatePrefs({ translation: t.id });
                      onClose();
                    }}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors ${on ? 'bg-tonal text-on-tonal' : 'hover:bg-card'}`}
                  >
                    <span lang={t.lang} className="w-16 shrink-0 truncate text-sm font-semibold">
                      {t.abbr}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span lang={t.lang} className="block">
                        {t.name}
                      </span>
                      <span className="block text-xs text-subtle">{[t.year, t.scope].filter(Boolean).join(' · ') || t.english}</span>
                    </span>
                    {on && <Check size={18} className="shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
