import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOOK_BY_CODE } from './books.ts';
import { SA_LANGUAGES } from './saLanguages.ts';
import { SEASONS } from './seasons.ts';

test('every season has a summary, a prayer and real passages', () => {
  assert.ok(SEASONS.length >= 10);
  assert.equal(new Set(SEASONS.map((s) => s.id)).size, SEASONS.length);
  for (const s of SEASONS) {
    assert.ok(s.summary.length > 120, s.id);
    assert.ok(s.prayer.length > 20, s.id);
    assert.ok(s.verses.length >= 3, s.id);
    for (const v of s.verses) {
      const book = BOOK_BY_CODE[v.book];
      assert.ok(book, `${s.id}: ${v.book}`);
      assert.ok(v.chapter >= 1 && v.chapter <= 150, `${s.id}: ${v.book} ${v.chapter}`);
    }
  }
});

test('seven South African languages', () => {
  assert.equal(SA_LANGUAGES.length, 7);
  assert.equal(SA_LANGUAGES[0], 'English');
});
