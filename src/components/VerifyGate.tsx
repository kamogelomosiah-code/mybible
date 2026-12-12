// Posting to the community board needs a reader the admin has verified. This asks for it, or says it is on its way.
import { BadgeCheck, Clock } from 'lucide-react';
import { useState } from 'react';
import { refreshMe, type Me } from '../lib/me.ts';
import { requestVerify } from '../lib/planApi.ts';

/** True when the reader may post to the board (or we don't know yet: the server checks anyway). */
export const canPost = (me: Me | null) => !me || !me.verify || me.verify === 'verified';

export function VerifyGate({ me }: { me: Me }) {
  const [state, setState] = useState(me.verify ?? 'none');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (state === 'pending')
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-tonal p-4 text-on-tonal">
        <Clock size={20} className="mt-0.5 shrink-0" />
        <p className="text-[15px] leading-relaxed">You asked to be verified. Once the admin approves you, you can post to the community board. Communities you belong to are open to you already.</p>
      </div>
    );
  const ask = async () => {
    setBusy(true);
    setError('');
    try {
      const v = await requestVerify(note.trim());
      refreshMe();
      setState(v);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-2xl bg-card p-4">
      <p className="flex items-center gap-2 font-semibold">
        <BadgeCheck size={18} className="text-accent" /> Get verified to post
      </p>
      <p className="mt-1 text-sm leading-relaxed text-subtle">To keep the board safe, the admin verifies each person before they post. Tell us a little about yourself (optional).</p>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={300}
        rows={2}
        placeholder="e.g. I attend Grace Church in Soweto"
        className="mt-3 w-full resize-none rounded-2xl border-2 border-line bg-page px-4 py-2.5 text-base outline-none focus:border-accent"
      />
      {error && <p className="mt-1 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      <button onClick={ask} disabled={busy} className="mt-3 h-11 w-full rounded-full bg-accent text-sm font-semibold text-on-accent disabled:opacity-60">
        {busy ? 'Sending…' : 'Ask to be verified'}
      </button>
    </div>
  );
}
