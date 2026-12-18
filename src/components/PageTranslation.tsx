import { Languages, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { pageTranslationLanguages, translatePage, type PageLanguage } from '../lib/pageTranslation.ts';
import { Sheet } from './Sheet.tsx';

export function PageTranslation({ reference, text, onClose }: { reference: string; text: string; onClose: () => void }) {
  const [languages, setLanguages] = useState<PageLanguage[]>([]);
  const [unsupported, setUnsupported] = useState<string[]>([]);
  const [language, setLanguage] = useState('');
  const [translated, setTranslated] = useState('');
  const [loadingLanguages, setLoadingLanguages] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    pageTranslationLanguages()
      .then((data) => {
        if (!live) return;
        setLanguages(data.languages);
        setUnsupported(data.unsupported);
        setLanguage(data.languages[0]?.id ?? '');
      })
      .catch((cause) => live && setError(cause instanceof Error ? cause.message : 'Languages could not be loaded'))
      .finally(() => live && setLoadingLanguages(false));
    return () => {
      live = false;
    };
  }, []);

  const translate = async () => {
    setTranslating(true);
    setError('');
    setTranslated('');
    try {
      setTranslated(await translatePage(text, language));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This chapter could not be translated');
    } finally {
      setTranslating(false);
    }
  };

  const currentLanguage = languages.find((item) => item.id === language);
  return (
    <Sheet
      title={<span className="inline-flex items-center gap-2"><Languages size={18} /> Translate {reference}</span>}
      onClose={onClose}
      footer={
        <div className="flex min-w-0 gap-3">
          <button onClick={onClose} className="min-h-11 min-w-0 flex-1 rounded-full border border-line px-3 text-center text-sm font-medium leading-snug whitespace-normal break-words hover:bg-tonal sm:px-4">
            Close
          </button>
          <button
            onClick={translate}
            disabled={!language || loadingLanguages || translating}
            className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-accent px-3 py-2 text-center text-sm font-semibold leading-snug text-on-accent whitespace-normal break-words hover:brightness-110 disabled:opacity-50 sm:px-4"
          >
            {translating && <LoaderCircle size={16} className="animate-spin" />}
            {translating ? 'Translating…' : 'Translate chapter'}
          </button>
        </div>
      }
    >
      <p className="mb-4 text-sm leading-relaxed text-subtle">Only this chapter is sent to DeepL. The original stays open in your reader.</p>
      {loadingLanguages ? (
        <p className="text-sm text-subtle">Checking available languages…</p>
      ) : languages.length ? (
        <>
          <label htmlFor="page-translation-language" className="mb-1.5 block text-sm font-medium">Translate into</label>
          <select
            id="page-translation-language"
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value);
              setTranslated('');
            }}
            className="mb-4 min-h-11 w-full rounded-xl border border-line bg-page px-3 text-base"
          >
            {languages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          {unsupported.length > 0 && (
            <p className="mb-4 text-xs leading-relaxed text-muted">
              DeepL does not currently offer: {unsupported.join(', ')}.
            </p>
          )}
        </>
      ) : (
        <p className="mb-4 text-sm text-subtle">
          DeepL does not currently support any of the requested South African languages{unsupported.length ? ` (${unsupported.join(', ')})` : ''}.
        </p>
      )}
      {error && <p role="alert" className="mb-4 text-sm text-subtle">{error}</p>}
      {translated && currentLanguage && (
        <section aria-live="polite" className="rounded-2xl bg-card p-4">
          <h3 className="mb-2 text-sm font-semibold text-subtle">{currentLanguage.name} · {reference}</h3>
          <div lang={currentLanguage.code.toLowerCase()} className="whitespace-pre-wrap font-serif text-lg leading-relaxed">{translated}</div>
        </section>
      )}
    </Sheet>
  );
}
