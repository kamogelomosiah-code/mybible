import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOOKS } from '../data/books.ts';
import { CHAPTER_COUNTS, CHAPTER_TOTAL, CHAPTERS, chapterIndex, nextChapter } from '../data/chapters.ts';
import { GENRES, GENRE_BY_BOOK } from '../data/genres.ts';
import { MAX_LESSONS, buildPlan, lessonLabel, openingWords, promptsFor, splitLessons } from './plans.ts';

const bsb = (file: string) => JSON.parse(readFileSync(new URL(`../../public/bibles/BSB/${file}`, import.meta.url), 'utf8'));

test('chapter counts match the bundled Bible and add up to 1,189', () => {
  assert.deepEqual(CHAPTER_COUNTS, bsb('books.json'));
  assert.equal(CHAPTER_TOTAL, 1189);
  assert.equal(CHAPTERS[0].book, 'GEN');
  assert.deepEqual(CHAPTERS[CHAPTER_TOTAL - 1], { book: 'REV', chapter: 22 });
});

test('moving between chapters', () => {
  assert.equal(chapterIndex('GEN', 1), 0);
  assert.equal(chapterIndex('GEN', 51), -1);
  assert.equal(chapterIndex('XXX', 1), -1);
  assert.deepEqual(nextChapter('GEN', 50), { book: 'EXO', chapter: 1 });
  assert.equal(nextChapter('REV', 22), null);
});

test('every book has a kind of writing and guidance for it', () => {
  for (const b of BOOKS) {
    const genre = GENRE_BY_BOOK[b.code];
    assert.ok(genre, `${b.code} has no genre`);
    const g = GENRES[genre];
    assert.ok(g.steps.length >= 3 && g.observe.length && g.reflect.length && g.respond.length);
  }
});

test('opening words are short and tidy', () => {
  assert.equal(openingWords('In the beginning God created the heavens and the earth.'), 'In the beginning God created the heavens…');
  assert.equal(openingWords('“Come and see,” he said.'), '“Come and see,” he said.'.replace(/^“/, ''));
  assert.equal(openingWords('Jesus wept.'), 'Jesus wept.');
});

test('lessons split at the end of a sentence when one is close', () => {
  const verses = Array.from({ length: 16 }, (_, i) => ({ verse: i + 1, text: i === 6 ? 'It ends here.' : 'and it goes on,' }));
  const lessons = splitLessons(verses);
  assert.equal(lessons.length, 2);
  assert.equal(lessons[0].to, 7);
  assert.equal(lessons[1].from, 8);
});

test('a short chapter is one lesson', () => {
  const lessons = splitLessons([{ verse: 1, text: 'a.' }, { verse: 2, text: 'b.' }, { verse: 3, text: 'c.' }]);
  assert.equal(lessons.length, 1);
  assert.equal(lessonLabel(lessons[0]), 'Verses 1–3');
  assert.equal(lessonLabel({ from: 5, to: 5 }), 'Verse 5');
});

test('every chapter of the Bible gets a complete plan', () => {
  let plans = 0;
  for (const b of BOOKS) {
    const text: string[][] = bsb(`${b.code}.json`);
    for (let c = 1; c <= CHAPTER_COUNTS[b.code]; c++) {
      const plan = buildPlan(b.code, c, text[c - 1]);
      assert.ok(plan, `${b.code} ${c} has no plan`);
      plans++;
      assert.ok(plan.lessons.length >= 1 && plan.lessons.length <= MAX_LESSONS, `${b.code} ${c}: ${plan.lessons.length} lessons`);
      // Lessons are in order, touch end to end and together hold every verse once.
      const nums = plan.lessons.flatMap((l) => l.verses.map((v) => v.verse));
      const expected = text[c - 1].map((t, i) => (t ? i + 1 : 0)).filter(Boolean);
      assert.deepEqual(nums, expected, `${b.code} ${c} verses`);
      plan.lessons.forEach((l, i) => {
        assert.equal(l.number, i + 1);
        assert.equal(l.from, l.verses[0].verse);
        assert.equal(l.to, l.verses[l.verses.length - 1].verse);
        assert.ok(l.opening.length > 0);
        if (plan.lessons.length > 1) assert.ok(l.verses.length >= 2, `${b.code} ${c} lesson ${l.number} is too short`);
      });
      assert.ok(plan.totalMinutes > plan.readMinutes);
    }
  }
  assert.equal(plans, 1189);
});

test('prompts are steady for one lesson and vary between lessons', () => {
  assert.deepEqual(promptsFor('gospel', 3, 2), promptsFor('gospel', 3, 2));
  const seen = new Set([1, 2, 3, 4].map((n) => promptsFor('narrative', 1, n).observe));
  assert.ok(seen.size > 1);
});

test('a missing chapter has no plan', () => {
  assert.equal(buildPlan('GEN', 99, undefined), null);
  assert.equal(buildPlan('GEN', 1, ['', '']), null);
});
