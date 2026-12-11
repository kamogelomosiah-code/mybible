import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOOKS, CHAPTER_COUNT } from '../data/books.ts';
import { GENRE_BY_BOOK } from '../data/genres.ts';
import { MAX_PARTS, buildHowToRead, openingWords, partLabel, pickKeyVerse, questionFor, splitParts, versesOf } from './readingPlan.ts';

const bsb = (book: string): string[][] => JSON.parse(readFileSync(new URL(`../../public/bibles/BSB/${book}.json`, import.meta.url), 'utf8'));

test('every book has a kind of writing', () => {
  for (const b of BOOKS) assert.ok(GENRE_BY_BOOK[b.code], b.code);
});

test('every chapter has a how-to-read plan whose parts hold every verse once, and a key verse for its picture', () => {
  let chapters = 0;
  for (const b of BOOKS) {
    const text = bsb(b.code);
    for (let c = 1; c <= CHAPTER_COUNT[b.code]; c++) {
      const verses = versesOf(text[c - 1]);
      const plan = buildHowToRead(b.code, verses);
      assert.ok(plan, `${b.code} ${c}`);
      chapters++;
      assert.ok(plan.parts.length >= 1 && plan.parts.length <= MAX_PARTS);
      assert.deepEqual(plan.parts.flatMap((p) => p.verses.map((v) => v.verse)), verses.map((v) => v.verse));
      if (plan.parts.length > 1) for (const p of plan.parts) assert.ok(p.verses.length >= 2, `${b.code} ${c} part ${p.number}`);
      assert.ok(plan.totalMinutes >= plan.readMinutes);
      assert.ok(pickKeyVerse(verses), `${b.code} ${c} key verse`);
    }
  }
  assert.equal(chapters, 1189);
});

test('a reading of verses from–to only plans those verses', () => {
  const verses = versesOf(bsb('JHN')[2], 16, 21);
  assert.equal(verses[0].verse, 16);
  assert.equal(verses.at(-1)!.verse, 21);
  const plan = buildHowToRead('JHN', verses)!;
  assert.equal(plan.verseCount, 6);
  assert.equal(plan.parts.length, 1);
  assert.equal(partLabel(plan.parts[0]), 'vv. 16–21');
  assert.equal(partLabel({ from: 5, to: 5 }), 'v. 5');
});

test('parts break at the end of a sentence when one is close', () => {
  const verses = Array.from({ length: 16 }, (_, i) => ({ verse: i + 1, text: i === 6 ? 'It ends here.' : 'and it goes on,' }));
  const parts = splitParts(verses);
  assert.equal(parts.length, 2);
  assert.equal(parts[0].to, 7);
  assert.equal(parts[1].from, 8);
});

test('the key verse is a complete thought', () => {
  const key = pickKeyVerse(versesOf(bsb('JHN')[2]))!;
  assert.equal(key.verse, 1 + versesOf(bsb('JHN')[2]).findIndex((v) => v.verse === key.verse));
  assert.match(key.text, /[.!?”’]$/);
  assert.equal(pickKeyVerse([]), null);
  assert.equal(pickKeyVerse([{ verse: 3, text: 'Jesus wept.' }])!.verse, 3);
});

test('openings are short and questions are steady', () => {
  assert.equal(openingWords('In the beginning God created the heavens and the earth.'), 'In the beginning God created the heavens…');
  assert.equal(questionFor('gospel', 3, 2), questionFor('gospel', 3, 2));
  assert.notEqual(questionFor('gospel', 3, 1), questionFor('gospel', 3, 2));
  assert.equal(buildHowToRead('XXX', versesOf(['One.'])), null);
});
