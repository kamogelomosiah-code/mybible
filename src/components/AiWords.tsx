// Shared pieces for AI-written words: a South African language picker and a hook that streams (and remembers) an answer.
import { Languages } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SA_LANGUAGES, type SaLanguage } from '../data/saLanguages.ts';
import { explain, type ExplainRequest } from '../lib/ai.ts';

const LANG_KEY = 'app.saLanguage';
export function savedLanguage(): SaLanguage {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return (SA_LANGUAGES as readonly string[]).includes(v ?? '') ? (v as SaLanguage) : 'English';
  } catch {
    return 'English';
  }
}
export function useLanguage(): [SaLanguage, (l: SaLanguage) => void] {
  const [lang, setLang] = useState<SaLanguage>(savedLanguage);
  return [
    lang,
    (l) => {
      setLang(l);
      try {
        localStorage.setItem(LANG_KEY, l);
      } catch {
        /* fine */
      }
    },
  ];
}

/** Chips for the 7 South African languages the AI can write in. */
export function LanguageChips({ value, onChange, disabled }: { value: SaLanguage; onChange: (l: SaLanguage) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Languages size={16} className="shrink-0 text-muted" aria-hidden />
      <div role="radiogroup" aria-label="Language" className="no-scrollbar -mr-2 flex gap-1.5 overflow-x-auto pr-2">
        {SA_LANGUAGES.map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={value === l}
            disabled={disabled && value !== l}
            onClick={() => onChange(l)}
            className={`h-8 shrink-0 rounded-full px-3 text-[13px] font-medium transition disabled:opacity-50 ${value === l ? 'bg-ink text-page' : 'bg-card text-subtle hover:bg-tonal'}`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

const memory = new Map<string, string>();

/** Streams an AI answer for the request (null = nothing to ask). Answers are remembered for this visit. */
export function useAiText(req: ExplainRequest | null): { text: string; loading: boolean; error: string } {
  const key = req ? JSON.stringify(req) : '';
  const [state, setState] = useState({ text: '', loading: false, error: '' });
  useEffect(() => {
    if (!req) return setState({ text: '', loading: false, error: '' });
    const hit = memory.get(key);
    if (hit) return setState({ text: hit, loading: false, error: '' });
    const ctl = new AbortController();
    setState({ text: '', loading: true, error: '' });
    explain(req, (full) => setState({ text: full, loading: true, error: '' }), ctl.signal).then(
      (full) => {
        memory.set(key, full);
        setState({ text: full, loading: false, error: '' });
      },
      (e: Error) => e.name !== 'AbortError' && setState((s) => ({ ...s, loading: false, error: e.message })),
    );
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}

/** Paragraphs of AI text, with a blinking caret while it is still arriving. */
export function AiParagraphs({ text, loading, className = '' }: { text: string; loading: boolean; className?: string }) {
  const paras = text.split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className={`space-y-3 text-[16.5px] leading-relaxed ${className}`}>
      {paras.map((p, i) => (
        <p key={i}>{p.replace(/\*\*/g, '')}</p>
      ))}
      {loading && <span className="inline-block h-4 w-2 animate-pulse rounded-sm bg-accent align-middle" aria-hidden />}
    </div>
  );
}
