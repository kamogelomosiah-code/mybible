import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { friendlyAuthError } from '../cloud/errors.ts';
import { GoogleAuthButton } from '../components/GoogleAuthButton.tsx';
import { IconLink, LinkButton, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { updatePrefs } from '../lib/prefs.ts';
import { link, navigate } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

export function Auth({ mode }: { mode: 'signin' | 'signup' }) {
  const account = useAccount();
  const creating = mode === 'signup';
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
      <main className="mx-auto max-w-sm px-4 py-8 sm:px-6 sm:py-10">{body}</main>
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
          You’re signed in as <strong className="break-all">{account.user.email}</strong>.
        </p>
        <LinkButton href={link('/')}>Go to home</LinkButton>
      </div>,
    );
  }
  if (!account.cloud?.capabilities.google) {
    return shell(
      <div className="space-y-4 text-center">
        <div>
          <h1 className="text-2xl font-semibold">Google sign-in is not set up</h1>
          <p className="mt-2 text-subtle">You can still read the Bible without an account.</p>
        </div>
        <LinkButton href={link('/')}>Back to home</LinkButton>
      </div>,
    );
  }

  const googleSignIn = async (credential: string) => {
    if (!account.cloud) return setError('Still connecting. Try again in a moment');
    setError('');
    setBusy(true);
    try {
      const user = await account.cloud.signInWithGoogle(credential);
      if (user.name) updatePrefs({ name: user.name });
      navigate('/'); // signed in: straight to home
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return shell(
    <div className="space-y-5">
      <div>
        <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="mb-5 h-12 w-12 rounded-2xl" />
        <h1 className="text-2xl font-semibold">{creating ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-subtle">
          {creating ? `Use your Google account to share verses and plans, and keep your place in ${APP_NAME} on every device.` : 'Continue with Google to pick up where you left off.'}
        </p>
      </div>
      <div aria-live="polite" className="min-h-5 text-sm">
        {error && <p className="font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
      </div>
      <GoogleAuthButton onCredential={googleSignIn} onError={setError} disabled={busy} />

      <div className="flex flex-col items-center gap-3 text-sm">
        <a href={creating ? link('/signin') : link('/signup')} className="font-medium text-accent underline-offset-2 hover:underline">
          {creating ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </a>
        <a href={link('/')} className="text-subtle underline-offset-2 hover:underline">
          Keep reading without an account
        </a>
      </div>
    </div>,
  );
}
