import { useState, type FormEvent, type ReactNode } from 'react';
import { checkCredentials, friendlyAuthError } from '../cloud/errors.ts';
import { LinkButton, PrimaryButton, TopBar } from '../components/ui.tsx';
import { link, navigate } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

const field = 'h-12 w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none transition-colors focus:border-accent';

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <TopBar title={<span className="text-base font-semibold">Reset password</span>} />
      <main className="mx-auto max-w-sm px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}

/** Forgot password: we email a 6-digit code, then the person types it with a new password. */
export function ResetPassword({ email: start }: { email: string }) {
  const account = useAccount();
  const [email, setEmail] = useState(start);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!account.ready) return <Shell><p className="text-center text-subtle">Connecting…</p></Shell>;
  if (!account.cloud || !account.cloud.capabilities.email) {
    return (
      <Shell>
        <div className="space-y-4 text-center">
          <p className="text-subtle">Resetting a password isn’t switched on for this site yet.</p>
          <LinkButton href={link('/signin')}>Go to sign in</LinkButton>
        </div>
      </Shell>
    );
  }
  const cloud = account.cloud;

  const run = async (e: FormEvent, action: () => Promise<void>, problem: string | null) => {
    e.preventDefault();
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

  if (!sent) {
    return (
      <Shell>
        <form noValidate className="space-y-5" onSubmit={(e) => run(e, async () => { await cloud.resetPassword(email); setSent(true); }, /^\S+@\S+\.\S+$/.test(email.trim()) ? null : 'Enter a valid email address')}>
          <div>
            <h1 className="text-2xl font-semibold">Forgot your password?</h1>
            <p className="mt-2 text-subtle">We’ll email you a 6-digit code.</p>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email</span>
            <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} required />
          </label>
          <div aria-live="polite" className="min-h-5 text-sm">{error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}</div>
          <PrimaryButton type="submit" disabled={busy} className="sm:w-full">{busy ? 'One moment…' : 'Send code'}</PrimaryButton>
        </form>
      </Shell>
    );
  }

  return (
    <Shell>
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) =>
          run(
            e,
            async () => {
              await cloud.confirmReset(email, code.trim(), password);
              navigate('/'); // signed in with the new password
            },
            !/^\d{6}$/.test(code.trim()) ? 'Enter the 6-digit code from your email' : checkCredentials('a@b.co', password, true),
          )
        }
      >
        <div>
          <h1 className="text-2xl font-semibold">Check your email</h1>
          <p className="mt-2 text-subtle">If {email.trim()} has an account, a 6-digit code is on its way. You’ll be signed in once your new password is saved.</p>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Code</span>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} className={field} required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">New password</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} required />
          <span className="mt-1.5 block text-sm text-subtle">At least 8 characters</span>
        </label>
        <div aria-live="polite" className="min-h-5 text-sm">{error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}</div>
        <PrimaryButton type="submit" disabled={busy} className="sm:w-full">{busy ? 'One moment…' : 'Save password'}</PrimaryButton>
      </form>
    </Shell>
  );
}
