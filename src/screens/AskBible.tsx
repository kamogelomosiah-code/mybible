import { ArrowLeft, BookmarkPlus, BookOpen, BookOpenCheck, Check, LibraryBig, Send, Sparkles } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { RichText } from '../components/RichText.tsx';
import { ScriptureSources } from '../components/ScriptureSources.tsx';
import { ShareAs } from '../components/ShareAs.tsx';
import { canPost, VerifyGate } from '../components/VerifyGate.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { BOOKS, refName } from '../data/books.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { explain } from '../lib/ai.ts';
import { getPassage, loadBook } from '../lib/bible.ts';
import { createPost, feedChanged, useCommunityAvailable } from '../lib/community.ts';
import { saveAnswer } from '../lib/myBooks.ts';
import { useMe } from '../lib/me.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link } from '../lib/router.ts';
import { extractScriptureReferences } from '../lib/scriptureSources.ts';

interface Turn {
  id: string;
  question: string;
  answer: string;
  reference: string;
  kind: 'answer' | 'guide';
  loading: boolean;
  error: string;
  saved: boolean;
  shared: boolean;
}

const field = 'w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none focus:border-accent';

async function verifySources(answer: string, translation: string): Promise<void> {
  const references = extractScriptureReferences(answer);
  if (!references.length) throw new Error('No specific Bible verse citations were returned. Please ask again for an answer supported by Scripture.');
  if (references.length > 12) throw new Error('The answer included too many citations to verify. Please ask again for a shorter, focused answer.');
  const results = await Promise.all(references.map(async (reference) => {
    if (!reference.from || !reference.to || reference.to < reference.from) return false;
    try {
      const passage = await getPassage(translation, reference.book, reference.chapter, reference.from, reference.to);
      return passage.verses.length === reference.to - reference.from + 1;
    } catch {
      return false;
    }
  }));
  if (results.some((valid) => !valid)) {
    throw new Error('One or more cited verses could not be verified in this translation. Please ask again or choose a different translation.');
  }
}

