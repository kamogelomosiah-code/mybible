import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_NAMES } from './books.mjs';
import { createGuides, guidePrompt, parseGuide } from './guides.mjs';
import { explainPrompt } from './api.mjs';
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
  assert.ok(kv.get('bible-guide-v2-GEN-1'));
  const fresh = createGuides({ ai, master, bibleText });
  assert.equal((await fresh.get('GEN', 1)).guide.summary, 'God makes everything.');
  assert.equal(calls, 1, 'a saved guide is not written again');
  assert.equal((await fresh.get('GEN', 99)).status, 404);
  assert.equal((await fresh.get('XYZ', 1)).status, 404);
  assert.equal((await fresh.get('GEN', 1, { from: 2, to: 2 }, () => false)).status, 429, 'new guides respect the limit');
});

test('guides: the richer overview (title, setting, outline, people, themes, watch for, question) is read and checked', () => {
  const reply = JSON.stringify({
    title: 'A midnight talk about new birth',
    summary: 'Nicodemus visits Jesus at night.',
    background: 'Jesus has just cleared the temple in Jerusalem.',
    flow: [
      { from: 1, to: 15, title: 'Born from above' },
      { from: 10, to: 12, title: 'overlaps, dropped' },
      { from: 16, to: 21, title: 'God so loved the world' },
      { from: 40, to: 41, title: 'outside the chapter' },
      { from: 22, to: 36, title: 'John points to Jesus' },
    ],
    people: [{ name: 'Nicodemus', note: 'A Pharisee and teacher' }, { name: 'nicodemus', note: 'again' }, { name: '', note: 'no name' }, { name: 'John the Baptist', note: '' }],
    themes: ['New birth', 'Light and darkness', 'New birth', '', 'Belief', 'Love', 'Too many'],
    keyVerses: [{ verse: 16, why: 'God gives his Son.' }],
    watchFor: ['Notice "light" in vv. 19 to 21.', 'Night and day.', 'Wind and Spirit.', 'A fourth one.'],
    together: 'New life is God’s gift.',
    reflect: 'Where do I still come to Jesus "at night"?',
  });
  const g = parseGuide(reply, { from: 1, to: 36 });
  assert.equal(g.title, 'A midnight talk about new birth');
  assert.equal(g.background, 'Jesus has just cleared the temple in Jerusalem.');
  assert.deepEqual(g.flow.map((f) => [f.from, f.to]), [[1, 15], [16, 21], [22, 36]], 'parts stay in order, inside the passage, without overlaps');
  assert.deepEqual(g.people.map((p) => p.name), ['Nicodemus', 'John the Baptist']);
  assert.deepEqual(g.themes, ['New birth', 'Light and darkness', 'Belief', 'Love']);
  assert.equal(g.watchFor.length, 3);
  assert.match(g.reflect, /at night/);
  const old = parseGuide('{"summary":"Short.","keyVerses":[],"together":""}', { from: 1, to: 5 });
  assert.deepEqual(old, { summary: 'Short.', keyVerses: [], together: '' }, 'missing parts are simply left out');
  assert.equal(parseGuide(JSON.stringify({ summary: 'x', flow: [{ from: 1, to: 5, title: 'All' }] }), { from: 1, to: 5 }).flow, undefined, 'a one-part outline is not worth showing');
});

test('guides: the prompt says where the passage sits and what came just before', () => {
  const verses = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'];
  const p = guidePrompt({ book: 'JHN', chapter: 3, verses, from: 1, to: 6, before: ['b1', 'b2', 'b3', 'b4'], chapters: 21 });
  assert.match(p, /^Chapter 3 of 21 in John\./);
  assert.match(p, /End of the chapter before \(John 2\):\nb2 b3 b4/);
  assert.match(p, /John 3 \(Berean Standard Bible\), verse by verse:\n1 a1\n/);
  const part = guidePrompt({ book: 'JHN', chapter: 3, verses, from: 5, to: 6, chapters: 21 });
  assert.match(part, /Just before \(John 3:2–4\):\na2 a3 a4/);
  assert.match(part, /John 3:5–6 \(Berean/);
});

test('explain: answers are grounded in the chapter overview, and follow-ups build on the last answer', async () => {
  const guides = { peek: async (b, c) => (b === 'JHN' && c === 3 ? { summary: 'Nicodemus visits Jesus.', flow: [{ from: 1, to: 15, title: 'Born from above' }], together: 'New life is a gift.' } : null) };
  const base = { kind: 'question', reference: 'John 3:16', translation: 'BSB', text: 'For God so loved the world', context: '', question: 'Why "so loved"?' };
  const p = await explainPrompt({ guides, ...base, body: { book: 'JHN', chapter: 3, previous: { question: 'What does this mean?', answer: 'God gives his Son.' } } });
  assert.match(p, /Chapter overview: Nicodemus visits Jesus\. Parts: 1–15 Born from above\. Big idea: New life is a gift\./);
  assert.match(p, /You answered: "God gives his Son\."/);
  assert.match(p, /Why "so loved"\?/);
  assert.match(p, /Answer from the Bible alone/);
  assert.match(p, /specific book, chapter and verse references/);
  const plain = await explainPrompt({ guides, ...base, kind: 'meaning', body: { previous: { question: 'q', answer: 'a' } } });
  assert.doesNotMatch(plain, /overview|You answered/, 'no overview without a chapter, and no follow-up for the fixed tabs');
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
