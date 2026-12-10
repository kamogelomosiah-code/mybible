import { BookOpenCheck, Check, Copy, Languages, SendHorizontal, Share2, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BOOK_BY_CODE } from '../data/books.ts';
import { LANGUAGES, TRANSLATION_BY_ID } from '../data/translations.ts';
import { explain, type ExplainKind } from '../lib/ai.ts';
import { plainText } from '../lib/richText.ts';
import { setHighlight } from '../lib/highlights.ts';
import type { HighlightColor } from '../lib/types.ts';
import { RichText } from './RichText.tsx';
import { ShareSheet } from './ShareSheet.tsx';
import { Sheet } from './Sheet.tsx';

const COLORS: { id: HighlightColor; label: string }[] = [
  { id: 'yellow', label: 'Yellow' },
  { id: 'green', label: 'Green' },
  { id: 'blue', label: 'Blue' },
  { id: 'pink', label: 'Pink' },
];

interface Props {
  book: string;
  chapter: number;
  verses: number[];
  reference: string;
  text: string;
  context?: string;
  refs: string[];
  /** The colour all chosen verses share, if any. */
  current: HighlightColor | null;
  /** Translation id (see src/data/translations.ts). */
  translation: string;
  ai: boolean;
  onDone: () => void;
}

/** The bar that appears when verses are tapped: highlight colours, copy, and "Explain" (AI). */
export function VerseActions({ book, chapter, verses, reference, text, context, refs, current, translation, ai, onDone }: Props) {
  const [explaining, setExplaining] = useState(false);
  const [translate, setTranslate] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const abbr = TRANSLATION_BY_ID[translation]?.abbr ?? translation;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`“${text}” ${reference} (${abbr})`);
      setCopied(true);
      setTimeout(onDone, 700);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  return (
    <>
      {/* Hidden while a sheet is open, so it doesn't peek out from under it. */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${sharing || explaining || translate ? 'invisible' : ''}`}
        role="toolbar"
        aria-label="Verse actions"
      >
        <div className="sheet-panel mx-auto max-w-xl rounded-[28px] bg-card px-3 pb-2.5 pt-2.5 shadow-[0_4px_24px_rgb(0_0_0/0.18)] min-[380px]:px-4 min-[380px]:pb-3 min-[380px]:pt-3">
          <div className="mb-2 flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate pl-1 text-sm font-semibold">{reference}</p>
            {ai && (
              <button
                onClick={() => setExplaining(true)}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              >
                <BookOpenCheck size={16} />
                Explain
              </button>
            )}
            <button onClick={onDone} aria-label="Clear selection" className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-tonal">
              <X size={18} />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <div className="flex items-center gap-1.5 min-[380px]:gap-2" role="group" aria-label="Highlight">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setHighlight(refs, current === c.id ? null : c.id);
                    onDone();
                  }}
                  aria-label={current === c.id ? `Remove ${c.label.toLowerCase()} highlight` : `Highlight ${c.label.toLowerCase()}`}
                  aria-pressed={current === c.id}
                  className={`swatch-${c.id} flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-[#1f1f1f] transition hover:scale-110 active:scale-90 ${
                    current === c.id ? 'border-ink' : 'border-transparent'
                  }`}
                >
                  {current === c.id && <Check size={16} strokeWidth={3} />}
                </button>
              ))}
            </div>
            <span className="min-w-1 flex-1" />
            <button onClick={() => setSharing(true)} aria-label="Share" className="flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-medium hover:bg-tonal min-[400px]:px-3">
              <Share2 size={17} />
              <span className="hidden min-[400px]:inline">Share</span>
            </button>
            {ai && (
              <button onClick={() => setTranslate(true)} aria-label="Translate selected verses" className="flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-medium hover:bg-tonal min-[400px]:px-3">
                <Languages size={17} />
                <span className="hidden min-[400px]:inline">Translate</span>
              </button>
            )}
            <button onClick={copy} aria-label={copied ? 'Copied' : 'Copy'} className="flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-medium hover:bg-tonal min-[400px]:px-3">
              {copied ? <Check size={17} /> : <Copy size={17} />}
              <span className="hidden min-[400px]:inline">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>
      {sharing && (
        <ShareSheet
          book={book}
          chapter={chapter}
          verses={verses}
          reference={reference}
          text={text}
          translation={translation}
          onClose={() => setSharing(false)}
          onPosted={onDone}
        />
      )}
      {explaining && <ExplainSheet reference={reference} book={book} chapter={chapter} text={text} context={context} translation={translation} onClose={() => setExplaining(false)} />}
      {translate && <ExplainSheet reference={reference} text={text} translation={translation} initialKind="translate" onClose={() => setTranslate(false)} />}
    </>
  );
}

const KINDS: { id: Exclude<ExplainKind, 'question'>; label: string }[] = [
  { id: 'meaning', label: 'Meaning' },
  { id: 'context', label: 'Context' },
  { id: 'apply', label: 'Live it' },
  { id: 'words', label: 'Key words' },
  { id: 'translate', label: 'Translate' },
];

/** What each tab asks, so a follow-up question can say what the reader read before. */
const KIND_QUESTION: Partial<Record<ExplainKind, string>> = {
  meaning: 'What does this mean?',
  context: 'What is the background here?',
  apply: 'How can I live this out?',
  words: 'Which words matter most in the original language?',
};

/** Questions offered once an answer is in, so going deeper is one tap. They differ a little between the testaments. */
const FOLLOW_UPS: Record<'OT' | 'NT', string[]> = {
  OT: ['Why does this matter?', 'How does this point to Jesus?', 'What does this show about God?', 'What did it mean to Israel then?', 'Where else does the Bible pick this up?'],
  NT: ['Why does this matter?', 'What does this show about God?', 'What did it mean to the first readers?', 'Where does this echo the Old Testament?', 'What would change if I took this seriously?'],
};

export function ExplainSheet({
  reference,
  book,
  chapter,
  text,
  context,
  translation,
  initialKind = 'meaning',
  onClose,
}: {
  reference: string;
  /** Book code and chapter, so answers can use the chapter's overview. */
  book?: string;
  chapter?: number;
  text: string;
  context?: string;
  translation: string;
  initialKind?: ExplainKind;
  onClose: () => void;
}) {
  const t = TRANSLATION_BY_ID[translation];
  const [kind, setKind] = useState<ExplainKind>(initialKind);
  const defaultLanguage = typeof navigator === 'undefined' ? 'English' : LANGUAGES.find((g) => g.translations.some((v) => v.lang.split('-')[0] === navigator.language.split('-')[0]))?.english ?? 'English';
  const [targetLanguage, setTargetLanguage] = useState(defaultLanguage);
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [answer, setAnswer] = useState('');
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading');
  const [error, setError] = useState('');
  const [run, setRun] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const cache = useRef(new Map<string, string>());
  const top = useRef<HTMLDivElement>(null);
  // The last answer the reader saw, and what it answered, so a follow-up question builds on it.
  const last = useRef<{ question: string; answer: string } | null>(null);
  const testament = book && BOOK_BY_CODE[book]?.testament === 'OT' ? 'OT' : 'NT';

  useEffect(() => {
    const key = `${kind}|${asked}|${targetLanguage}`;
    setCopied(false);
    const hit = cache.current.get(key);
    if (hit) {
      setAnswer(hit);
      setState('done');
      if (kind !== 'translate') last.current = { question: kind === 'question' ? asked : KIND_QUESTION[kind] ?? '', answer: hit };
      return;
    }
    const ctrl = new AbortController();
    setAnswer('');
    setError('');
    setState('loading');
    explain({
      kind,
      reference,
      text,
      ...(context ? { context } : {}),
      translation: t?.name ?? translation,
      ...(book && chapter ? { book, chapter } : {}),
      ...(kind === 'question' ? { question: asked } : {}),
      ...(kind === 'question' && last.current && last.current.question !== asked ? { previous: last.current } : {}),
      ...(kind === 'translate' ? { targetLanguage } : {}),
    }, setAnswer, ctrl.signal).then(
      (full) => {
        cache.current.set(key, full);
        if (kind !== 'translate') last.current = { question: kind === 'question' ? asked : KIND_QUESTION[kind] ?? '', answer: full };
        setState('done');
      },
      (e: Error) => {
        if (e.name === 'AbortError') return;
        setError(e.message);
        setState('failed');
      },
    );
    return () => ctrl.abort();
  }, [kind, asked, reference, text, context, translation, t, targetLanguage, run]);

  const askQuestion = (q: string) => {
    if (!q.trim()) return;
    setAsked(q.trim());
    setKind('question');
    setQuestion('');
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    askQuestion(question);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${reference}${t ? ` (${t.abbr})` : ''}\n\n${plainText(answer)}`);
      setCopied(true);
    } catch {
      /* clipboard blocked */
    }
  };

  const chip = (on: boolean) =>
    `h-9 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${on ? 'border-transparent bg-tonal text-on-tonal' : 'border-line hover:bg-card'}`;

  return (
    <Sheet
      title={
        <span className="flex min-w-0 items-center gap-2">
          <BookOpenCheck size={18} className="shrink-0 text-accent" />
          <span className="truncate">{reference}</span>
          {t && <span className="shrink-0 text-sm font-medium text-muted">{t.abbr}</span>}
        </span>
      }
      onClose={onClose}
      footer={kind === 'translate' ? undefined : (
        <form onSubmit={submit} className="flex items-center gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={300}
            enterKeyHint="send"
            aria-label="Ask your own question about this passage"
            placeholder="Ask your own question"
            className="h-12 min-w-0 flex-1 rounded-full bg-card px-5 text-[15px] outline-none ring-accent focus:ring-2"
          />
          <button
            type="submit"
            disabled={!question.trim()}
            aria-label="Ask"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-sm transition hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:shadow-none"
          >
            <SendHorizontal size={19} />
          </button>
        </form>
      )}
    >
      <div ref={top} className="scroll-mt-4" />
      <button
        onClick={() => setExpanded((x) => !x)}
        aria-expanded={expanded}
        className="mb-4 block w-full rounded-2xl bg-card px-4 py-3 text-left"
      >
        <span lang={t?.lang} dir={t?.dir} className={`font-serif text-[15px] leading-relaxed text-subtle ${expanded ? 'block' : 'line-clamp-3'}`}>
          {text}
        </span>
        {text.length > 160 && <span className="mt-1 block text-xs font-semibold text-accent">{expanded ? 'Show less' : 'Show all'}</span>}
      </button>

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="What to explain">
        {KINDS.map((k) => (
          <button key={k.id} role="tab" aria-selected={kind === k.id} onClick={() => setKind(k.id)} className={chip(kind === k.id)}>
            {k.label}
          </button>
        ))}
        {asked && (
          <button role="tab" aria-selected={kind === 'question'} onClick={() => setKind('question')} className={chip(kind === 'question')}>
            Your question
          </button>
        )}
      </div>

      {kind === 'translate' && (
        <label className="mb-4 block">
          <span className="mb-1.5 block text-sm font-medium">Translate to</span>
          <select
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-page px-4 text-base outline-none focus:border-accent"
          >
            {LANGUAGES.map((g) => (
              <option key={g.english} value={g.english}>{g.language} · {g.english}</option>
            ))}
          </select>
        </label>
      )}

      {kind === 'question' && (
        <p className="mb-4 ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-tonal px-4 py-2.5 text-[15px] text-on-tonal">{asked}</p>
      )}

      <div aria-live="polite" aria-busy={state === 'loading'} className="min-h-24 text-[16px] leading-relaxed">
        {state === 'failed' ? (
          <div className="rounded-2xl bg-card p-4">
            <p className="mb-3">{error}</p>
            <button onClick={() => setRun((n) => n + 1)} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
              Try again
            </button>
          </div>
        ) : answer ? (
          <RichText
            text={answer}
            tail={state === 'loading' ? <span className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-accent align-middle" /> : null}
          />
        ) : (
          <div className="space-y-2.5" aria-label="Thinking">
            {[92, 86, 95, 60].map((w, i) => (
              <div key={i} className="h-3.5 animate-pulse rounded-full bg-card" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
      </div>

      {state === 'done' && (
        <>
          <div className="mt-4 flex items-center gap-3">
            <p className="min-w-0 flex-1 text-xs text-muted">
              {kind === 'translate' ? 'Translated by AI. Check the original passage for meaning.' : 'Written by AI. It can make mistakes, so read it alongside the passage.'}
            </p>
            <button onClick={copy} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal">
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          {kind !== 'translate' && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Go deeper</p>
              <div className="flex flex-wrap gap-2">
                {FOLLOW_UPS[testament].filter((q) => q !== asked)
                  .slice(0, 3)
                  .map((q) => (
                    <button key={q} onClick={() => askQuestion(q)} className="rounded-2xl border border-line px-3.5 py-2 text-left text-sm transition-colors hover:bg-card">
                      {q}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
