// Reader settings (text size, light/dark, first name). Saved on this device straight away; synced to the account when signed in.
import { useSyncExternalStore } from 'react';
import { DEFAULT_TRANSLATION } from '../config.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { ACCENT_THEME_IDS, type AccentTheme, type Prefs, type TextSize } from './types.ts';

export const TEXT_PX: Record<TextSize, number> = { small: 16, medium: 18, large: 21 };
export const ACCENT_THEMES: { id: AccentTheme; label: string; color: string }[] = [
  { id: 'earth', label: 'Earth', color: '#8b6f47' },
  { id: 'ocean', label: 'Ocean', color: '#386a86' },
  { id: 'forest', label: 'Forest', color: '#427357' },
  { id: 'rose', label: 'Rose', color: '#9a5266' },
  { id: 'violet', label: 'Violet', color: '#6c5a9e' },
  { id: 'amber', label: 'Amber', color: '#9a650f' },
];

const KEY = 'app.prefs';

function systemTheme(): Prefs['theme'] {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function load(): Prefs {
  const base: Prefs = { textSize: 'medium', theme: systemTheme(), accentTheme: 'earth', name: '', translation: DEFAULT_TRANSLATION, updatedAt: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      textSize: saved.textSize in TEXT_PX ? saved.textSize : base.textSize,
      theme: saved.theme === 'dark' || saved.theme === 'light' ? saved.theme : base.theme,
      accentTheme: ACCENT_THEME_IDS.includes(saved.accentTheme) ? saved.accentTheme : base.accentTheme,
      name: typeof saved.name === 'string' ? saved.name : '',
      translation: TRANSLATION_BY_ID[saved.translation] ? saved.translation : DEFAULT_TRANSLATION,
      updatedAt: Number(saved.updatedAt) || 0,
    };
  } catch {
    return base;
  }
}

let current: Prefs = load();
const listeners = new Set<() => void>();

function commit(next: Prefs) {
  current = next;
  localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

export const getPrefs = (): Prefs => current;

/** The user changed a setting. */
export function updatePrefs(patch: Partial<Pick<Prefs, 'textSize' | 'theme' | 'accentTheme' | 'name' | 'translation'>>): void {
  commit({ ...current, ...patch, updatedAt: Date.now() });
}

/** Settings that came from the account keep their own time, so they are not mistaken for a new local change. */
export function adoptPrefs(prefs: Prefs): void {
  // An account may still hold a translation this version no longer offers.
  commit({
    ...prefs,
    accentTheme: ACCENT_THEME_IDS.includes(prefs.accentTheme) ? prefs.accentTheme : 'earth',
    translation: TRANSLATION_BY_ID[prefs.translation] ? prefs.translation : DEFAULT_TRANSLATION,
  });
}

export function subscribePrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const usePrefs = (): Prefs => useSyncExternalStore(subscribePrefs, getPrefs);
