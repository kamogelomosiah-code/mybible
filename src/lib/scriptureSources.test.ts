import assert from 'node:assert/strict';
import test from 'node:test';
import { extractScriptureReferences } from './scriptureSources.ts';

test('extracts distinct full and numbered Bible references with verse ranges', () => {
  assert.deepEqual(
    extractScriptureReferences('Read John 3:16–17 and 1 John 4:7-8; John 3:16 is also relevant.'),
    [
      { book: 'JHN', chapter: 3, from: 16, to: 17, label: 'John 3:16–17' },
      { book: '1JN', chapter: 4, from: 7, to: 8, label: '1 John 4:7–8' },
      { book: 'JHN', chapter: 3, from: 16, to: 16, label: 'John 3:16' },
    ],
  );
});

test('does not present a chapter-only mention as a cited verse', () => {
  assert.deepEqual(extractScriptureReferences('The story continues in Genesis 12.'), []);
});

test('accepts the singular Psalm spelling used in Bible citations', () => {
  assert.deepEqual(extractScriptureReferences('See Psalm 23:1'), [
    { book: 'PSA', chapter: 23, from: 1, to: 1, label: 'Psalms 23:1' },
  ]);
});
