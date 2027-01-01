import { ArrowLeft, BookmarkPlus, Check, LibraryBig, Send, Sparkles } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { RichText } from '../components/RichText.tsx';
import { ScriptureSources } from '../components/ScriptureSources.tsx';
import { ShareAs } from '../components/ShareAs.tsx';
import { canPost, VerifyGate } from '../components/VerifyGate.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { explain } from '../lib/ai.ts';
import { getPassage } from '../lib/bible.ts';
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
  loading: boolean;
  error: string;
  saved: boolean;
  shared: boolean;
}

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
  const { translation } = usePrefs();
  const community = useCommunityAvailable();
  const me = useMe();
  const [prompt, setPrompt] = useState(question);
  const promptRef = useRef<HTMLTextAreaElement>(null);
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
    const reference = 'The Bible';
    const text = 'A question about the Bible as a whole.';
    try {
      const previous = turns.at(-1);
      setTurns((list) => [...list, { id, question, answer: '', reference, loading: true, error: '', saved: false, shared: false }]);
      try {
        const answer = await explain(
          {
            kind: 'question',
            reference,
            text,
            translation: TRANSLATION_BY_ID[translation]?.name ?? translation,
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
        title: turn.question,
        prompt: turn.question,
        answer: turn.answer,
        reference: turn.reference,
        kind: 'answer',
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
      <main className="mx-auto flex min-h-[calc(100dvh-8rem)] w-full max-w-3xl flex-col px-4 pb-4 sm:px-5">
        <section className="flex-1 space-y-6 py-6" aria-label="Research conversation" aria-live="polite">
          {turns.map((turn) => (
            <article key={turn.id} className="space-y-3">
              <div className="flex justify-end">
                <div className="max-w-[88%] rounded-3xl rounded-br-md bg-tonal px-4 py-3 text-on-tonal">
                  <p className="text-xs font-semibold uppercase tracking-widest opacity-75">You · {turn.reference}</p>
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

        {libraryError && <p role="alert" className="mb-3 text-center text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{libraryError}</p>}
        <form onSubmit={ask} className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-auto border-t border-line bg-page/95 px-4 py-3 backdrop-blur sm:-mx-5 sm:px-5">
          <div className="flex items-end gap-2 rounded-3xl border border-line bg-card p-2 shadow-sm">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Ask a question about the Bible</span>
              <textarea ref={promptRef} value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={300} rows={1} placeholder="Ask anything about the Bible…" className="max-h-36 min-h-11 w-full resize-none overflow-y-auto bg-transparent px-3 py-3 text-base leading-6 outline-none" />
            </label>
            <button type="submit" disabled={!prompt.trim() || busy} aria-label="Send question" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent disabled:opacity-50">
              {busy ? <span className="animate-pulse text-xs">…</span> : <Send size={18} />}
            </button>
          </div>
          {error && <p role="alert" className="mt-2 px-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        </form>
      </main>
    </div>
  );
}
