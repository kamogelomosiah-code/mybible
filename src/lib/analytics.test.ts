import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageViewPath } from './analytics.ts';

test('page analytics records route paths without query or account details', () => {
  assert.equal(pageViewPath({ name: 'home' }), '/');
  assert.equal(pageViewPath({ name: 'home', tab: 'plans' }), '/explore');
  assert.equal(pageViewPath({ name: 'library', id: 'b0123456789abcdef01234567', chapter: 4 }), '/library/b0123456789abcdef01234567/read/4');
  assert.equal(pageViewPath({ name: 'reset', email: 'person@example.com', token: 'sensitive-reset-token', returnTo: '/read/JHN/1' }), '/reset');
  assert.equal(pageViewPath({ name: 'tools' }), '/tools');
});
