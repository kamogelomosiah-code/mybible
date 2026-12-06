export type TextSize = 'small' | 'medium' | 'large';
export type Theme = 'light' | 'dark';
export const ACCENT_THEME_IDS = ['earth', 'ocean', 'forest', 'rose', 'violet', 'amber'] as const;
export type AccentTheme = (typeof ACCENT_THEME_IDS)[number];

/** Reader settings. `updatedAt` is 0 until the user changes something, so a synced copy always wins over untouched defaults. */
export interface Prefs {
  textSize: TextSize;
  theme: Theme;
  accentTheme: AccentTheme;
  name: string;
  /** Bible translation id (folder under public/bibles). */
  translation: string;
  updatedAt: number;
}

/** Where the user stopped reading. */
export interface Place {
  book: string;
  chapter: number;
  verse: number;
  updatedAt: number;
}

/** One saved record per user in MasterAPI (bible-profile-<uid>). Every field is optional because a new account has none. */
export interface Profile {
  name?: string;
  lastBook?: string;
  lastChapter?: number;
  lastVerse?: number;
  /** When the place was saved (ms since 1970). The newest place wins across devices. */
  updatedAt?: number;
  textSize?: TextSize;
  theme?: Theme;
  accentTheme?: AccentTheme;
  translation?: string;
  /** When settings were last changed. */
  prefsUpdatedAt?: number;
  /** Highlighted verses: "JHN.3.16" -> colour. */
  highlights?: Record<string, HighlightColor>;
  highlightsUpdatedAt?: number;
  /** Reading plans this reader follows: plan id -> progress. */
  plans?: Record<string, PlanProgress>;
  plansUpdatedAt?: number;
}

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink';

export interface Highlights {
  items: Record<string, HighlightColor>;
  updatedAt: number;
}

/** How far someone is in one reading plan. Days are numbered from 1. */
export interface PlanProgress {
  startedAt: number;
  /** Last time they ticked a day (or started), so the most recent plan shows first. */
  at: number;
  done: number[];
}

export interface PlansState {
  items: Record<string, PlanProgress>;
  updatedAt: number;
}
