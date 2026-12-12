import { isAccent } from '../data/accents.ts';
import { isBookmark } from './bookmarkRef.ts';
import type { Highlights, HighlightColor, Place, PlanProgress, PlansState, Prefs, Profile } from './types.ts';

const SIZES = ['small', 'medium', 'large'];
const THEMES = ['light', 'dark'];
export const HIGHLIGHT_COLORS: HighlightColor[] = ['yellow', 'green', 'blue', 'pink'];
export const REF_RE = /^[0-9A-Z]{3}\.\d{1,3}\.\d{1,3}$/;

/** Only well-formed entries survive, so a bad record can't break the reader. */
export function cleanHighlights(input: unknown): Record<string, HighlightColor> {
  const out: Record<string, HighlightColor> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [k, v] of Object.entries(input)) if (REF_RE.test(k) && HIGHLIGHT_COLORS.includes(v as HighlightColor)) out[k] = v as HighlightColor;
  return out;
}

const PLAN_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_FOLLOWED = 50;

/** Plan progress from storage or the account; bad entries are dropped. */
export function cleanPlans(input: unknown): Record<string, PlanProgress> {
  const out: Record<string, PlanProgress> = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [id, p] of Object.entries(input).slice(0, MAX_FOLLOWED)) {
    if (!PLAN_ID_RE.test(id) || !p || typeof p !== 'object') continue;
    const { startedAt, at, done } = p as Partial<PlanProgress>;
    if (!Number.isFinite(startedAt) || !Array.isArray(done)) continue;
    out[id] = {
      startedAt: Number(startedAt),
      at: Number.isFinite(at) ? Number(at) : Number(startedAt),
      done: [...new Set(done.filter((d) => Number.isInteger(d) && d >= 1 && d <= 400))].sort((a, b) => a - b),
    };
  }
  return out;
}

export function profileFromPlans(p: PlansState): Profile {
  return { plans: p.items, plansUpdatedAt: p.updatedAt };
}

/** Plans: like highlights, the newer of the device's and the account's set wins. */
export function reconcilePlans(local: PlansState, remote: Profile | null): { plans: PlansState; push: boolean } {
  const at = Number(remote?.plansUpdatedAt) || 0;
  if (remote && at > local.updatedAt) return { plans: { items: cleanPlans(remote.plans), updatedAt: at }, push: false };
  return { plans: local, push: local.updatedAt > at };
}

export function profileFromHighlights(h: Highlights): Profile {
  return { highlights: h.items, highlightsUpdatedAt: h.updatedAt };
}

/** Highlights: the newer of the device's and the account's set wins. */
export function reconcileHighlights(local: Highlights, remote: Profile | null): { highlights: Highlights; push: boolean } {
  const at = Number(remote?.highlightsUpdatedAt) || 0;
  if (remote && at > local.updatedAt) return { highlights: { items: cleanHighlights(remote.highlights), updatedAt: at }, push: false };
  return { highlights: local, push: local.updatedAt > at };
}

export function placeFromProfile(p: Profile | null): Place | null {
  if (!p?.lastBook || !Number.isInteger(p.lastChapter) || !(p.lastChapter! >= 1)) return null;
  return {
    book: p.lastBook,
    chapter: p.lastChapter!,
    verse: Number.isInteger(p.lastVerse) && p.lastVerse! >= 1 ? p.lastVerse! : 1,
    updatedAt: Number(p.updatedAt) || 0,
  };
}

export function profileFromPlace(pl: Place): Profile {
  return { lastBook: pl.book, lastChapter: pl.chapter, lastVerse: pl.verse, updatedAt: pl.updatedAt };
}

export function profileFromPrefs(pr: Prefs): Profile {
  return { name: pr.name, textSize: pr.textSize, theme: pr.theme, accent: pr.accent, ...(pr.bookmark !== undefined && (pr.bookmark || pr.updatedAt) ? { bookmark: pr.bookmark } : {}), translation: pr.translation, prefsUpdatedAt: pr.updatedAt };
}

export interface Reconciled {
  place: Place | null;
  prefs: Prefs;
  /** The device is newer than the account, so the account should be updated. */
  pushPlace: boolean;
  pushPrefs: boolean;
}

/** Signing in: keep whichever of the device's and the account's data is newer, separately for place and settings. */
export function reconcile(local: { place: Place | null; prefs: Prefs }, remote: Profile | null): Reconciled {
  const remotePlace = placeFromProfile(remote);
  let place = local.place;
  let pushPlace = false;
  if (remotePlace && (!local.place || remotePlace.updatedAt > local.place.updatedAt)) place = remotePlace;
  else if (local.place && (!remotePlace || local.place.updatedAt > remotePlace.updatedAt)) pushPlace = true;

  let prefs = local.prefs;
  let pushPrefs = false;
  const remotePrefsAt = Number(remote?.prefsUpdatedAt) || 0;
  if (remote && remotePrefsAt > local.prefs.updatedAt) {
    prefs = {
      textSize: SIZES.includes(remote.textSize as string) ? remote.textSize! : local.prefs.textSize,
      theme: THEMES.includes(remote.theme as string) ? remote.theme! : local.prefs.theme,
      accent: isAccent(remote.accent) ? remote.accent : local.prefs.accent,
      ...(remote.bookmark === '' || isBookmark(remote.bookmark) ? { bookmark: remote.bookmark } : local.prefs.bookmark !== undefined ? { bookmark: local.prefs.bookmark } : {}),
      name: typeof remote.name === 'string' ? remote.name : local.prefs.name,
      translation: typeof remote.translation === 'string' && remote.translation ? remote.translation : local.prefs.translation,
      updatedAt: remotePrefsAt,
    };
  } else if (local.prefs.updatedAt > remotePrefsAt) {
    pushPrefs = true;
  }
  return { place, prefs, pushPlace, pushPrefs };
}