export function AskBible({ question = '' }: { question?: string }) {
  const { translation, name } = usePrefs();
  const community = useCommunityAvailable();
  const me = useMe();
  const [book, setBook] = useState('');
  const [chapter, setChapter] = useState(1);
  const [prompt, setPrompt] = useState(question);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [kind, setKind] = useState<'answer' | 'guide'>('answer');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState('');
  const [sharingBusy, setSharingBusy] = useState(false);
  const [shareError, setShareError] = useState('');
  const [libraryError, setLibraryError] = useState('');
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    const textarea = promptRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [prompt]);

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    const question = prompt.trim();
    if (!question || busy) return;
    setBusy(true);
    setError('');
    setPrompt('');
    const id = crypto.randomUUID();
    let reference = 'The Bible';
    let text = 'A question about the Bible as a whole.';
    let context = '';
    try {
      if (book) {
        const content = await loadBook(translation, book);
        const verses = content[chapter - 1];
        if (!verses) throw new Error(`${refName(book)} ${chapter} is not available in this translation.`);
        reference = `${refName(book)} ${chapter}`;
        text = verses.map((verse, i) => verse ? `${i + 1}: ${verse}` : '').filter(Boolean).join('\n');
        context = text;
      }
      const previous = turns.at(-1);
      setTurns((list) => [...list, { id, question, answer: '', reference, kind, loading: true, error: '', saved: false, shared: false }]);
      try {
        const answer = await explain(
          {
            kind: kind === 'guide' ? 'guide' : 'question',
            reference,
            text,
            ...(context ? { context } : {}),
            translation: TRANSLATION_BY_ID[translation]?.name ?? translation,
            ...(book ? { book, chapter } : {}),
            question,
            ...(previous?.answer ? { previous: { question: previous.question, answer: previous.answer } } : {}),
          },
          () => undefined,
        );
        await verifySources(answer, translation);
        setTurns((list) => list.map((turn) => turn.id === id ? { ...turn, answer, loading: false } : turn));
      } catch (reason) {
        setTurns((list) => list.map((turn) => turn.id === id ? { ...turn, loading: false, error: (reason as Error).message } : turn));
      }
    } catch (reason) {
      const message = (reason as Error).message;
      setError(message);
      setPrompt(question);
    } finally {
      setBusy(false);
    }
  };

  const save = (turn: Turn) => {
    setLibraryError('');
    try {
      saveAnswer({
        title: turn.kind === 'guide' ? `Reading guide: ${turn.question}` : turn.question,
        prompt: turn.question,
        answer: turn.answer,
        reference: turn.reference,
        kind: turn.kind,
      });
      setTurns((list) => list.map((item) => item.id === turn.id ? { ...item, saved: true } : item));
    } catch (reason) {
      setLibraryError((reason as Error).message || 'Could not save this answer on your device.');
    }
  };

  const share = async (turn: Turn, readerName: string) => {
    if (sharingBusy) return;
    setSharingBusy(true);
    setShareError('');
    const note = `Q: ${turn.question.slice(0, 140)}\n\n${turn.answer.slice(0, 440)}`.slice(0, 600);
    try {
      await createPost({ note, name: readerName });
      feedChanged();
      setTurns((list) => list.map((item) => item.id === turn.id ? { ...item, shared: true } : item));
      setSharing('');
    } catch (reason) {
      setShareError((reason as Error).message);
    } finally {
      setSharingBusy(false);
    }
  };

  return (
    <div className="min-h-dvh pb-16">
      <TopBar
        left={<IconLink href={link('/')} label="Home"><ArrowLeft size={22} /></IconLink>}
        title={<span className="text-base font-semibold">Research</span>}
        right={<IconLink href={link('/my-books')} label="My Books"><LibraryBig size={20} /></IconLink>}
      />
      <main className="mx-auto max-w-2xl px-5 pt-7 lg:pt-12">
        <div className="mb-6 rounded-[28px] bg-gradient-to-br from-tonal via-card to-card p-6 ring-1 ring-line sm:p-8">
          <div className="flex items-center gap-2 text-accent"><Sparkles size={20} /><span className="text-xs font-semibold uppercase tracking-[0.18em]">A thoughtful place to begin</span></div>
          <h1 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">Research the Bible, verse by verse.</h1>
          <p className="mt-3 max-w-xl leading-relaxed text-subtle">Ask a question and continue the conversation. Answers are grounded in Scripture, with source verses you can open and read.</p>
        </div>

        <form onSubmit={ask} className="space-y-4 rounded-3xl bg-card p-4 sm:p-5">
          <div role="tablist" aria-label="What would you like to make?" className="grid grid-cols-2 gap-1 rounded-full bg-page p-1">
            {([
              ['answer', 'Ask a question', BookOpenCheck],
              ['guide', 'Make a reading guide', BookOpen],
            ] as const).map(([id, label, Icon]) => (
              <button key={id} type="button" role="tab" aria-selected={kind === id} onClick={() => setKind(id)} className={`flex min-h-11 items-center justify-center gap-2 rounded-full px-2 text-sm font-medium ${kind === id ? 'bg-tonal text-on-tonal shadow-sm' : 'text-subtle'}`}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">{kind === 'guide' ? 'What would you like to read about?' : 'What would you like to understand?'}</span>
            <textarea ref={promptRef} value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={300} rows={1} placeholder={kind === 'guide' ? 'For example: finding hope when life feels uncertain' : 'For example: What does the Bible say about forgiveness?'} className={`${field} resize-none overflow-hidden py-3`} />
          </label>
          <details className="group rounded-2xl bg-page p-3">
            <summary className="cursor-pointer select-none text-sm font-medium text-accent">Focus on a passage (optional)</summary>
            <div className="mt-3 grid grid-cols-[1fr_6rem] gap-2">
              <select value={book} onChange={(event) => setBook(event.target.value)} aria-label="Bible book" className={`${field} h-11`}>
                <option value="">The whole Bible</option>
                {BOOKS.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
              </select>
              <input type="number" min={1} max={150} value={chapter} onChange={(event) => setChapter(Math.max(1, Math.floor(Number(event.target.value)) || 1))} aria-label="Chapter" disabled={!book} className={`${field} h-11 disabled:opacity-50`} />
            </div>
            <p className="mt-2 text-xs text-muted">The selected chapter will be included as context for your question.</p>
          </details>
          {error && <p role="alert" className="text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
          <button type="submit" disabled={!prompt.trim() || busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 font-semibold text-on-accent shadow-sm disabled:opacity-50">
            {busy ? <span className="animate-pulse">Thinking…</span> : <><Send size={17} /> {kind === 'guide' ? 'Make guide' : 'Ask'}</>}
          </button>
          <p className="text-center text-xs text-muted">AI can make mistakes. Read the Bible passage for yourself too.</p>
        </form>

        {libraryError && <p role="alert" className="mt-4 text-center text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{libraryError}</p>}
        <section className="mt-8 space-y-6" aria-label="Research conversation" aria-live="polite">
          {turns.map((turn) => (
            <article key={turn.id} className="space-y-3">
              <div className="flex justify-end">
                <div className="max-w-[88%] rounded-3xl rounded-br-md bg-tonal px-4 py-3 text-on-tonal">
                  <p className="text-xs font-semibold uppercase tracking-widest opacity-75">{turn.kind === 'guide' ? 'Reading guide' : 'You'} · {turn.reference}</p>
                  <h2 className="mt-1 text-base font-semibold leading-snug">{turn.question}</h2>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tonal text-accent"><Sparkles size={16} aria-hidden /></span>
                <div className="min-w-0 flex-1 rounded-3xl rounded-tl-md bg-card p-5 sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-widest text-accent">Bible research</p>
                  <div className="mt-3 leading-relaxed">
                    {turn.answer ? <RichText text={turn.answer} /> : turn.loading ? <p className="animate-pulse text-subtle">Thinking through your question…</p> : null}
                    {turn.error && <p role="alert" className="mt-3 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{turn.error}</p>}
                  </div>
                  {!turn.loading && turn.answer && <ScriptureSources answer={turn.answer} translation={translation} />}
                  {!turn.loading && turn.answer && (
                    <>
                      <div className="mt-5 flex flex-wrap gap-2">
                        <button onClick={() => save(turn)} disabled={turn.saved} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-tonal px-4 text-sm font-medium text-on-tonal disabled:opacity-70">
                          {turn.saved ? <Check size={16} /> : <BookmarkPlus size={16} />} {turn.saved ? 'Saved to My Books' : 'Save to My Books'}
                        </button>
                        {community && !turn.shared && (
                          <button onClick={() => setSharing(sharing === turn.id ? '' : turn.id)} className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-accent hover:bg-tonal">
                            <Send size={16} /> Share with community
                          </button>
                        )}
                        {turn.shared && <span className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-accent"><Check size={16} /> Shared</span>}
                      </div>
                      {sharing === turn.id && community && <div className="mt-4 border-t border-line pt-4">{shareError && <p role="alert" className="mb-3 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{shareError}</p>}{me && !canPost(me) ? <VerifyGate me={me} /> : <ShareAs action="Share answer" busy={sharingBusy} onShare={(readerName) => void share(turn, readerName)} />}</div>}
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>

        <p className="mt-8 text-center text-sm text-subtle">Your saved answers stay on this device. <a href={link('/my-books')} className="font-medium text-accent hover:underline">Open My Books</a>{name ? ` · Welcome back, ${name.split(/\s+/)[0]}` : ''}</p>
      </main>
    </div>
  );
}
