import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chaptersFinished,
  dateKey,
  nextLessonNumber,
  planKey,
  removeFrom,
  setLessonDone,
  setNoteIn,
  shiftDay,
  startIn,
  streak,
  type PlanStore,
} from './planProgress.ts';

const K = planKey('JHN', 3);

test('starting keeps what is already there', () => {
  const a = startIn({}, K, 100);
  assert.equal(a[K].startedAt, 100);
  assert.equal(startIn(a, K, 999), a);
});

test('lessons finish in any order and the plan completes when all are done', () => {
  let s: PlanStore = startIn({}, K, 1);
  s = setLessonDone(s, K, 2, 3, true, 10);
  assert.deepEqual(s[K].done, [2]);
  assert.equal(nextLessonNumber(s[K], 3), 1);
  s = setLessonDone(s, K, 1, 3, true, 11);
  assert.equal(nextLessonNumber(s[K], 3), 3);
  assert.equal(s[K].finishedAt, undefined);
  s = setLessonDone(s, K, 3, 3, true, 12);
  assert.deepEqual(s[K].done, [1, 2, 3]);
  assert.equal(s[K].finishedAt, 12);
  assert.equal(nextLessonNumber(s[K], 3), 0);
  assert.equal(chaptersFinished(s), 1);
  s = setLessonDone(s, K, 3, 3, false, 13);
  assert.equal(s[K].finishedAt, undefined);
  assert.equal(chaptersFinished(s), 0);
});

test('a lesson number outside the plan is ignored', () => {
  const s = setLessonDone({}, K, 9, 3, true, 1);
  assert.deepEqual(s[K].done, []);
});

test('notes are kept per lesson and an empty note removes it', () => {
  let s = setNoteIn({}, K, 1, 'Light first.', 5);
  assert.equal(s[K].notes['1'], 'Light first.');
  s = setNoteIn(s, K, 1, '   ', 6);
  assert.deepEqual(s[K].notes, {});
});

test('starting over removes the plan', () => {
  const s = removeFrom(startIn({}, K, 1), K);
  assert.equal(s[K], undefined);
});

test('streak counts days in a row up to today, or yesterday if today is still open', () => {
  const today = '2026-12-11';
  assert.equal(streak([], today), 0);
  assert.equal(streak(['2026-12-11'], today), 1);
  assert.equal(streak(['2026-12-09', '2026-12-10', '2026-12-11'], today), 3);
  assert.equal(streak(['2026-12-09', '2026-12-10'], today), 2);
  assert.equal(streak(['2026-12-08', '2026-12-10'], today), 1);
  assert.equal(streak(['2026-12-01'], today), 0);
});

test('dates roll over months and years', () => {
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28');
  assert.equal(dateKey(new Date(2026, 0, 5)), '2026-01-05');
});
