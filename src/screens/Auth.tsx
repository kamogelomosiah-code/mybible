import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { checkSignIn, checkSignUp, friendlyAuthError } from '../cloud/errors.ts';
import { PinField } from '../components/PinField.tsx';
import { IconLink, LinkButton, PrimaryButton, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { nameProblem, publicName } from '../lib/names.ts';
import { PIN_MAX, PIN_MIN } from '../lib/pin.ts';
import { updatePrefs } from '../lib/prefs.ts';
import { link, navigate } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';

export function Auth({ mode }: { mode: 'signin' | 'signup' }) {
  const account = useAccount();
  const creating = mode === 'signup';
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [login, setLogin] = useState('');
  const [pin, setPin] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const shell = (body: React.ReactNode) => (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link('/')} label="Back to home">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">{creating ? 'Create account' : 'Sign in'}</span>}
      />
      <main className="mx-auto max-w-sm px-6 py-10">{body}</main>
    </div>
  );

  if (!account.ready) {
    return shell(<p className="text-center text-subtle">Connecting… this can take a few seconds the first time.</p>);
  }
  if (!account.available) {
    return shell(
      <div className="space-y-4 text-center">
        <p className="text-subtle">Accounts aren’t switched on for this site yet. You can read the whole Bible without one.</p>
        <LinkButton href={link('/')}>Back to home</LinkButton>
      </div>,
    );
  }
  if (account.ready && account.user) {
    return shell(
      <div className="space-y-4 text-center">
        <p>
          You’re signed in as <strong className="break-all">{account.user.username ? `@${account.user.username}` : account.user.email}</strong>.
        </p>
        <LinkButton href={link('/')}>Go to home</LinkButton>
      </div>,
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input = { name: name.replace(/\s+/g, ' ').trim(), username: username.trim(), email: email.trim(), pin, hint: hint.trim() };
    const problem = creating ? checkSignUp(input) : checkSignIn(login, pin);
    if (problem) return setError(problem);
    if (!account.cloud) return setError('Still connecting. Try again in a moment');
    setError('');
    setBusy(true);
    try {
      await (creating ? account.cloud.signUp(input) : account.cloud.signIn(login.trim(), pin));
      if (creating) updatePrefs({ name: input.name.slice(0, 40) });
      navigate('/'); // signed in: straight to home
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  };

  const label = 'mb-1.5 block text-sm font-medium';
  const helpText = 'mt-1.5 block text-sm text-subtle';
  return shell(
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="mb-5 h-12 w-12 rounded-2xl" />
        <h1 className="text-2xl font-semibold">{creating ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-subtle">
          {creating ? `Share verses and plans, and keep your place in ${APP_NAME} on every device.` : 'Sign in with your email or username and your PIN.'}
        </p>
      </div>
      {creating ? (
        <>
          <label className="block">
            <span className={label}>First and last name</span>
            <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="For example Thandi Mokoena" className={field} required />
            <span className={helpText}>Others see your first name and last initial{name.trim() && !nameProblem(name) ? `: ${publicName(name)}` : ''}</span>
          </label>
          <label className="block">
            <span className={label}>Username</span>
            <span className="relative block">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-subtle">@</span>
              <input
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/\s/g, '').toLowerCase())}
                maxLength={20}
                className={`${field} pl-9`}
                required
              />
            </span>
            <span className={helpText}>You can sign in with this or your email</span>
          </label>
          <label className="block">
            <span className={label}>Email</span>
            <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} required />
          </label>
          <PinField purpose="new" label="Choose a PIN" value={pin} onChange={setPin} help={`${PIN_MIN} to ${PIN_MAX} numbers. Avoid easy ones like 1234`} />
          <label className="block">
            <span className={label}>
              PIN hint <span className="font-normal text-subtle">(optional)</span>
            </span>
            <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={80} placeholder="Something only you would understand" className={field} />
            <span className={helpText}>If you forget your PIN, we show you this. Don’t write the PIN itself</span>
          </label>
        </>
      ) : (
        <>
          <label className="block">
            <span className={label}>Email or username</span>
            <input autoComplete="username" autoCapitalize="none" spellCheck={false} value={login} onChange={(e) => setLogin(e.target.value)} className={field} required />
          </label>
          <PinField purpose="current" value={pin} onChange={setPin} />
        </>
      )}

      <div aria-live="polite" className="min-h-5 text-sm">
        {error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      </div>

      <PrimaryButton type="submit" disabled={busy} className="sm:w-full">
        {busy ? 'One moment…' : creating ? 'Create account' : 'Sign in'}
      </PrimaryButton>

      <div className="flex flex-col items-center gap-3 text-sm">
        {!creating && (
          <a href={link(`/reset?email=${encodeURIComponent(login.trim())}`)} className="font-medium text-accent underline-offset-2 hover:underline">
            Forgot your PIN?
          </a>
        )}
        <a href={creating ? link('/signin') : link('/signup')} className="font-medium text-accent underline-offset-2 hover:underline">
          {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </a>
        <a href={link('/')} className="text-subtle underline-offset-2 hover:underline">
          Keep reading without an account
        </a>
      </div>
    </form>,
  );
}
