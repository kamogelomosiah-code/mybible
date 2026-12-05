import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STARTER_PLANS } from '../data/plans.ts';
import { chaptersOf, cleanDays, dayLabel, readingLabel, spread } from './plan.ts';

test('spread shares chapters evenly, earlier days first', () => {
  const days = spread(chaptersOf(['GEN']), 25);
  assert.equal(days.length, 25);
  assert.ok(days.every((d) => d.length === 2));
  const odd = spread(chaptersOf(['MRK']), 5); // 16 chapters over 5 days: 4,3,3,3,3
  assert.deepEqual(odd.map((d) => d.length), [4, 3, 3, 3, 3]);
  assert.equal(spread(chaptersOf(['JUD']), 10).length, 1); // never more days than chapters
});

test('labels read naturally', () => {
  assert.equal(readingLabel({ book: 'PSA', chapter: 23 }), 'Psalm 23');
  assert.equal(readingLabel({ book: 'MAT', chapter: 5, from: 1, to: 16 }), 'Matthew 5:1–16');
  assert.equal(dayLabel(chaptersOf(['GEN']).slice(0, 3)), 'Genesis 1–3');
  assert.equal(dayLabel([{ book: 'JUD', chapter: 1 }, { book: 'REV', chapter: 1 }, { book: 'REV', chapter: 2 }]), 'Jude 1; Revelation 1–2');
});

test('every starter plan is valid and has a unique id', () => {
  const ids = STARTER_PLANS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of STARTER_PLANS) assert.deepEqual(cleanDays(p.days), p.days, p.id);
  for (const p of STARTER_PLANS) {
    assert.ok(p.about && p.helps?.length && p.illustration, `${p.id} has an intro and a picture`);
    if (p.dayTitles) assert.equal(p.dayTitles.length, p.days.length, `${p.id} has a title for every day`);
  }
  const year = STARTER_PLANS.find((p) => p.id === 'bible-in-a-year')!;
  assert.equal(year.days.length, 365);
  assert.equal(year.days.flat().length, 1189);
});

test('bad plans are refused', () => {
  assert.equal(cleanDays([]), null);
  assert.equal(cleanDays([[{ book: 'XXX', chapter: 1 }]]), null);
  assert.equal(cleanDays([[{ book: 'JUD', chapter: 2 }]]), null);
  assert.equal(cleanDays([[{ book: 'JHN', chapter: 3, from: 16, to: 2 }]]), null);
  assert.deepEqual(cleanDays([[{ book: 'JHN', chapter: 3, from: 16, extra: 1 }]]), [[{ book: 'JHN', chapter: 3, from: 16 }]]);
});

test('every starter plan has its picture', async () => {
  const { existsSync } = await import('node:fs');
  for (const p of STARTER_PLANS) assert.ok(existsSync(new URL(`../../public/illustrations/${p.illustration}.svg`, import.meta.url)), p.illustration);
});
