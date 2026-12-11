import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayOfYear, greeting, pickForDay, tidyVerse } from './daily.ts';

test('greeting changes at 12:00 and 18:00', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 5, h, m);
  assert.equal(greeting(at(0), ''), 'Good morning');
  assert.equal(greeting(at(11, 59), ''), 'Good morning');
  assert.equal(greeting(at(12), ''), 'Good afternoon');
  assert.equal(greeting(at(17, 59), ''), 'Good afternoon');
  assert.equal(greeting(at(18), ''), 'Good evening');
  assert.equal(greeting(at(23, 59), ''), 'Good evening');
});

test('greeting uses the first name when there is one', () => {
  assert.equal(greeting(new Date(2026, 0, 1, 8), 'Nadine'), 'Good morning, Nadine');
  assert.equal(greeting(new Date(2026, 0, 1, 8), '  '), 'Good morning');
  assert.equal(greeting(new Date(2026, 0, 1, 8), 'Thandi Mokoena'), 'Good morning, Thandi');
});

test('day of year counts from 1 and handles leap years', () => {
  assert.equal(dayOfYear(new Date(2026, 0, 1)), 1);
  assert.equal(dayOfYear(new Date(2026, 11, 31)), 365);
  assert.equal(dayOfYear(new Date(2028, 11, 31)), 366);
  assert.equal(dayOfYear(new Date(2026, 2, 1)), 60);
});

test('pickForDay is stable within a day and wraps around', () => {
  const items = Array.from({ length: 365 }, (_, i) => i);
  assert.equal(pickForDay(items, new Date(2026, 0, 1, 6)), pickForDay(items, new Date(2026, 0, 1, 22)));
  assert.equal(pickForDay(items, new Date(2026, 0, 1)), 0);
  assert.equal(pickForDay(items, new Date(2026, 11, 31)), 364);
  assert.equal(pickForDay(items, new Date(2028, 11, 31)), 0);
});

test('a verse that carries on ends with an ellipsis', () => {
  assert.equal(tidyVerse('Trust in the LORD with all your heart,'), 'Trust in the LORD with all your heart…');
  assert.equal(tidyVerse('You are loved;'), 'You are loved…');
  assert.equal(tidyVerse('Jesus wept.'), 'Jesus wept.');
});
