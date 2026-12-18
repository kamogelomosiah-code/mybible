import { test } from 'node:test';
import assert from 'node:assert/strict';
import { age, convert, countdown, password, percentage, tip, wordCount } from './tools.ts';

test('word counter handles empty text and counts text statistics', () => {
  assert.equal(wordCount('').words, 0);
  assert.deepEqual(wordCount('One sentence.\n\nTwo more words!'), {
    words: 5,
    characters: 30,
    charactersNoSpaces: 25,
    sentences: 2,
    paragraphs: 2,
    readingTimeMinutes: 1,
  });
});

test('unit conversion supports metric and temperature units and rejects invalid units', () => {
  assert.equal(convert('length', 2, 'm', 'cm'), 200);
  assert.equal(convert('temperature', 32, 'f', 'c'), 0);
  assert.throws(() => convert('weight', 1, 'stone', 'kg'), /valid units/);
});

test('percentage and tip calculations validate zero denominators and split totals', () => {
  assert.equal(percentage('of', 15, 200), 30);
  assert.equal(percentage('change', 80, 100), 25);
  assert.throws(() => percentage('is', 2, 0), /cannot be zero/);
  assert.deepEqual(tip(100, 10, 2), { tip: 10, total: 110, perPerson: 55 });
});

test('password generation respects length and enabled character sets', () => {
  const result = password(32, { uppercase: true, numbers: true, symbols: true });
  assert.equal(result.length, 32);
  assert.match(result, /[a-z]/);
  assert.match(result, /[A-Z]/);
  assert.match(result, /\d/);
  assert.match(result, /[!@#$%^&*()\-_=+\[\]{};:,.?]/);
  assert.match(password(8, { uppercase: false, numbers: false, symbols: false }), /^[a-z]{8}$/);
  assert.throws(() => password(3), /between 4 and 128/);
});

test('age and countdown use local calendar dates and reject invalid dates', () => {
  const today = new Date(2024, 2, 1, 12);
  assert.deepEqual(age('2000-01-31', today), {
    years: 24,
    months: 1,
    days: 1,
    totalDays: 8796,
    daysToNextBirthday: 336,
  });
  assert.equal(age('2000-02-29', new Date(2021, 1, 28, 12)).years, 21);
  assert.equal(age('2000-02-29', new Date(2021, 1, 28, 12)).daysToNextBirthday, 0);
  assert.throws(() => age('2024-02-30', today), /valid date/);
  assert.throws(() => age('2024-03-02', today), /future/);
  assert.deepEqual(countdown('2024-03-02', today), { passed: false, days: 0, hours: 12, minutes: 0, seconds: 0 });
});
