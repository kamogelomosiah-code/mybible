import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageFileName, isVerseStyle, layoutVerse, VERSE_STYLES, wrapText } from './verseImage.ts';

const mono = (s: string) => s.length * 10; // every character 10px wide
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return [linear(r), linear(g), linear(b)].reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
};
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

test('wrapText keeps words whole and lines within the width', () => {
  const lines = wrapText('For God so loved the world that he gave his one and only Son', 100, mono);
  assert.ok(lines.every((l) => mono(l) <= 100), JSON.stringify(lines));
  assert.equal(lines.join(' '), 'For God so loved the world that he gave his one and only Son');
});

test('wrapText breaks Chinese and very long words between characters', () => {
  const zh = wrapText('神爱世人，甚至将他的独生子赐给他们，叫一切信他的，不至灭亡，反得永生。', 100, mono);
  assert.ok(zh.length > 1 && zh.every((l) => mono(l) <= 100));
  assert.equal(zh.join(''), '神爱世人，甚至将他的独生子赐给他们，叫一切信他的，不至灭亡，反得永生。');
  const long = wrapText('a Supercalifragilisticexpialidocious b', 100, mono);
  assert.ok(long.every((l) => mono(l) <= 100), JSON.stringify(long));
});

test('layoutVerse picks the biggest size that fits, and cuts very long text with an ellipsis', () => {
  const measureAt = (s: string, size: number) => s.length * size * 0.5;
  const short = layoutVerse('Jesus wept.', { width: 840, height: 560 }, measureAt);
  assert.equal(short.fontSize, 76);
  const long = layoutVerse('word '.repeat(2000), { width: 840, height: 560 }, measureAt);
  assert.equal(long.fontSize, 26);
  assert.ok(long.lines.length * long.lineHeight <= 560);
  assert.ok(long.lines.at(-1)!.endsWith('…'));
});

test('styles and file names', () => {
  assert.ok(VERSE_STYLES.every((s) => isVerseStyle(s.id)));
  assert.ok(VERSE_STYLES.every((s) => contrast(s.bg, s.ink) >= 4.5 && contrast(s.bg, s.accent) >= 4.5 && contrast(s.bg, s.muted) >= 4.5));
  assert.equal(isVerseStyle('toString'), false);
  assert.equal(imageFileName('1 John 4:7–8'), '1-john-4-7-8.png');
});
