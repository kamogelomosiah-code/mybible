// Accent colours the reader can choose. Every colour is checked (accents.test.ts) so button text and links stay readable in light and dark.
import type { Theme } from '../lib/types.ts';

export type AccentId = 'brown' | 'blue' | 'green' | 'teal' | 'purple' | 'rose' | 'orange' | 'slate';

export interface AccentDef {
  id: AccentId;
  label: string;
  /** The accent in light mode, and in dark mode. */
  light: string;
  dark: string;
}

export const DEFAULT_ACCENT: AccentId = 'brown';

export const ACCENTS: AccentDef[] = [
  { id: 'brown', label: 'Warm brown', light: '#8b6f47', dark: '#c9a877' },
  { id: 'blue', label: 'Blue', light: '#2f5f9e', dark: '#8ab4f8' },
  { id: 'green', label: 'Green', light: '#3b6b3f', dark: '#8fc79a' },
  { id: 'teal', label: 'Teal', light: '#1f6f78', dark: '#7fcfd8' },
  { id: 'purple', label: 'Purple', light: '#6a4c9c', dark: '#c3a9f0' },
  { id: 'rose', label: 'Rose', light: '#a1405c', dark: '#f0a0b8' },
  { id: 'orange', label: 'Orange', light: '#a2541a', dark: '#f0b06e' },
  { id: 'slate', label: 'Slate', light: '#4a5568', dark: '#b4c0d0' },
];

export const ACCENT_BY_ID = Object.fromEntries(ACCENTS.map((a) => [a.id, a])) as Record<AccentId, AccentDef>;
/** A colour the reader picked themselves, as #rrggbb. */
export type CustomAccent = `#${string}`;
export type Accent = AccentId | CustomAccent;
export const isCustomAccent = (v: unknown): v is CustomAccent => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export const isAccent = (v: unknown): v is Accent => typeof v === 'string' && (Object.hasOwn(ACCENT_BY_ID, v) || isCustomAccent(v));

/** Moves a colour toward `to` until it reads well (4.5:1) against `bg`. */
function readable(hex: string, bg: string, to: string): string {
  let c = hex.toLowerCase();
  for (let t = 0.05; contrast(c, bg) < 4.5 && t <= 1; t += 0.05) c = mix(hex.toLowerCase(), to, t);
  return c;
}
/** Light and dark versions of a custom colour, both readable. */
const customDef = (hex: string): AccentDef => ({ id: 'brown', label: 'Custom', light: readable(hex, '#ffffff', '#000000'), dark: readable(hex, '#121212', '#ffffff') });

/** The mix of two #rrggbb colours; t is how much of b (0 to 1). */
export function mix(a: string, b: string, t: number): string {
  const part = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t);
  return `#${[1, 3, 5].map((i) => part(i).toString(16).padStart(2, '0')).join('')}`;
}

const luminance = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

/** WCAG contrast ratio of two colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export interface AccentColors {
  accent: string;
  onAccent: string;
  tonal: string;
  onTonal: string;
}

/** The four colours the pages use for buttons, links and soft highlights. */
export function accentColors(id: Accent, theme: Theme): AccentColors {
  const a = isCustomAccent(id) ? customDef(id) : ACCENT_BY_ID[id];
  return theme === 'dark'
    ? { accent: a.dark, onAccent: '#121212', tonal: mix(a.dark, '#121212', 0.78), onTonal: mix(a.dark, '#ffffff', 0.55) }
    : { accent: a.light, onAccent: '#ffffff', tonal: mix(a.light, '#ffffff', 0.84), onTonal: mix(a.light, '#000000', 0.6) };
}

/** CSS variables to set on the page for a choice, or null for the built-in warm brown (which the stylesheet already holds). */
export function accentVars(id: Accent, theme: Theme): Record<string, string> | null {
  if (id === DEFAULT_ACCENT) return null;
  const c = accentColors(id, theme);
  return { '--accent': c.accent, '--on-accent': c.onAccent, '--tonal': c.tonal, '--on-tonal': c.onTonal };
}
