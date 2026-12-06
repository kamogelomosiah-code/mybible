import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_NAMES } from './books.mjs';
import { createGuides, parseGuide } from './guides.mjs';
import { createPresence } from './presence.mjs';
import { BOOKS, refName } from '../src/data/books.ts';

test('the server knows the same book names as the app', () => {
  assert.deepEqual(BOOK_NAMES, Object.fromEntries(BOOKS.map((b) => [b.code, refName(b.code)])));
});

test('guides: the AI reply is read safely (code fences, bad verses, plain text)', () => {
  const g = parseGuide('```json\n{"summary":"Jesus talks with Nicodemus.","keyVerses":[{"verse":16,"why":"God gives his Son."},{"verse":99,"why":"x"},{"verse":3,"why":"Born again."}],"together":"New life is God’s gift."}\n```', { from: 1, to: 36 });
  assert.deepEqual(g, { summary: 'Jesus talks with Nicodemus.', keyVerses: [{ verse: 3, why: 'Born again.' }, { verse: 16, why: 'God gives his Son.' }], together: 'New life is God’s gift.' });
  assert.equal(parseGuide('Just some words about the chapter.', { from: 1, to: 5 }).summary, 'Just some words about the chapter.');
  assert.equal(parseGuide('', { from: 1, to: 5 }), null);
});

test('guides: written once, saved, then served from the store', async () => {
  const kv = new Map();
  const master = { kvGet: async (k) => kv.get(k) ?? null, kvPut: async (k, v) => void kv.set(k, v) };
  let calls = 0;
  let prompt = '';
  const ai = {
    stream: async (o) => {
      calls++;
      prompt = o.prompt;
      return (async function* () {
        yield '{"summary":"God makes everything.","keyVerses":[{"verse":1,"why":"God is the maker."}],"together":"All is good."}';
      })();
    },
  };
  const bibleText = (b, c) => (b === 'GEN' && c === 1 ? ['In the beginning God created the heavens and the earth.', 'Now the earth was formless.'] : null);
  const guides = createGuides({ ai, master, bibleText, now: () => 5 });
  const [a, b] = await Promise.all([guides.get('GEN', 1), guides.get('GEN', 1)]);
  assert.equal(calls, 1, 'two readers at once share one AI call');
  assert.equal(a.guide.summary, 'God makes everything.');
  assert.deepEqual(a.guide, b.guide);
  assert.match(prompt, /Genesis 1 \(Berean Standard Bible\)/);
  assert.match(prompt, /^1 In the beginning/m);
  assert.ok(kv.get('bible-guide-v1-GEN-1'));
  const fresh = createGuides({ ai, master, bibleText });
  assert.equal((await fresh.get('GEN', 1)).guide.summary, 'God makes everything.');
  assert.equal(calls, 1, 'a saved guide is not written again');
  assert.equal((await fresh.get('GEN', 99)).status, 404);
  assert.equal((await fresh.get('XYZ', 1)).status, 404);
  assert.equal((await fresh.get('GEN', 1, { from: 2, to: 2 }, () => false)).status, 429, 'new guides respect the limit');
});

test('presence: counts readers of a book who checked in recently', () => {
  let t = 0;
  const p = createPresence({ now: () => t, ttl: 60_000 });
  assert.equal(p.beat('a', 'EXO'), 1);
  assert.equal(p.beat('b', 'EXO'), 2);
  assert.equal(p.beat('c', 'JHN'), 1);
  assert.equal(p.beat('b', 'JHN'), 2, 'moving on to another book');
  assert.equal(p.count('EXO'), 1);
  t = 61_000;
  assert.equal(p.beat('c', 'JHN'), 1, 'readers who stopped checking in drop off');
  assert.equal(p.beat('c', null), 0);
});
