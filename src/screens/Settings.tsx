import { APP_NAME } from '../config.ts';
import { ArrowLeft, Check, Maximize, Minimize, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { IconLink, LinkButton, SecondaryButton, TopBar } from '../components/ui.tsx';
import { setChapterIntro, useChapterIntro } from '../lib/chapterIntro.ts';
import { usePrefs, updatePrefs } from '../lib/prefs.ts';
import { ACCENTS, accentColors, DEFAULT_ACCENT, isAccent, isCustomAccent } from '../data/accents.ts';
import type { TextSize, Theme } from '../lib/types.ts';
import { useAccount } from '../state/account.tsx';
import { link } from '../lib/router.ts';
import { startRegistration, type PublicKeyCredentialCreationOptionsJSON } from '@simplewebauthn/browser';
import { clearInstallPrompt, getInstallPrompt, subscribeInstallPrompt, type InstallPromptEvent } from '../lib/install.ts';
import { friendlyAuthError, passwordProblem } from '../cloud/errors.ts';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4 rounded-3xl bg-card p-5">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">{title}</h2>
      {children}
    </section>
  );
}

function Choice<T extends string>({ value, options, onPick, label }: { value: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-page p-1">
      {options.map(([id, text]) => (
        <button
          key={id}
          role="radio"
          aria-checked={value === id}
          onClick={() => onPick(id)}
          className={`min-h-11 rounded-full px-3 text-[15px] font-medium transition-colors ${value === id ? 'bg-tonal text-on-tonal shadow-sm' : 'text-ink hover:bg-tonal/60'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(getInstallPrompt);
  const [message, setMessage] = useState('');
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    const update = () => setStandalone(window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    const available = () => {
      setPrompt(getInstallPrompt());
      setMessage('');
    };
    const installed = () => {
      setPrompt(getInstallPrompt());
      setStandalone(true);
      setMessage('App installed. Your reading and account data stay saved.');
    };
    update();
    const unsubscribe = subscribeInstallPrompt(available);
    addEventListener('appinstalled', installed);
    return () => {
      unsubscribe();
      removeEventListener('appinstalled', installed);
    };
  }, []);

  const install = async () => {
    if (!prompt) {
      setMessage(standalone ? 'The app is already installed.' : 'To install, use your browser menu and choose “Install app” or “Add to Home Screen”.');
      return;
    }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    setMessage(choice.outcome === 'accepted' ? 'Installing the app…' : 'Install canceled. You can try again any time.');
    clearInstallPrompt();
  };

  return (
    <Section title="Install app">
      <p className="mb-3 text-sm text-subtle">Install My Bible for a home-screen shortcut and offline access to pages you have already opened. Updates do not clear your saved data.</p>
      <button type="button" onClick={() => void install()} className="inline-flex h-11 items-center rounded-full bg-tonal px-5 text-sm font-semibold text-on-tonal">
        {standalone ? 'App installed' : 'Install app'}
      </button>
      {message && <p role="status" className="mt-3 text-sm text-subtle">{message}</p>}
    </Section>
  );
}

export function SettingsScreen() {
  const prefs = usePrefs();
  const account = useAccount();
  const intro = useChapterIntro();
  const [signingOut, setSigningOut] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyMessage, setPasskeyMessage] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    setFullscreenSupported(Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen));
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await account.cloud?.signOut();
    } finally {
      setSigningOut(false);
    }
  };

  const createPasskey = async () => {
    if (!account.cloud) return;
    setPasskeyBusy(true);
    setPasskeyMessage('');
    try {
      const options = await account.cloud.passkeyRegisterOptions();
      const challenge = String(options.challenge);
      const response = await startRegistration({ optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON });
      await account.cloud.passkeyRegister(challenge, response);
      setPasskeyMessage('Passkey created. You can use it to sign in on this device.');
    } catch {
      setPasskeyMessage('Could not create a passkey. Try again on a supported device.');
    } finally {
      setPasskeyBusy(false);
    }
  };

  const toggleFullscreen = async () => {
    setFullscreenError('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (reason) {
      setFullscreenError((reason as Error).message || 'Could not change fullscreen mode.');
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    const issue = passwordProblem(newPassword) || (confirmPassword !== newPassword ? 'The passwords do not match' : '');
    if (issue) {
      setPasswordError(issue);
      return;
    }
    if (!account.cloud) return;
    setChangingPassword(true);
    setPasswordError('');
    setPasswordNotice('');
    try {
      await account.cloud.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice('Your password has been changed.');
    } catch (reason) {
      setPasswordError(friendlyAuthError(reason));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <TopBar
        left={
          <IconLink href={link('/')} label="Back to home">
            <ArrowLeft size={22} />
          </IconLink>
        }
        title={<h1 className="text-base font-semibold">Settings</h1>}
      />
      <main className="mx-auto max-w-xl px-5 pb-10 pt-4 lg:pt-10">
        <InstallApp />
        <Section title="Text size">
          <Choice<TextSize>
            label="Text size"
            value={prefs.textSize}
            options={[
              ['small', 'Small'],
              ['medium', 'Medium'],
              ['large', 'Large'],
            ]}
            onPick={(textSize) => updatePrefs({ textSize })}
          />
          <p className="scripture mt-4 text-ink" style={{ fontSize: `var(--scripture-size)` }}>
            In the beginning God created the heavens and the earth.
          </p>
        </Section>

        <Section title="Appearance">
          <Choice<Theme>
            label="Light or dark"
            value={prefs.theme}
            options={[
              ['light', 'Light'],
              ['dark', 'Dark'],
            ]}
            onPick={(theme) => updatePrefs({ theme })}
          />
        </Section>

        <Section title="Screen">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            disabled={!fullscreenSupported}
            aria-pressed={fullscreen}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-tonal px-5 text-sm font-semibold text-on-tonal disabled:opacity-50"
          >
            {fullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
            {fullscreen ? 'Exit full screen' : 'Full screen'}
          </button>
          <p className="mt-3 text-sm text-subtle">
            {fullscreenSupported ? 'Use more of your screen for reading.' : 'Full screen is not available in this browser.'}
          </p>
          {fullscreenError && <p role="alert" className="mt-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{fullscreenError}</p>}
        </Section>

        <Section title="Accent colour">
          <div role="radiogroup" aria-label="Accent colour" className="grid grid-cols-5 gap-2.5 sm:grid-cols-9">
            {ACCENTS.map((a) => {
              const chosen = (isAccent(prefs.accent) ? prefs.accent : DEFAULT_ACCENT) === a.id;
              return (
                <button
                  key={a.id}
                  role="radio"
                  aria-checked={chosen}
                  aria-label={a.label}
                  title={a.label}
                  onClick={() => updatePrefs({ accent: a.id })}
                  className={`flex aspect-square items-center justify-center rounded-full border-2 transition ${chosen ? 'border-ink' : 'border-transparent hover:border-line'}`}
                >
                  <span className="flex h-3/4 w-3/4 items-center justify-center rounded-full text-white" style={{ background: accentColors(a.id, prefs.theme).accent }}>
                    {chosen && <Check size={18} strokeWidth={3} style={{ color: accentColors(a.id, prefs.theme).onAccent }} />}
                  </span>
                </button>
              );
            })}
            <label
              title="Your own colour"
              className={`relative flex aspect-square cursor-pointer items-center justify-center rounded-full border-2 transition ${isCustomAccent(prefs.accent) ? 'border-ink' : 'border-transparent hover:border-line'}`}
            >
              <span
                className="flex h-3/4 w-3/4 items-center justify-center rounded-full"
                style={{ background: isCustomAccent(prefs.accent) ? accentColors(prefs.accent, prefs.theme).accent : 'conic-gradient(#e35d6a, #f0b06e, #e8d36a, #8fc79a, #7fcfd8, #8ab4f8, #c3a9f0, #e35d6a)' }}
              >
                {isCustomAccent(prefs.accent) ? <Check size={18} strokeWidth={3} style={{ color: accentColors(prefs.accent, prefs.theme).onAccent }} /> : <Plus size={18} strokeWidth={3} className="text-white drop-shadow" />}
              </span>
              <input
                type="color"
                aria-label="Choose your own colour"
                value={isCustomAccent(prefs.accent) ? prefs.accent : '#8b6f47'}
                onChange={(e) => updatePrefs({ accent: e.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>
          <p className="mt-3 text-sm text-subtle">Tap the last circle to pick any colour; it is adjusted so text stays readable. Colours buttons, links and highlights. It follows you to your other devices when you are signed in.</p>
        </Section>

        <Section title="Before each chapter">
          <Choice<'on' | 'off'>
            label="Chapter overview"
            value={intro ? 'on' : 'off'}
            options={[
              ['on', 'Show overview'],
              ['off', 'Go to the text'],
            ]}
            onPick={(v) => setChapterIntro(v === 'on')}
          />
          <p className="mt-3 text-sm text-subtle">A short overview of the chapter and its key verses, then you start reading.</p>
        </Section>

        <Section title="Your name">
          <label className="block">
            <span className="mb-2 block text-sm text-subtle">Your first and last name. The greeting uses your first name; what you share shows your first name and last initial.</span>
            <input
              value={prefs.name}
              onChange={(e) => updatePrefs({ name: e.target.value.slice(0, 40) })}
              placeholder="First and last name"
              autoComplete="name"
              className="h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none transition-colors focus:border-accent"
            />
          </label>
        </Section>

        {account.available && (
          <Section title="Account">
            {!account.ready ? (
              <p className="text-subtle">Checking your account…</p>
            ) : account.user ? (
              <div className="space-y-4">
                <p>
                  Signed in as <strong className="break-all font-semibold">{account.user.username ? `@${account.user.username}` : account.user.email}</strong>
                  {account.user.username && <span className="text-subtle"> ({account.user.email})</span>}. Your place and settings follow you to
                  other devices.
                </p>
                <SecondaryButton onClick={signOut} disabled={signingOut}>
                  Sign out
                </SecondaryButton>
                <form onSubmit={(event) => void changePassword(event)} className="space-y-3 border-t border-line pt-4">
                  <h3 className="font-semibold">Change password</h3>
                  <label className="block text-sm">Current password<input type="password" required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none focus:border-accent" /></label>
                  <label className="block text-sm">New password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none focus:border-accent" /></label>
                  <label className="block text-sm">Confirm new password<input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 h-12 w-full rounded-2xl border-2 border-line bg-page px-4 text-base outline-none focus:border-accent" /></label>
                  {passwordError && <p role="alert" className="text-sm text-[#b3261e] dark:text-[#f2b8b5]">{passwordError}</p>}
                  {passwordNotice && <p role="status" className="text-sm text-accent">{passwordNotice}</p>}
                  <button type="submit" disabled={changingPassword} className="h-11 rounded-full bg-tonal px-5 text-sm font-semibold text-on-tonal disabled:opacity-60">{changingPassword ? 'Changing…' : 'Update password'}</button>
                </form>
                <div className="border-t border-line pt-4">
                  <p className="mb-3 text-sm text-subtle">Use Face ID, Touch ID, fingerprint or your Android screen lock instead of typing a password.</p>
                  <SecondaryButton onClick={() => void createPasskey()} disabled={passkeyBusy}>
                    {passkeyBusy ? 'Waiting…' : 'Create a passkey'}
                  </SecondaryButton>
                  {passkeyMessage && <p aria-live="polite" className="mt-3 text-sm text-subtle">{passkeyMessage}</p>}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-subtle">Sign in to keep your place and settings on every device. Reading never needs an account.</p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <LinkButton href={link('/signin')}>Sign in</LinkButton>
                  <LinkButton href={link('/signup')} variant="secondary">
                    Create account
                  </LinkButton>
                </div>
              </div>
            )}
          </Section>
        )}
        <p className="mt-10 text-center text-xs text-muted">{APP_NAME} {import.meta.env.VITE_APP_VERSION}</p>
      </main>
    </div>
  );
}
