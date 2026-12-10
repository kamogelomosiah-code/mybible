import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSignIn, checkSignUp, friendlyAuthError } from './errors.ts';

test('known sign-in problems get plain messages', () => {
  assert.equal(friendlyAuthError({ code: 'auth/email-already-in-use' }), 'That email already has an account. Sign in instead');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-credential' }), 'Wrong email, username or PIN');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-credential', triesLeft: 2 }), 'Wrong PIN. 2 tries left before a short lock');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-credential', triesLeft: 1 }), 'Wrong PIN. 1 try left before a short lock');
  assert.equal(friendlyAuthError({ code: 'auth/locked', message: 'Too many wrong PINs. Try again in 15 minutes' }), 'Too many wrong PINs. Try again in 15 minutes');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-action-code' }), 'That code is wrong or has expired');
  assert.equal(friendlyAuthError(new Error('boom')), 'Something went wrong. Please try again');
  assert.equal(friendlyAuthError(null), 'Something went wrong. Please try again');
});

test('sign-in and sign-up are checked before calling the server', () => {
  assert.equal(checkSignIn('', '4821'), 'Enter your email or username');
  assert.equal(checkSignIn('thandi', ''), 'Enter your PIN');
  assert.equal(checkSignIn('thandi', '4821'), null);
  const ok = { name: 'Thandi Mokoena', username: 'thandi_m', email: 'thandi@example.com', pin: '4821', hint: '' };
  assert.equal(checkSignUp(ok), null);
  assert.match(checkSignUp({ ...ok, name: 'Thandi' })!, /first and last name/);
  assert.match(checkSignUp({ ...ok, email: 'nope' })!, /valid email/);
  assert.match(checkSignUp({ ...ok, pin: '1234' })!, /easy/);
  assert.match(checkSignUp({ ...ok, hint: 'it is 4821' })!, /PIN itself/);
});
