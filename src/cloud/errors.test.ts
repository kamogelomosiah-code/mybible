import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSignIn, checkSignUp, friendlyAuthError } from './errors.ts';

test('known sign-in problems get plain messages', () => {
  assert.equal(friendlyAuthError({ code: 'auth/email-already-in-use' }), 'That email already has an account. Sign in instead');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-credential' }), 'Wrong email or password');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-credential', triesLeft: 2 }), 'Wrong password. 2 tries left before a short lock');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-credential', triesLeft: 1 }), 'Wrong password. 1 try left before a short lock');
  assert.equal(friendlyAuthError({ code: 'auth/locked', message: 'Too many wrong passwords. Try again in 15 minutes' }), 'Too many wrong passwords. Try again in 15 minutes');
  assert.equal(friendlyAuthError({ code: 'auth/invalid-action-code' }), 'That reset link is invalid or has expired. Request another link and try again');
  assert.equal(friendlyAuthError(new Error('boom')), 'Something went wrong. Please try again');
  assert.equal(friendlyAuthError(null), 'Something went wrong. Please try again');
});

test('sign-in and sign-up are checked before calling the server', () => {
  assert.equal(checkSignIn('', 'long-enough-password'), 'Enter your email address');
  assert.equal(checkSignIn('thandi@example.com', ''), 'Enter your password');
  assert.equal(checkSignIn('thandi@example.com', 'long-enough-password'), null);
  assert.equal(checkSignIn('not-an-email', 'long-enough-password'), 'Enter a valid email address');
  const ok = { name: 'Thandi Mokoena', email: 'thandi@example.com', password: 'long-enough-password' };
  assert.equal(checkSignUp(ok), null);
  assert.match(checkSignUp({ ...ok, name: 'Thandi' })!, /first and last name/);
  assert.match(checkSignUp({ ...ok, email: 'nope' })!, /valid email/);
  assert.match(checkSignUp({ ...ok, password: 'short' })!, /8 characters/);
});
