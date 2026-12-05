import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiCheck, isVulgar, nameProblem, publicName } from './moderation.mjs';

test('vulgar words are caught, also when disguised', () => {
  for (const bad of ['this is shit', 'F*CK this', 'sh1t', 'fuuuuck', 'what a b!tch', 'you f.u.c.k', 'motherfucker', 'jou poes', 'n1gga']) assert.equal(isVulgar(bad), true, bad);
});

test('Bible words and ordinary words are not blocked', () => {
  for (const ok of [
    'The wages of sin is death (Romans 6:23)',
    'Hell and destruction are never full',
    'Balaam’s ass spoke to him',
    'Rahab the harlot hid the spies',
    'the great whore of Revelation 17',
    'shittim wood for the ark',
    'Simeon that was called Niger',
    'Scunthorpe and Essex and class and passion',
    'This verse gave me hope after a hard week',
  ]) {
    assert.equal(isVulgar(ok), false, ok);
  }
});

test('names: first and last name in letters, any alphabet; no fakes, numbers or links', () => {
  for (const ok of ['Thandi Mokoena', 'Jean-Luc Picard', "Ngozi O'Neil", 'José Álvarez', 'Lerato van der Merwe', 'Маша Иванова', '  Sipho   Dlamini ']) assert.equal(nameProblem(ok), '', ok);
  for (const bad of ['', 'Thandi', 'A B', 'xx yy', 'Admin Team', 'Anonymous Reader', 'Test User', 'John 3:16', 'Sipho99 Dlamini', 'www.spam.com now', 'Fuck You', 'aaa bbb', 'J0hn Smith']) {
    assert.notEqual(nameProblem(bad), '', bad);
  }
});

test('names are shown as first name and last initial', () => {
  assert.equal(publicName('Thandi Mokoena'), 'Thandi M.');
  assert.equal(publicName('Lerato van der Merwe'), 'Lerato van der M.');
  assert.equal(publicName('Thandi'), 'Thandi');
});

test('AI check: BLOCK blocks, anything else or an error lets the word list decide', async () => {
  const say = (word) => ({ stream: async () => (async function* () { yield word; })() });
  assert.equal(await aiCheck(say('BLOCK'), 'something rude'), true);
  assert.equal(await aiCheck(say('ALLOW'), 'a kind thought'), false);
  assert.equal(await aiCheck({ stream: async () => { throw new Error('down'); } }, 'x', { warn() {} }), false);
  assert.equal(await aiCheck(null, 'x'), false);
});

test('the app checks names the same way the server does (src/lib/names.ts)', async () => {
  const app = await import('../src/lib/names.ts');
  const samples = ['Thandi Mokoena', 'Lerato Dlamini-Khumalo', "Sipho O'Neil", 'José María López', 'Анна Иванова', 'Thandi', 'thandi123 m', 'admin user',
    'aa bb', 'Jesus Christ', 'T M', 'Mary-Jane Smith', 'Ndumiso   Zulu', '', 'www.site com', 'Nomsa M.', 'Ä Ö'];
  for (const n of samples) assert.equal(app.nameProblem(n), nameProblem(n), n);
  for (const n of samples) assert.equal(app.publicName(n), publicName(n), n);
});
