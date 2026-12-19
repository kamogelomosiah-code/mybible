import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOKS } from './books.ts';
import { BOOK_DESCRIPTIONS } from './bookDescriptions.ts';

test('every Bible book has a short Explore description', () => {
  for (const book of BOOKS) {
    assert.ok(BOOK_DESCRIPTIONS[book.code]?.length > 20, `${book.name} should have a useful introduction`);
  }
});
