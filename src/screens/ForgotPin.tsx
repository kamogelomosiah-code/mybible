import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { friendlyAuthError, passwordProblem, validEmail } from '../cloud/errors.ts';
import { IconLink, LinkButton, PrimaryButton, TopBar } from '../components/ui.tsx';
import { link } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';

function Shell({ children, returnTo }: { children: ReactNode; returnTo?: string }) {
  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link(`/signin${returnTo ? `?return=${encodeURIComponent(returnTo)}` : ''}`)} label="Back to sign in">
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
  return <div aria-live="polite" className="min-h-5 text-sm">{error && <p role="alert" className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}</div>;
}

/** Password reset links are single-use and validated by the account server. */
export function ForgotPin({ login: start, token, returnTo }: { login: string; token: string; returnTo?: string }) {
  const account = useAccount();
  const [login, setLogin] = useState(start);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!account.ready) return <Shell returnTo={returnTo}><p className="text-center text-subtle">Connecting…</p></Shell>;
  if (!account.cloud) {
    return (
      <Shell returnTo={returnTo}>
        <div className="space-y-4 text-center">
          <p className="text-subtle">Password recovery isn’t available on this site.</p>
          <LinkButton href={link('/')}>Back to home</LinkButton>
        </div>
      </Shell>
    );
  }
  if (!account.cloud.capabilities.email) {
    return (
      <Shell returnTo={returnTo}>
        <div className="space-y-4 text-center">
          <p className="text-subtle">Password recovery email is not configured on this site. Please contact support for help signing in.</p>
          <LinkButton href={link(`/signin${returnTo ? `?return=${encodeURIComponent(returnTo)}` : ''}`)}>Back to sign in</LinkButton>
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
  const sendLink = () => run(async () => {
    await account.cloud!.sendResetLink(login.trim(), returnTo);
    setSent(true);
  });

  if (success) {
    return (
      <Shell returnTo={returnTo}>
        <div className="space-y-5 text-center">
          <h1 className="text-2xl font-semibold">Password updated</h1>
          <p className="text-subtle">Your password has been changed. Sign in with your new password to continue.</p>
          <LinkButton href={link(`/signin${returnTo ? `?return=${encodeURIComponent(returnTo)}` : ''}`)}>Go to sign in</LinkButton>
        </div>
      </Shell>
    );
  }

  if (!token && sent) {
    return (
      <Shell returnTo={returnTo}>
        <div className="space-y-5 text-center">
          <h1 className="text-2xl font-semibold">Check your email</h1>
          <p role="status" className="text-subtle">If an account exists, we&apos;ve sent a link. It expires shortly and works once.</p>
          <LinkButton href={link(`/signin${returnTo ? `?return=${encodeURIComponent(returnTo)}` : ''}`)}>Back to sign in</LinkButton>
        </div>
      </Shell>
    );
  }

  if (!token) {
    return (
      <Shell returnTo={returnTo}>
        <form
          noValidate
          className="space-y-5"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (!validEmail(login)) {
              setError('Enter the email address you used to sign up');
              return;
            }
            void sendLink();
          }}
        >
          <div>
            <h1 className="text-2xl font-semibold">Forgot your password?</h1>
            <p className="mt-2 text-subtle">We’ll email a one-time link to set a new password. We never send passwords by email.</p>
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
          <PrimaryButton type="submit" disabled={busy} className="w-full">
            {busy ? 'Sending link…' : 'Email me a reset link'}
          </PrimaryButton>
        </form>
      </Shell>
    );
  }

  return (
    <Shell returnTo={returnTo}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          const issue = passwordProblem(password) || (confirmPassword !== password ? 'The passwords do not match' : '');
          if (issue) {
            setError(issue);
            return;
          }
          void run(async () => {
            await account.cloud!.confirmReset(token, password);
            await account.cloud!.signOut();
            setSuccess(true);
          });
        }}
      >
        <div>
          <h1 className="text-2xl font-semibold">Choose a new password</h1>
          <p className="mt-2 text-subtle">This secure link works once and expires shortly. Request another link if it no longer works.</p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">New password</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} maxLength={128} className={field} required />
          <span className="mt-1.5 block text-sm text-subtle">Use at least 8 characters.</span>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Confirm new password</span>
          <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} maxLength={128} className={field} required />
        </label>
        <ErrorLine error={error} />
        <PrimaryButton type="submit" disabled={busy} className="w-full">
          {busy ? 'Saving…' : 'Save new password'}
        </PrimaryButton>
      </form>
    </Shell>
  );
}
