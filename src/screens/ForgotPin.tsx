import { ArrowLeft, Lightbulb, Mail } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { checkSignIn, friendlyAuthError } from '../cloud/errors.ts';
import type { Recovery } from '../cloud/types.ts';
import { PinField } from '../components/PinField.tsx';
import { IconLink, LinkButton, PrimaryButton, SecondaryButton, TopBar } from '../components/ui.tsx';
import { hintProblem, PIN_MAX, PIN_MIN, pinProblem } from '../lib/pin.ts';
import { link, navigate } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link('/signin')} label="Back to sign in">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<span className="text-base font-semibold">Forgot your PIN</span>}
      />
      <main className="mx-auto max-w-sm px-6 py-10">{children}</main>
    </div>
  );
}

function ErrorLine({ error }: { error: string }) {
  return <div aria-live="polite" className="min-h-5 text-sm">{error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}</div>;
}

/**
 * Forgot your PIN: first the hint the person wrote at sign-up, so they can try again (wrong tries still count towards
 * the lock); if that doesn't help, a 6-digit code by email and a new PIN.
 */
export function ForgotPin({ login: start }: { login: string }) {
  const account = useAccount();
  const [login, setLogin] = useState(start);
  const [step, setStep] = useState<'find' | 'hint' | 'code'>('find');
  const [found, setFound] = useState<Recovery | null>(null);
  const [sentTo, setSentTo] = useState('');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');
  const [newPin, setNewPin] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!account.ready) return <Shell><p className="text-center text-subtle">Connecting…</p></Shell>;
  if (!account.cloud) {
    return (
      <Shell>
        <div className="space-y-4 text-center">
          <p className="text-subtle">Accounts aren’t switched on for this site yet.</p>
          <LinkButton href={link('/')}>Back to home</LinkButton>
        </div>
      </Shell>
    );
  }
  const cloud = account.cloud;

  const run = async (action: () => Promise<void>, problem: string | null = null) => {
    if (problem) return setError(problem);
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };
  const sendCode = () =>
    run(async () => {
      setSentTo(await cloud.sendResetCode(login.trim()));
      setStep('code');
    });

  if (step === 'find') {
    return (
      <Shell>
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(async () => {
              setFound(await cloud.recover(login.trim()));
              setStep('hint');
            }, login.trim() ? null : 'Enter your email or username');
          }}
        >
          <div>
            <h1 className="text-2xl font-semibold">Forgot your PIN?</h1>
            <p className="mt-2 text-subtle">Tell us who you are and we’ll show you the hint you left yourself.</p>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email or username</span>
            <input autoComplete="username" autoCapitalize="none" spellCheck={false} value={login} onChange={(e) => setLogin(e.target.value)} className={field} required />
          </label>
          <ErrorLine error={error} />
          <PrimaryButton type="submit" disabled={busy} className="sm:w-full">{busy ? 'One moment…' : 'Continue'}</PrimaryButton>
        </form>
      </Shell>
    );
  }

  if (step === 'hint' && found) {
    return (
      <Shell>
        <div className="space-y-5">
          <h1 className="text-2xl font-semibold">{found.hint ? 'Here’s your hint' : 'No hint saved'}</h1>
          <div className="flex gap-3 rounded-3xl bg-tonal p-4 text-on-tonal">
            <Lightbulb size={22} className="mt-0.5 shrink-0" aria-hidden />
            {found.hint ? (
              <p className="font-serif text-lg leading-snug">“{found.hint}”</p>
            ) : (
              <p>You didn’t leave a hint when you signed up. We can email you a code to choose a new PIN.</p>
            )}
          </div>
          {found.locked ? (
            <p className="text-sm text-subtle">Your account is locked for a little while after too many wrong PINs. An email code unlocks it straight away.</p>
          ) : (
            <form
              noValidate
              className="space-y-4"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void run(async () => {
                  await cloud.signIn(login.trim(), pin);
                  navigate('/');
                }, checkSignIn(login, pin));
              }}
            >
              <PinField purpose="current" label="Remembered it? Try your PIN" value={pin} onChange={setPin} />
              <ErrorLine error={error} />
              <PrimaryButton type="submit" disabled={busy} className="sm:w-full">{busy ? 'One moment…' : 'Sign in'}</PrimaryButton>
            </form>
          )}
          {cloud.capabilities.email && (
            <div className="space-y-3 border-t border-line pt-5">
              <p className="text-sm text-subtle">Still stuck? We’ll email a 6-digit code to {found.email} so you can choose a new PIN.</p>
              {found.locked && <ErrorLine error={error} />}
              <SecondaryButton type="button" onClick={sendCode} disabled={busy} className="sm:w-full">
                <Mail size={18} aria-hidden /> Email me a code
              </SecondaryButton>
            </div>
          )}
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void run(
            async () => {
              await cloud.confirmReset(login.trim(), code.trim(), newPin, hint.trim());
              navigate('/'); // signed in with the new PIN
            },
            !/^\d{6}$/.test(code.trim()) ? 'Enter the 6-digit code from your email' : pinProblem(newPin) || hintProblem(hint, newPin) || null,
          );
        }}
      >
        <div>
          <h1 className="text-2xl font-semibold">Check your email</h1>
          <p className="mt-2 text-subtle">We sent a 6-digit code to {sentTo}. Choose a new PIN and you’re back in.</p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Code from the email</span>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={`${field} tracking-[0.3em]`} required />
        </label>
        <PinField purpose="new" label="New PIN" value={newPin} onChange={setNewPin} help={`${PIN_MIN} to ${PIN_MAX} numbers. Avoid easy ones like 1234`} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">
            New PIN hint <span className="font-normal text-subtle">(optional)</span>
          </span>
          <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={80} placeholder="Something only you would understand" className={field} />
        </label>
        <ErrorLine error={error} />
        <PrimaryButton type="submit" disabled={busy} className="sm:w-full">{busy ? 'One moment…' : 'Save PIN and sign in'}</PrimaryButton>
        <button type="button" onClick={sendCode} disabled={busy} className="w-full py-2 text-sm font-medium text-accent underline-offset-2 hover:underline">
          Send a new code
        </button>
      </form>
    </Shell>
  );
}
