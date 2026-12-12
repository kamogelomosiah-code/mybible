import { Check, Send } from 'lucide-react';
import { useState } from 'react';
import { refName } from '../data/books.ts';
import { useMe } from '../lib/me.ts';
import { canPost, VerifyGate } from './VerifyGate.tsx';
import { createPost, feedChanged } from '../lib/community.ts';
import { link, postPath } from '../lib/router.ts';
import { ShareAs } from './ShareAs.tsx';
import { Sheet } from './Sheet.tsx';

/** "What did this chapter mean to you?": a reader writes a thought about a whole chapter and shares it with the community. */
export function ThoughtSheet({ book, chapter, translation, onClose }: { book: string; chapter: number; translation: string; onClose: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const me = useMe();
  const [posted, setPosted] = useState<string | null>(null);
  const reference = `${refName(book)} ${chapter}`;

  const post = async (name: string) => {
    if (note.trim().length < 3) return setError('Write a few words first');
    setBusy(true);
    setError('');
    try {
      const p = await createPost({ book, chapter, verses: [], translation, text: '', note: note.trim(), name });
      feedChanged();
      setPosted(p.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={reference} onClose={onClose}>
      {posted ? (
        <div className="rounded-2xl bg-tonal p-4 text-on-tonal">
          <p className="flex items-center gap-2 font-semibold">
            <Check size={18} /> Shared with the community
          </p>
          <p className="mt-1 text-sm opacity-90">Others can read it, like it and share it.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={link(postPath(posted))} onClick={onClose} className="h-10 rounded-full bg-accent px-4 text-sm font-semibold leading-10 text-on-accent">
              See it
            </a>
            <button onClick={onClose} className="h-10 rounded-full px-4 text-sm font-medium hover:bg-page/40">
              Done
            </button>
          </div>
        </div>
      ) : (
        <>
          <label className="mb-1.5 block font-medium" htmlFor="thought">
            What did this chapter mean to you?
          </label>
          <textarea
            id="thought"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={600}
            rows={5}
            autoFocus
            placeholder="What stood out, what you understood, or a prayer"
            className="mb-1 w-full resize-none rounded-2xl border-2 border-line bg-page px-4 py-3 text-base outline-none transition-colors focus:border-accent"
          />
          <p className="mb-3 text-right text-xs text-muted">{note.length}/600</p>
          {error && <p className="mb-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
          {me && !canPost(me) ? <VerifyGate me={me} /> : <ShareAs action="Share with the community" icon={<Send size={18} />} busy={busy} onShare={post}  />}
          <p className="mt-3 text-xs text-muted">Please keep it kind. Posts with rude words aren’t shared.</p>
        </>
      )}
    </Sheet>
  );
}
