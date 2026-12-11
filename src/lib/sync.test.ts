import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile, reconcileHighlights, reconcilePlans } from './sync.ts';
import type { Place, Prefs } from './types.ts';

const prefs = (over: Partial<Prefs> = {}): Prefs => ({ textSize: 'medium', theme: 'light', accent: 'brown', name: '', translation: 'BSB', updatedAt: 0, ...over });
const place = (updatedAt: number, over: Partial<Place> = {}): Place => ({ book: 'JHN', chapter: 3, verse: 16, updatedAt, ...over });

test('a new account takes the place and settings from this device', () => {
  const r = reconcile({ place: place(100), prefs: prefs({ name: 'Nadine', updatedAt: 50 }) }, null);
  assert.equal(r.pushPlace, true);
  assert.equal(r.pushPrefs, true);
  assert.equal(r.place?.updatedAt, 100);
});

test('a newer place on the account replaces an older one on the device', () => {
  const remote = { lastBook: 'PSA', lastChapter: 23, lastVerse: 4, updatedAt: 200 };
  const r = reconcile({ place: place(100), prefs: prefs() }, remote);
  assert.deepEqual(r.place, { book: 'PSA', chapter: 23, verse: 4, updatedAt: 200 });
  assert.equal(r.pushPlace, false);
});

test('a newer place on the device is pushed to the account', () => {
  const remote = { lastBook: 'PSA', lastChapter: 23, lastVerse: 4, updatedAt: 100 };
  const r = reconcile({ place: place(200), prefs: prefs() }, remote);
  assert.equal(r.place?.book, 'JHN');
  assert.equal(r.pushPlace, true);
});

test('a device that never read anything adopts the account place', () => {
  const remote = { lastBook: 'GEN', lastChapter: 1, lastVerse: 1, updatedAt: 5 };
  const r = reconcile({ place: null, prefs: prefs() }, remote);
  assert.equal(r.place?.book, 'GEN');
  assert.equal(r.pushPlace, false);
});

test('untouched defaults never overwrite saved settings', () => {
  const remote = { name: 'Nadine', textSize: 'large' as const, theme: 'dark' as const, prefsUpdatedAt: 300 };
  const r = reconcile({ place: null, prefs: prefs() }, remote);
  assert.deepEqual(r.prefs, { textSize: 'large', theme: 'dark', accent: 'brown', name: 'Nadine', translation: 'BSB', updatedAt: 300 });
  assert.equal(r.pushPrefs, false);
});

test('newer settings on the device win, older ones lose', () => {
  const remote = { name: 'Old', textSize: 'small' as const, theme: 'light' as const, prefsUpdatedAt: 100 };
  assert.equal(reconcile({ place: null, prefs: prefs({ name: 'New', updatedAt: 200 }) }, remote).prefs.name, 'New');
  assert.equal(reconcile({ place: null, prefs: prefs({ name: 'New', updatedAt: 50 }) }, remote).prefs.name, 'Old');
});

test('bad values from the account are ignored', () => {
  const remote = { textSize: 'huge' as never, theme: 'blue' as never, prefsUpdatedAt: 10 };
  const r = reconcile({ place: null, prefs: prefs({ textSize: 'large' }) }, remote);
  assert.equal(r.prefs.textSize, 'large');
  assert.equal(r.prefs.theme, 'light');
});

test('highlights: newer set wins, bad entries are dropped', () => {
  const local = { items: { 'JHN.3.16': 'yellow' as const }, updatedAt: 100 };
  const newer = reconcileHighlights(local, { highlights: { 'PSA.23.1': 'green', bad: 'yellow', 'GEN.1.1': 'purple' } as never, highlightsUpdatedAt: 200 });
  assert.deepEqual(newer, { highlights: { items: { 'PSA.23.1': 'green' }, updatedAt: 200 }, push: false });
  const older = reconcileHighlights(local, { highlights: {}, highlightsUpdatedAt: 50 });
  assert.equal(older.highlights, local);
  assert.equal(older.push, true);
  assert.equal(reconcileHighlights({ items: {}, updatedAt: 0 }, null).push, false);
});

test('plans: newer progress wins, bad entries are dropped and days tidied', () => {
  const local = { items: { 'john-21': { startedAt: 10, at: 20, done: [1] } }, updatedAt: 100 };
  const newer = reconcilePlans(local, {
    plans: { 'mark-16': { startedAt: 5, at: 9, done: [2, 1, 2, 0, 999] }, 'bad id': { startedAt: 1, at: 1, done: [] }, x: { done: [] } } as never,
    plansUpdatedAt: 200,
  });
  assert.deepEqual(newer, { plans: { items: { 'mark-16': { startedAt: 5, at: 9, done: [1, 2] } }, updatedAt: 200 }, push: false });
  const older = reconcilePlans(local, { plans: {}, plansUpdatedAt: 50 });
  assert.equal(older.plans, local);
  assert.equal(older.push, true);
});

test('an accent colour from the account is taken when it is newer, and a bad one is ignored', () => {
  const good = reconcile({ place: null, prefs: prefs() }, { accent: 'teal', prefsUpdatedAt: 50 });
  assert.equal(good.prefs.accent, 'teal');
  const bad = reconcile({ place: null, prefs: prefs({ accent: 'blue' }) }, { accent: 'hotpink', prefsUpdatedAt: 50 });
  assert.equal(bad.prefs.accent, 'blue');
});
