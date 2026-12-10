import { useState, type FormEvent, type ReactNode } from 'react';
import { checkSignIn, checkSignUp, friendlyAuthError } from '../cloud/errors.ts';
import { nameProblem, publicName } from '../lib/names.ts';
import { link } from '../lib/router.ts';
import { PinField } from './PinField.tsx';
import { getPrefs, updatePrefs, usePrefs } from '../lib/prefs.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none transition-colors focus:border-accent';
const button =
  'flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-base font-medium text-on-accent shadow-sm transition hover:brightness-110 disabled:opacity-60';

interface Props {
  /** What sharing does, for the button: "Share with the community". */
  action: string;
  icon?: ReactNode;
  busy: boolean;
  /** Runs once the reader is signed in and has a name. */
  onShare: (name: string) => void;
}

/**
 * The account step of sharing. Reading never needs an account; sharing does, with a real first and last name
 * (others see the first name and last initial). Signed in with a full name: just the button. Signed in without one:
 * a name field. Not signed in: a short sign-up (name, username, email, PIN, optional hint) right here, which shares as soon as
 * the account is made.
 */
export function ShareAs({ action, icon, busy, onShare }: Props) {
  const account = useAccount();
  const prefs = usePrefs();
  const [name, setName] = useState(prefs.name);
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [login, setLogin] = useState('');
  const [pin, setPin] = useState('');
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  if (!account.available) return null;
  if (!account.ready) return <p className="text-sm text-subtle">Connecting…</p>;

  const typedName = name.replace(/\s+/g, ' ').trim().slice(0, 40);

  if (account.user) {
    const share = () => {
      const problem = nameProblem(typedName);
      if (problem) return setError(problem);
      setError('');
      if (typedName !== getPrefs().name) updatePrefs({ name: typedName });
      setEditing(false);
      onShare(typedName);
    };
    const askName = editing || Boolean(nameProblem(prefs.name));
    return (
      <div>
        {askName ? (
          <label className="mb-3 block">
            <span className="mb-1.5 block text-sm font-medium">Your first and last name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" placeholder="For example Thandi Mokoena" className={field} />
            <span className="mt-1.5 block text-xs text-muted">Others see your first name and last initial{typedName && !nameProblem(typedName) ? `: ${publicName(typedName)}` : ''}.</span>
          </label>
        ) : (
          <p className="mb-3 text-sm text-subtle">
            Sharing as <strong className="font-semibold text-ink">{publicName(prefs.name)}</strong> ·{' '}
            <button onClick={() => (setName(prefs.name), setEditing(true))} className="font-medium text-accent underline-offset-2 hover:underline">
              Change
            </button>
          </p>
        )}
        {error && <p className="mb-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        <button onClick={share} disabled={busy} className={button}>
          {icon}
          {busy ? 'Sharing…' : action}
        </button>
      </div>
    );
  }

  const creating = mode === 'signup';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input = { name: typedName, username: username.trim(), email: email.trim(), pin, hint: hint.trim() };
    const problem = creating ? checkSignUp(input) : checkSignIn(login, pin);
    if (problem) return setError(problem);
    if (!account.cloud) return setError('Still connecting. Try again in a moment');
    setError('');
    setWorking(true);
    try {
      await (creating ? account.cloud.signUp(input) : account.cloud.signIn(login.trim(), pin));
      // A new account takes the name typed here. (Signing in keeps the account's own settings.)
      if (creating) updatePrefs({ name: typedName });
      // Share straight away when we have a full name; otherwise the name field shows next.
      if (creating ? typedName : !nameProblem(getPrefs().name)) onShare(creating ? typedName : getPrefs().name);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setWorking(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-card p-4">
      <p className="mb-3 text-sm text-subtle">
        {creating
          ? 'To share, create a free account with your real name. Others see your first name and last initial. Reading never needs an account.'
          : 'Sign in to share.'}
      </p>
      <div className="space-y-3">
        {creating ? (
          <>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" placeholder="First and last name" aria-label="First and last name" className={field} />
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s/g, '').toLowerCase())}
              maxLength={20}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Username"
              aria-label="Username"
              className={field}
            />
            <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" className={field} />
            <PinField purpose="new" label="Choose a PIN (4 to 6 numbers)" value={pin} onChange={setPin} tone="page" />
            <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={80} placeholder="PIN hint, only for you (optional)" aria-label="PIN hint (optional)" className={field} />
          </>
        ) : (
          <>
            <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Email or username" aria-label="Email or username" className={field} />
            <PinField purpose="current" value={pin} onChange={setPin} tone="page" />
            <a href={link(`/reset?email=${encodeURIComponent(login.trim())}`)} className="block text-sm font-medium text-accent underline-offset-2 hover:underline">
              Forgot your PIN?
            </a>
          </>
        )}
      </div>
      {error && <p className="mt-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      <button type="submit" disabled={working || busy} className={`${button} mt-3`}>
        {icon}
        {working || busy ? 'One moment…' : creating ? 'Create account and share' : 'Sign in and share'}
      </button>
      <button
        type="button"
        onClick={() => (setMode(creating ? 'signin' : 'signup'), setError(''))}
        className="mt-2 w-full py-2 text-sm font-medium text-accent underline-offset-2 hover:underline"
      >
        {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
      </button>
    </form>
  );
}
