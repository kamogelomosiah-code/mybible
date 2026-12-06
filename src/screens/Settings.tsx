import { ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { IconLink, LinkButton, SecondaryButton, TopBar } from '../components/ui.tsx';
import { setChapterIntro, useChapterIntro } from '../lib/chapterIntro.ts';
import { ACCENT_THEMES, usePrefs, updatePrefs } from '../lib/prefs.ts';
import type { TextSize, Theme } from '../lib/types.ts';
import { useAccount } from '../state/account.tsx';
import { link } from '../lib/router.ts';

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

export function SettingsScreen() {
  const prefs = usePrefs();
  const account = useAccount();
  const intro = useChapterIntro();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  const signOut = async () => {
    setSigningOut(true);
    setSignOutError('');
    try {
      await account.cloud?.signOut();
    } catch {
      setSignOutError('You were signed out on this device, but the session could not be revoked on the server.');
    } finally {
      setSigningOut(false);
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
      <main className="mx-auto max-w-xl px-4 pb-10 pt-4 sm:px-5 lg:pt-10">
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
          <h3 className="mb-2 mt-5 text-sm font-medium">Accent colour</h3>
          <div role="radiogroup" aria-label="Accent colour" className="grid grid-cols-3 gap-2">
            {ACCENT_THEMES.map(({ id, label, color }) => (
              <button
                key={id}
                role="radio"
                aria-checked={prefs.accentTheme === id}
                onClick={() => updatePrefs({ accentTheme: id })}
                className={`flex min-h-11 items-center gap-2 rounded-2xl border px-3 text-sm font-medium transition-colors ${
                  prefs.accentTheme === id ? 'border-accent bg-tonal text-on-tonal' : 'border-line hover:bg-tonal/60'
                }`}
              >
                <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                {label}
              </button>
            ))}
          </div>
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
                  Signed in as <strong className="break-all font-semibold">{account.user.email}</strong>. Your place and settings follow you to
                  other devices.
                </p>
                <SecondaryButton onClick={signOut} disabled={signingOut}>
                  Sign out
                </SecondaryButton>
                {signOutError && <p role="status" className="text-sm text-subtle">{signOutError}</p>}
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
      </main>
    </div>
  );
}
