import { ArrowLeft, Mail } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { friendlyAuthError, passwordProblem, validEmail } from '../cloud/errors.ts';
import { IconLink, LinkButton, PrimaryButton, SecondaryButton, TopBar } from '../components/ui.tsx';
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
        title={<span className="text-base font-semibold">Reset password</span>}
      />
      <main className="mx-auto max-w-sm px-5 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}

function ErrorLine({ error }: { error: string }) {
  return <div aria-live="polite" className="min-h-5 text-sm">{error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}</div>;
}

/** Reset a password only after the email code has been verified by the server. */
export function ForgotPin({ login: start }: { login: string }) {
  const account = useAccount();
  const [login, setLogin] = useState(start);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [sentTo, setSentTo] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!account.ready) return <Shell><p className="text-center text-subtle">Connecting…</p></Shell>;
  if (!account.cloud) {
    return (
      <Shell>
        <div className="space-y-4 text-center">
          <p className="text-subtle">Password recovery isn’t available on this site.</p>
          <LinkButton href={link('/')}>Back to home</LinkButton>
        </div>
      </Shell>
    );
  }
  const cloud = account.cloud;
  if (!cloud.capabilities.email) {
    return (
      <Shell>
        <div className="space-y-4 text-center">
          <p className="text-subtle">Password recovery email is not configured on this site. Please contact support for help signing in.</p>
          <LinkButton href={link('/signin')}>Back to sign in</LinkButton>
        </div>
      </Shell>
    );
  }
  const run = async (action: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (reason) {
      setError(friendlyAuthError(reason));
    } finally {
      setBusy(false);
    }
  };
  const sendCode = () => run(async () => {
    const masked = await cloud.sendResetCode(login.trim());
    setSentTo(masked);
    setStep('code');
  });

  if (step === 'email') {
    return (
      <Shell>
        <form
          noValidate
          className="space-y-5"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (!validEmail(login)) {
              setError('Enter the email address you used to sign up');
              return;
            }
            void sendCode();
          }}
        >
          <div>
            <h1 className="text-2xl font-semibold">Forgot your password?</h1>
            <p className="mt-2 text-subtle">We’ll send a one-time code to your email so you can set a new password. We never send passwords by email.</p>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email address</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              className={field}
              required
            />
          </label>
          <ErrorLine error={error} />
          <PrimaryButton type="submit" disabled={busy || !account.cloud.capabilities.email} className="w-full">
            {busy ? 'Sending code…' : 'Email me a code'}
          </PrimaryButton>
        </form>
      </Shell>
    );
  }

  return (
    <Shell>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          const issue = !/^\d{6}$/.test(code.trim())
            ? 'Enter the 6-digit code from your email'
            : passwordProblem(password);
          if (issue) {
            setError(issue);
            return;
          }
          void run(async () => {
            await cloud.confirmReset(login.trim(), code.trim(), password);
            navigate('/');
          });
        }}
      >
        <div>
          <h1 className="text-2xl font-semibold">Check your email</h1>
          <p className="mt-2 text-subtle">
            {sentTo
              ? `If an account exists for this address, a code has been sent to ${sentTo}.`
              : 'If an account exists for this address, a code has been sent.'}
          </p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">One-time code</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            className={`${field} tracking-[0.3em]`}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">New password</span>
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            maxLength={128}
            className={field}
            required
          />
          <span className="mt-1.5 block text-sm text-subtle">Use at least 8 characters.</span>
        </label>
        <ErrorLine error={error} />
        <PrimaryButton type="submit" disabled={busy} className="w-full">
          {busy ? 'Saving…' : 'Save new password'}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={sendCode} disabled={busy} className="w-full">
          <Mail size={18} aria-hidden /> Send a new code
        </SecondaryButton>
      </form>
    </Shell>
  );
}
