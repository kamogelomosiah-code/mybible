import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameProblem, publicName } from './names.ts';

test('real first and last names pass; one word, numbers and placeholders do not', () => {
  assert.equal(nameProblem('Thandi Mokoena'), '');
  assert.match(nameProblem('Thandi'), /first and last name/);
  assert.match(nameProblem('Thandi 2'), /numbers/);
  assert.match(nameProblem('Guest User'), /real name/);
  assert.equal(publicName('Thandi Mokoena'), 'Thandi M.');
});
