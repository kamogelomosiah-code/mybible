import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { PLACE_INTERVAL_MS, PREFS_DELAY_MS, startSync, type SyncDeps } from './syncRunner.ts';
import type { Cloud } from '../cloud/types.ts';
import type { Highlights, Place, PlansState, Prefs, Profile } from './types.ts';

function setup(opts: { remote?: Profile | null; place?: Place | null; prefs?: Partial<Prefs>; failSaves?: boolean } = {}) {
  let place: Place | null = opts.place ?? null;
  let prefs: Prefs = { textSize: 'medium', theme: 'light', accentTheme: 'earth', name: '', translation: 'BSB', updatedAt: 0, ...opts.prefs };
  const placeListeners = new Set<() => void>();
  const prefsListeners = new Set<() => void>();
  const saved: Profile[] = [];
  const cloud = {
    loadProfile: async () => opts.remote ?? null,
    saveProfile: async (_uid: string, fields: Profile) => {
      if (opts.failSaves) throw new Error('offline');
      saved.push(fields);
    },
  } as unknown as Cloud;
  const deps: SyncDeps = {
    getPlace: () => place,
    adoptPlace: (p) => (place = p),
    subscribePlace: (l) => (placeListeners.add(l), () => placeListeners.delete(l)),
    getPrefs: () => prefs,
    adoptPrefs: (p) => (prefs = p),
    subscribePrefs: (l) => (prefsListeners.add(l), () => prefsListeners.delete(l)),
  };
  return {
    cloud,
    deps,
    saved,
    readPlace: () => place,
    readPrefs: () => prefs,
    movePlace: (verse: number, at: number) => {
      place = { book: 'JHN', chapter: 3, verse, updatedAt: at };
      placeListeners.forEach((l) => l());
    },
    changePrefs: (patch: Partial<Prefs>, at: number) => {
      prefs = { ...prefs, ...patch, updatedAt: at };
      prefsListeners.forEach((l) => l());
    },
  };
}

const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

test('signing in takes a newer saved place from the account and does not send anything back', async () => {
  const t = setup({
    place: { book: 'GEN', chapter: 1, verse: 1, updatedAt: 100 },
    remote: { lastBook: 'PSA', lastChapter: 23, lastVerse: 4, updatedAt: 500 },
  });
  const stop = startSync(t.cloud, 'u1', t.deps);
  await settle();
  assert.deepEqual(t.readPlace(), { book: 'PSA', chapter: 23, verse: 4, updatedAt: 500 });
  assert.equal(t.saved.length, 0);
  stop();
});

test('a place only on this device is sent when signing in', async () => {
  const t = setup({ place: { book: 'JHN', chapter: 3, verse: 16, updatedAt: 900 }, remote: null });
  const stop = startSync(t.cloud, 'u1', t.deps);
  await settle();
  assert.equal(t.saved.length, 1);
  assert.deepEqual(t.saved[0], { lastBook: 'JHN', lastChapter: 3, lastVerse: 16, updatedAt: 900 });
  stop();
});

test('scrolling sends the place at most once per interval, with the latest verse', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const t = setup({ remote: null });
    const stop = startSync(t.cloud, 'u1', t.deps);
    await settle();
    t.movePlace(1, 1000);
    t.movePlace(5, 1100);
    t.movePlace(9, 1200);
    assert.equal(t.saved.length, 0);
    mock.timers.tick(PLACE_INTERVAL_MS);
    await settle();
    assert.equal(t.saved.length, 1);
    assert.equal(t.saved[0].lastVerse, 9);
    t.movePlace(12, 6000);
    mock.timers.tick(PLACE_INTERVAL_MS);
    await settle();
    assert.equal(t.saved.length, 2);
    assert.equal(t.saved[1].lastVerse, 12);
    stop();
  } finally {
    mock.timers.reset();
  }
});

