import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBibleSavedAnswer, type SavedAnswer } from './myBooks.ts';

const saved = (reference: string): SavedAnswer => ({
  id: 'saved-1',
  title: 'A saved note',
  prompt: 'A question',
  answer: 'An answer',
  reference,
  savedAt: 1,
  kind: 'answer',
});

test('My Books includes saved Bible references but not saved items from other books', () => {
  assert.equal(isBibleSavedAnswer(saved('The Bible')), true);
  assert.equal(isBibleSavedAnswer(saved('John 3')), true);
  assert.equal(isBibleSavedAnswer(saved('1 Samuel 2:1-4')), true);
  assert.equal(isBibleSavedAnswer(saved('A Reader')), false);
  assert.equal(isBibleSavedAnswer(saved('A Reader 1')), false);
});
