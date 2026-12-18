import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { checkCredentials, friendlyAuthError } from '../cloud/errors.ts';
import { nameProblem, publicName } from '../lib/names.ts';
import { getPrefs, updatePrefs, usePrefs } from '../lib/prefs.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none transition-colors focus:border-accent';
const button =
  'flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-full bg-accent px-4 py-3 text-center text-base font-medium leading-snug text-on-accent whitespace-normal break-words shadow-sm transition hover:brightness-110 disabled:opacity-60';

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
 * a name field. Not signed in: a short sign-up (name, email, password) right here, which shares as soon as the account is made.
 */
export function ShareAs({ action, icon, busy, onShare }: Props) {
  const account = useAccount();
  const prefs = usePrefs();
  const [name, setName] = useState(prefs.name);
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    if (creating) {
      const bad = nameProblem(typedName);
      if (bad) return setError(bad);
    }
    const problem = checkCredentials(email, password, creating);
    if (problem) return setError(problem);
    if (!account.cloud) return setError('Still connecting. Try again in a moment');
    setError('');
    setWorking(true);
    try {
      await (creating ? account.cloud.signUp(email, password) : account.cloud.signIn(email, password));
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
        {creating && (
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" placeholder="First and last name" aria-label="First and last name" className={field} />
        )}
        <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" className={field} />
        <span className="relative block">
          <input
            type={showPassword ? 'text' : 'password'}
            autoComplete={creating ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={creating ? 'Password (8 or more characters)' : 'Password'}
            aria-label="Password"
            className={`${field} pr-14`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-tonal"
          >
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </span>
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
