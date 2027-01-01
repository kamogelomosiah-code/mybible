import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, readPath } from './router.ts';

test('pages', () => {
  assert.deepEqual(parseRoute(''), { name: 'home' });
  assert.deepEqual(parseRoute('#/'), { name: 'home' });
  assert.deepEqual(parseRoute('#/signin'), { name: 'signin' });
  assert.deepEqual(parseRoute('#/signup'), { name: 'signup' });
  assert.deepEqual(parseRoute('#/settings'), { name: 'settings' });
  assert.deepEqual(parseRoute('#/books'), { name: 'books', book: undefined });
  assert.deepEqual(parseRoute('#/books/jhn'), { name: 'books', book: 'JHN' });
  assert.deepEqual(parseRoute('#/nonsense'), { name: 'home' });
});

test('links in emails carry a token', () => {
  assert.deepEqual(parseRoute('#/reset?email=a%40b.co'), { name: 'reset', email: 'a@b.co', token: '' });
  assert.deepEqual(parseRoute('/reset?token=secret'), { name: 'reset', email: '', token: 'secret' });
  assert.deepEqual(parseRoute('#/reset'), { name: 'reset', email: '', token: '' });
});

test('account prompts preserve safe return paths and reject external redirects', () => {
  const returnTo = '/library/b0123456789abcdef01234567/read/3';
  assert.deepEqual(parseRoute(`/signup?return=${encodeURIComponent(returnTo)}`), { name: 'signup', returnTo });
  assert.deepEqual(parseRoute(`/signin?return=${encodeURIComponent(returnTo)}`), { name: 'signin', returnTo });
  assert.deepEqual(parseRoute('/signin?return=https%3A%2F%2Fevil.example'), { name: 'signin' });
  assert.deepEqual(parseRoute('/signin?return=%2F%2Fevil.example'), { name: 'signin' });
});

test('reader links', () => {
  assert.deepEqual(parseRoute('#/read/JHN/3/16'), { name: 'read', book: 'JHN', chapter: 3, verse: 16 });
  assert.deepEqual(parseRoute('#/read/PSA/23'), { name: 'read', book: 'PSA', chapter: 23, verse: undefined });
  assert.deepEqual(parseRoute('#/read/XYZ/1'), { name: 'home' });
  assert.deepEqual(parseRoute('#/read/JHN/0/-4'), { name: 'read', book: 'JHN', chapter: 1, verse: undefined });
});

test('links from the first version still open', () => {
  assert.deepEqual(parseRoute('#/KJV/ROM/8/28'), { name: 'read', book: 'ROM', chapter: 8, verse: 28 });
});

test('readPath leaves out verse 1', () => {
  assert.equal(readPath('JHN', 3, 16), '/read/JHN/3/16');
  assert.equal(readPath('JHN', 3, 1), '/read/JHN/3');
  assert.equal(readPath('JHN', 3), '/read/JHN/3');
});

test('the community tab on home has its own address', () => {
  assert.deepEqual(parseRoute('#/community'), { name: 'home', tab: 'community' });
  assert.deepEqual(parseRoute('/community/abc123'), { name: 'post', id: 'abc123' });
});

test('reading plans have their own addresses', () => {
  assert.deepEqual(parseRoute('/plans'), { name: 'home', tab: 'plans' });
  assert.deepEqual(parseRoute('/plans/new'), { name: 'newPlan' });
  assert.deepEqual(parseRoute('/plans/john-21'), { name: 'plan', id: 'john-21' });
  assert.deepEqual(parseRoute('/plans/john-21/day/3'), { name: 'planDay', id: 'john-21', day: 3 });
  assert.deepEqual(parseRoute('/plans/john-21/day/0'), { name: 'plan', id: 'john-21' });
  assert.deepEqual(parseRoute('/plans/bad%20id'), { name: 'home', tab: 'plans' });
});

test('explore, communities, profiles and the review page have their own addresses', () => {
  assert.deepEqual(parseRoute('/explore'), { name: 'home', tab: 'plans' });
  assert.deepEqual(parseRoute('/explore/where-to-start'), { name: 'article', slug: 'where-to-start' });
  assert.deepEqual(parseRoute('/groups'), { name: 'groups' });
  assert.deepEqual(parseRoute('/groups/new'), { name: 'newGroup' });
  assert.deepEqual(parseRoute('/groups/d_abc'), { name: 'group', id: 'd_abc' });
  assert.deepEqual(parseRoute('/u/0123456789abcdef0123'), { name: 'profile', id: '0123456789abcdef0123' });
  assert.deepEqual(parseRoute('/u/nope'), { name: 'home' });
  assert.deepEqual(parseRoute('/admin'), { name: 'admin' });
});

test('Ask Bible and My Books have their own pages', () => {
  assert.deepEqual(parseRoute('/ask'), { name: 'ask', question: undefined });
  assert.deepEqual(parseRoute('/ask?q=How+can+I+find+hope%3F'), { name: 'ask', question: 'How can I find hope?' });
  assert.deepEqual(parseRoute('/my-books'), { name: 'myBooks' });
});

test('the general library has browse, book and chapter addresses', () => {
  const id = 'b0123456789abcdef01234567';
  assert.deepEqual(parseRoute('/library'), { name: 'library', id: undefined });
  assert.deepEqual(parseRoute(`/library/${id}`), { name: 'library', id });
  assert.deepEqual(parseRoute(`/library/${id}/read/4`), { name: 'library', id, chapter: 4 });
  assert.deepEqual(parseRoute('/library/not-a-book/read/4'), { name: 'library', id: undefined });
});

test('the tools page has its own route', () => {
  assert.deepEqual(parseRoute('/tools'), { name: 'tools' });
});
