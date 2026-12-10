import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_COUNT as APP_COUNTS } from '../src/data/books.ts';
import { cleanDays, PLAN_LIMITS as APP_LIMITS } from '../src/lib/plan.ts';
import { STARTER_PLANS } from '../src/data/plans.ts';
import { CHAPTER_COUNT, cleanPlanDays, PLAN_LIMITS } from './plans.mjs';

test('the server checks plans exactly as the app does', () => {
  assert.deepEqual(CHAPTER_COUNT, APP_COUNTS);
  assert.deepEqual(PLAN_LIMITS, APP_LIMITS);
  for (const p of STARTER_PLANS) assert.deepEqual(cleanPlanDays(p.days), cleanDays(p.days), p.id);
  const samples = [
    [[{ book: 'JHN', chapter: 3 }]],
    [[{ book: 'JHN', chapter: 22 }]],
    [[{ book: 'PSA', chapter: 119, from: 9, to: 16, note: 'x' }]],
    [[{ book: 'PSA', chapter: 119, from: 9, to: 8 }]],
    [[{ book: 'constructor', chapter: 1 }]],
    [[]],
    'days',
    Array.from({ length: 50 }, () => Array.from({ length: 30 }, () => ({ book: 'GEN', chapter: 1 }))),
  ];
  for (const s of samples) assert.deepEqual(cleanPlanDays(s), cleanDays(s), JSON.stringify(s).slice(0, 60));
});

test('the server accepts the same verse looks the app offers', async () => {
  const { VERSE_STYLES: APP } = await import('../src/lib/verseImage.ts');
  const { VERSE_STYLES } = await import('./api.mjs');
  assert.deepEqual(VERSE_STYLES, APP.map((s) => s.id));
});

test('every plan picture exists, and every starter plan uses one of them', async () => {
  const { existsSync } = await import('node:fs');
  const { PLAN_PICTURES } = await import('./plans.mjs');
  const { PLAN_PICTURES: APP_PICTURES } = await import('../src/lib/plan.ts');
  assert.deepEqual(PLAN_PICTURES, APP_PICTURES);
  for (const name of PLAN_PICTURES) assert.ok(existsSync(new URL(`../public/illustrations/${name}.svg`, import.meta.url)), name);
  for (const p of STARTER_PLANS) {
    assert.ok(PLAN_PICTURES.includes(p.illustration), p.id);
    assert.ok(p.about && p.helps?.length && p.topic, `${p.id} has an introduction and a shelf`);
    if (p.dayTitles) assert.equal(p.dayTitles.length, p.days.length, `${p.id} has one title per day`);
  }
  assert.equal(new Set(STARTER_PLANS.map((p) => p.id)).size, STARTER_PLANS.length, 'ids are unique');
});

test('every Explore article links to real plans, pictures and passages', async () => {
  const { ARTICLES } = await import('../src/data/explore.ts');
  const { PLAN_PICTURES } = await import('./plans.mjs');
  const ids = new Set(STARTER_PLANS.map((p) => p.id));
  assert.equal(new Set(ARTICLES.map((a) => a.slug)).size, ARTICLES.length);
  for (const a of ARTICLES) {
    assert.ok(PLAN_PICTURES.includes(a.illustration), a.slug);
    if (a.plan) assert.ok(ids.has(a.plan), `${a.slug} -> ${a.plan}`);
    for (const s of a.sections) if (s.passage) assert.ok(cleanPlanDays([[s.passage]]), `${a.slug}: ${JSON.stringify(s.passage)}`);
  }
});
