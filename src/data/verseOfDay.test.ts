import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSE_OF_DAY } from './verseOfDay.ts';
import { BOOK_BY_CODE } from './books.ts';

test('there is one verse for every day of the year, none repeated', () => {
  assert.equal(VERSE_OF_DAY.length, 366);
  const keys = new Set(VERSE_OF_DAY.map((v) => `${v.book} ${v.chapter}:${v.verse}`));
  assert.equal(keys.size, 366);
});

test('every verse exists in the bundled Bible and its text matches', () => {
  const books = new Map<string, string[][]>();
  for (const v of VERSE_OF_DAY) {
    assert.ok(BOOK_BY_CODE[v.book], `unknown book ${v.book}`);
    if (!books.has(v.book)) books.set(v.book, JSON.parse(readFileSync(new URL(`../../public/bibles/BSB/${v.book}.json`, import.meta.url), 'utf8')));
    const stored = books.get(v.book)![v.chapter - 1]?.[v.verse - 1];
    assert.ok(stored, `${v.book} ${v.chapter}:${v.verse} is missing`);
    assert.ok(stored.trim().endsWith(v.text.slice(-20)), `${v.book} ${v.chapter}:${v.verse} text differs from the Bible file`);
    assert.ok(v.text.length > 15);
  }
});
