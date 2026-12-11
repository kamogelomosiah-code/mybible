import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_TOTAL } from '../data/chapters.ts';
import { daysSinceStart, togetherChapter, weekOf } from './together.ts';

test('the shared reading starts at Genesis 1 and goes one chapter a day', () => {
  assert.deepEqual(togetherChapter(new Date(2026, 0, 1)), { book: 'GEN', chapter: 1 });
  assert.deepEqual(togetherChapter(new Date(2026, 0, 2, 23, 59)), { book: 'GEN', chapter: 2 });
  assert.deepEqual(togetherChapter(new Date(2026, 1, 20)), { book: 'EXO', chapter: 1 }); // day 50
});

test('after Revelation 22 it begins again, and dates before the start still work', () => {
  const last = new Date(2026, 0, 1 + CHAPTER_TOTAL - 1);
  assert.deepEqual(togetherChapter(last), { book: 'REV', chapter: 22 });
  assert.deepEqual(togetherChapter(new Date(2026, 0, 1 + CHAPTER_TOTAL)), { book: 'GEN', chapter: 1 });
  assert.deepEqual(togetherChapter(new Date(2025, 11, 31)), { book: 'REV', chapter: 22 });
  assert.equal(daysSinceStart(new Date(2026, 0, 11)), 10);
});

test('a week runs Monday to Sunday', () => {
  const week = weekOf(new Date(2026, 11, 11)); // Friday
  assert.equal(week.length, 7);
  assert.equal(week[0].getDay(), 1);
  assert.equal(week[0].getDate(), 7);
  assert.equal(week[6].getDay(), 0);
  assert.equal(weekOf(new Date(2026, 11, 13))[0].getDate(), 7); // Sunday belongs to the week before it
});
