import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hintProblem, pinProblem, usernameProblem } from './pin.ts';
// @ts-expect-error plain JS server module
import * as server from '../../server/accounts.mjs';

const pins = ['', '12', '1234', '4321', '0000', '9012', '8901', '4821', '582914', '1234567', '12a4', '2580', '0987'];
const usernames = ['', 'ab', 'abc', '@Thandi_M', 'thandi..m', 'thandi.', '9lives', 'has space', 'admin', 'Daily_Bible', 'x'.repeat(21), 'sipho.d'];
const hints = [['', '4821'], ['my first house', '4821'], ['it is 4821', '4821'], ['1284 backwards', '4821'], ['room 123', '4821'], ['x'.repeat(81), '4821']];

test('the app and the server agree on PIN, username and hint rules', () => {
  for (const p of pins) assert.equal(pinProblem(p), server.pinProblem(p), p);
  for (const u of usernames) assert.equal(usernameProblem(u), server.usernameProblem(u), u);
  for (const [h, p] of hints) assert.equal(hintProblem(h, p), server.hintProblem(h, p), h);
});

test('easy PINs are refused; ordinary ones pass', () => {
  assert.match(pinProblem('1111'), /repeating/);
  assert.match(pinProblem('3456'), /counting/);
  assert.match(pinProblem('8901'), /counting/);
  assert.equal(pinProblem('4821'), '');
  assert.equal(pinProblem('582914'), '');
});
