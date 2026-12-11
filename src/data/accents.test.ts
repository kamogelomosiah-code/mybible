import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCENTS, DEFAULT_ACCENT, accentColors, accentVars, contrast, isAccent } from './accents.ts';

const PAGE = { light: '#faf8f5', dark: '#121212' } as const;

test('every accent keeps text readable in light and dark', () => {
  for (const a of ACCENTS) {
    for (const theme of ['light', 'dark'] as const) {
      const c = accentColors(a.id, theme);
      assert.ok(contrast(c.onAccent, c.accent) >= 4.5, `${a.id} ${theme}: button text`);
      assert.ok(contrast(c.accent, PAGE[theme]) >= 4.4, `${a.id} ${theme}: link text on the page`);
      assert.ok(contrast(c.onTonal, c.tonal) >= 4.5, `${a.id} ${theme}: text on soft highlight`);
    }
  }
});

test('the default keeps the stylesheet colours and the others set four variables', () => {
  assert.equal(accentVars(DEFAULT_ACCENT, 'light'), null);
  assert.deepEqual(Object.keys(accentVars('blue', 'dark')!).sort(), ['--accent', '--on-accent', '--on-tonal', '--tonal']);
  assert.equal(accentVars('blue', 'light')!['--accent'], '#2f5f9e');
});

test('only known accents are accepted', () => {
  assert.ok(isAccent('teal'));
  assert.ok(!isAccent('hotpink') && !isAccent(null) && !isAccent('toString'));
  assert.equal(new Set(ACCENTS.map((a) => a.id)).size, ACCENTS.length);
});
