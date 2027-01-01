import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { checkSignIn, checkSignUp, friendlyAuthError, passwordProblem } from '../cloud/errors.ts';
import { IconLink, LinkButton, PrimaryButton, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { nameProblem, publicName } from '../lib/names.ts';
import { updatePrefs } from '../lib/prefs.ts';
import { link, navigate } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';
import {
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';

export function Auth({ mode, returnTo }: { mode: 'signin' | 'signup'; returnTo?: string }) {
  const account = useAccount();
  const creating = mode === 'signup';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);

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
      <main className="mx-auto max-w-sm px-5 py-8 sm:px-6 sm:py-10">{body}</main>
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
  if (account.ready && account.user && !(creating && accountCreated)) {
    return shell(
      <div className="space-y-4 text-center">
        <p>
          You’re signed in as <strong className="break-all">{account.user.username ? `@${account.user.username}` : account.user.email}</strong>.
        </p>
        <LinkButton href={link('/')}>Go to home</LinkButton>
      </div>,
    );
  }

  const createPasskey = async () => {
    if (!account.cloud || !window.PublicKeyCredential) {
      setError('Passkeys are not supported on this device. You can continue with your password.');
      return;
    }
    setPasskeyBusy(true);
    setError('');
    try {
      const options = await account.cloud.passkeyRegisterOptions();
      const challenge = String(options.challenge);
      const response = await startRegistration({ optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON });
      await account.cloud.passkeyRegister(challenge, response);
      navigate(returnTo ?? '/');
    } catch {
      setError('Passkey setup was not completed. You can still use your password, or try again.');
    } finally {
      setPasskeyBusy(false);
    }
  };

  if (creating && accountCreated) {
    return shell(
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold">Add a passkey?</h1>
          <p className="mt-2 text-subtle">
            Use Face ID, Touch ID, your fingerprint, or your device screen lock to sign in on this device. Your password will still work on other devices.
          </p>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        <PrimaryButton type="button" disabled={passkeyBusy} onClick={() => void createPasskey()} className="w-full">
          {passkeyBusy ? 'Waiting for your device…' : 'Set up passkey'}
        </PrimaryButton>
        <button type="button" onClick={() => navigate(returnTo ?? '/')} className="w-full py-2 text-sm font-medium text-accent underline-offset-2 hover:underline">
          Continue with password
        </button>
      </div>,
    );
  }

  const passkeySignIn = async () => {
    if (!account.cloud) return;
    setPasskeyBusy(true);
    setError('');
    try {
      const options = await account.cloud.passkeySignInOptions();
      const challenge = String(options.challenge);
      const response = await startAuthentication({ optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON });
      await account.cloud.passkeySignIn(challenge, response);
      navigate(returnTo ?? '/');
    } catch (err) {
      setError(err instanceof Error && err.name === 'NotAllowedError'
        ? 'Passkey sign-in was canceled or unavailable. Try your password instead.'
        : friendlyAuthError(err));
    } finally {
      setPasskeyBusy(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input = { name: name.replace(/\s+/g, ' ').trim(), email: email.trim(), password };
    const problem = creating ? checkSignUp(input) : checkSignIn(login, password);
    if (problem) return setError(problem);
    if (!account.cloud) return setError('Still connecting. Try again in a moment');
    setError('');
    setBusy(true);
    try {
      await (creating ? account.cloud.signUp(input) : account.cloud.signIn(login.trim(), password));
      if (creating) {
        updatePrefs({ name: input.name.slice(0, 40) });
        setAccountCreated(true);
        setBusy(false);
      } else {
        navigate(returnTo ?? '/');
      }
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
          {creating ? `Share verses and plans, and keep your place in ${APP_NAME} on every device.` : 'Sign in with a passkey on this device, or use your email and password instead.'}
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
            <span className={label}>Email</span>
            <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} required />
          </label>
          <label className="block">
            <span className={label}>Password</span>
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={128} className={field} required />
            <span className={helpText}>Use at least 8 characters</span>
          </label>
        </>
      ) : (
        <>
          <label className="block">
            <span className={label}>Email</span>
            <input type="email" inputMode="email" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} className={field} required />
          </label>
          <label className="block">
            <span className={label}>Password</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={128} className={field} required />
          </label>
        </>
      )}

      <div aria-live="polite" className="min-h-5 text-sm">
        {error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      </div>

      {!creating && (
        <button
          type="button"
          disabled={passkeyBusy}
          onClick={() => void passkeySignIn()}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 font-semibold text-on-accent shadow-sm disabled:opacity-50"
        >
          {passkeyBusy ? 'Waiting for passkey…' : 'Sign in with passkey'}
        </button>
      )}

      <PrimaryButton type="submit" disabled={busy || passkeyBusy} className="w-full">
        {busy ? 'One moment…' : creating ? 'Create account' : 'Continue with password'}
      </PrimaryButton>

      <div className="flex flex-col items-center gap-3 text-sm">
        {!creating && (
          <a href={link(`/reset?email=${encodeURIComponent(login.trim())}${returnTo ? `&return=${encodeURIComponent(returnTo)}` : ''}`)} className="font-medium text-accent underline-offset-2 hover:underline">
            Forgot your password?
          </a>
        )}
        <a href={link(`/${creating ? 'signin' : 'signup'}${returnTo ? `?return=${encodeURIComponent(returnTo)}` : ''}`)} className="font-medium text-accent underline-offset-2 hover:underline">
          {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </a>
        <a href={link('/')} className="text-subtle underline-offset-2 hover:underline">
          Keep reading without an account
        </a>
      </div>
    </form>,
  );
}
