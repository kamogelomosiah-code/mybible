import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOOKS, CHAPTER_COUNT } from '../data/books.ts';
import { SCENES, SCENE_LABEL, pickScene } from './scene.ts';

const bsb = (book: string): string[][] => JSON.parse(readFileSync(new URL(`../../public/bibles/BSB/${book}.json`, import.meta.url), 'utf8'));

test('every scene has a description', () => {
  for (const s of SCENES) assert.ok(SCENE_LABEL[s], s);
});

test('well-known chapters get the obvious picture', () => {
  assert.equal(pickScene('GEN', 1), 'creation');
  assert.equal(pickScene('PSA', 23), 'shepherd');
  assert.equal(pickScene('MAT', 5), 'mountain');
  assert.equal(pickScene('JHN', 19), 'cross');
  assert.equal(pickScene('REV', 21), 'heaven');
  assert.equal(pickScene('EXO', 14), 'sea');
});

test('with no text a chapter takes its book’s picture, and the choice never changes', () => {
  assert.equal(pickScene('PSA', 100), 'harp');
  assert.equal(pickScene('ROM', 2), 'letter');
  assert.equal(pickScene('NAM', 1), 'city');
  assert.equal(pickScene('ISA', 30, ['x']), pickScene('ISA', 30, ['x']));
});

test('the chapter’s own words can change the picture', () => {
  assert.equal(pickScene('LEV', 99, ['The shepherd led the sheep and the flock and the lambs to pasture, the shepherd said.']), 'shepherd');
});

test('every chapter gets a picture, and the pictures are well spread', () => {
  const counts = new Map<string, number>();
  let chapters = 0;
  for (const b of BOOKS) {
    const text = bsb(b.code);
    for (let c = 1; c <= CHAPTER_COUNT[b.code]; c++) {
      const scene = pickScene(b.code, c, text[c - 1]);
      assert.ok((SCENES as readonly string[]).includes(scene), `${b.code} ${c}`);
      counts.set(scene, (counts.get(scene) ?? 0) + 1);
      chapters++;
    }
  }
  assert.equal(chapters, 1189);
  assert.ok(counts.size >= 20, `only ${counts.size} different pictures used`);
  const biggest = Math.max(...counts.values());
  assert.ok(biggest / chapters < 0.25, `one picture covers ${Math.round((biggest / chapters) * 100)}% of chapters`);
});