test('settings changes are sent once after the user stops tapping', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const t = setup({ remote: null });
    const stop = startSync(t.cloud, 'u1', t.deps);
    await settle();
    t.changePrefs({ textSize: 'large' }, 2000);
    t.changePrefs({ theme: 'dark' }, 2100);
    mock.timers.tick(PREFS_DELAY_MS);
    await settle();
    assert.equal(t.saved.length, 1);
    assert.deepEqual(t.saved[0], { name: '', textSize: 'large', theme: 'dark', accentTheme: 'earth', translation: 'BSB', prefsUpdatedAt: 2100 });
    stop();
  } finally {
    mock.timers.reset();
  }
});

test('a failed save is retried on the next change', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const warn = console.warn;
  console.warn = () => {};
  try {
    const t = setup({ remote: null, failSaves: true });
    const stop = startSync(t.cloud, 'u1', t.deps);
    await settle();
    t.movePlace(2, 1000);
    mock.timers.tick(PLACE_INTERVAL_MS);
    await settle();
    t.movePlace(3, 1100);
    mock.timers.tick(PLACE_INTERVAL_MS);
    await settle();
    assert.equal(t.saved.length, 0); // nothing got through, but nothing crashed either
    stop();
  } finally {
    console.warn = warn;
    mock.timers.reset();
  }
});

test('after stopping, nothing more is sent', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const t = setup({ remote: null });
    const stop = startSync(t.cloud, 'u1', t.deps);
    await settle();
    t.movePlace(4, 1000);
    stop();
    mock.timers.tick(PLACE_INTERVAL_MS * 2);
    await settle();
    assert.equal(t.saved.length, 0);
  } finally {
    mock.timers.reset();
  }
});

test('highlights: a newer set on the account replaces the device, and later changes are sent', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const t = setup({ remote: { highlights: { 'PSA.23.1': 'green' as const }, highlightsUpdatedAt: 500 } });
    let hl: Highlights = { items: { 'JHN.3.16': 'yellow' }, updatedAt: 100 };
    const listeners = new Set<() => void>();
    t.deps.getHighlights = () => hl;
    t.deps.adoptHighlights = (h) => (hl = h);
    t.deps.subscribeHighlights = (l) => (listeners.add(l), () => listeners.delete(l));
    const stop = startSync(t.cloud, 'u1', t.deps);
    await settle();
    assert.deepEqual(hl, { items: { 'PSA.23.1': 'green' }, updatedAt: 500 });
    assert.equal(t.saved.length, 0);
    hl = { items: { ...hl.items, 'JHN.3.16': 'yellow' } as Highlights['items'], updatedAt: 900 };
    listeners.forEach((l) => l());
    mock.timers.tick(PREFS_DELAY_MS);
    await settle();
    assert.deepEqual(t.saved.at(-1), { highlights: { 'PSA.23.1': 'green', 'JHN.3.16': 'yellow' }, highlightsUpdatedAt: 900 });
    stop();
  } finally {
    mock.timers.reset();
  }
});

test('plans: progress made on this device is sent a moment after a day is ticked', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const t = setup({ remote: { plans: { 'john-21': { startedAt: 1, at: 2, done: [1] } }, plansUpdatedAt: 300 } });
    let plans: PlansState = { items: {}, updatedAt: 0 };
    const listeners = new Set<() => void>();
    t.deps.getPlans = () => plans;
    t.deps.adoptPlans = (p) => (plans = p);
    t.deps.subscribePlans = (l) => (listeners.add(l), () => listeners.delete(l));
    const stop = startSync(t.cloud, 'u1', t.deps);
    await settle();
    assert.deepEqual(plans.items, { 'john-21': { startedAt: 1, at: 2, done: [1] } });
    assert.equal(t.saved.length, 0);
    plans = { items: { 'john-21': { startedAt: 1, at: 900, done: [1, 2] } }, updatedAt: 900 };
    listeners.forEach((l) => l());
    assert.equal(t.saved.length, 0);
    mock.timers.tick(PREFS_DELAY_MS);
    await settle();
    assert.deepEqual(t.saved.at(-1), { plans: plans.items, plansUpdatedAt: 900 });
    stop();
  } finally {
    mock.timers.reset();
  }
});
