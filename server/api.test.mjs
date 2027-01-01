import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createApi } from './api.mjs';
import { createAccounts, createMasterStore } from './accounts.mjs';
import { createMasterApi } from './masterapi.mjs';
import { createMockMasterApi } from './mockMasterApi.mjs';

let mock, kvServer, site, base, clock;
const emailLinks = new Map();

const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));

before(async () => {
  mock = createMockMasterApi({ key: 'k' });
  kvServer = mock.server;
  const kvUrl = await listen(kvServer);
  clock = Date.now();
  const master = createMasterApi({ url: kvUrl, key: 'k' });
  const accounts = createAccounts({ store: createMasterStore(master), now: () => clock });
  const bibleText = (b, c) => (b === 'PSA' && c === 23 ? ['The LORD is my shepherd; I shall not want.', 'He makes me lie down in green pastures.'] : null);
  const api = createApi({
    master,
    accounts,
    bibleText,
    allowedOrigins: ['https://pages.example.org'],
    admins: ['Admin@Example.com'],
    emailjs: { serviceId: 'service-test', templateId: 'template-test', publicKey: 'public-test' },
    emailjsFetch: async (url, options) => {
      assert.equal(url, 'https://api.emailjs.com/api/v1.0/email/send');
      const { template_params: params } = JSON.parse(options.body);
      assert.equal(params.to_email, params.email);
      const resetUrl = new URL(params.reset_url);
      assert.equal(resetUrl.origin, 'https://mybible.space');
      emailLinks.set(params.email, resetUrl.toString());
      return new Response('OK', { status: 200 });
    },
    otpSecret: 'test-reset-secret',
    ipLimit: 1000,
    now: () => clock,
    log: { warn() {}, error() {} },
  });
  site = createServer(async (req, res) => {
    if (!(await api(req, res))) res.writeHead(404).end();
  });
  base = await listen(site);
});

after(() => {
  site.close();
  kvServer.close();
});

async function call(method, path, body, { token, origin, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(origin ? { origin } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

let adminSession = null;
const adminToken = async () => (adminSession ??= (await signUp('admin@example.com')).token);

let n = 0;
const fresh = () => `reader${++n}@example.com`;
const NAMES = ['Thandi Mokoena', 'Sipho Dlamini', 'Lerato Nkosi', 'Ayanda Zulu', 'Pieter Botha', 'Naledi Khumalo'];
const signUp = async (email = fresh(), pin = '4821', extra = {}) => {
  const username = extra.username ?? `reader_${++n}`;
  const name = extra.name ?? NAMES[n % NAMES.length];
  const r = await call('POST', '/api/auth/signup', { email, username, name, pin, hint: extra.hint ?? '' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const u = { email, username, pin, name, token: r.body.token, uid: r.body.user.uid };
  if (extra.verify !== false && email !== 'admin@example.com') await verify(u);
  return u;
};
/** Asks to be verified, and has the admin approve it (posting to the community board needs it). */
async function verify(u) {
  const asked = await call('POST', '/api/verify', { note: 'I lead a youth group' }, { token: u.token });
  assert.equal(asked.body.verify, 'pending');
  const list = await call('GET', '/api/admin/verify', null, { token: await adminToken() });
  const me = list.body.readers.find((x) => x.email === u.email.toLowerCase());
  assert.ok(me);
  assert.equal((await call('POST', `/api/admin/verify/${me.id}`, { decision: 'approve' }, { token: await adminToken() })).status, 200);
}
/** A reader whose profile has no name (e.g. from before names were asked at sign-up). */
const unnamed = async () => {
  const u = await signUp();
  const r = await call('PUT', '/api/profile', { name: '' }, { token: u.token });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return u;
};
test('health says accounts are on and whether EmailJS password reset is configured', async () => {
  assert.deepEqual((await call('GET', '/api/health')).body, { ok: true, accounts: true, email: true, ai: true, community: true, plans: true, guides: true, presence: true, likes: true, social: true, reviews: true, groups: true });
});

test('site icon is public to view, restricted to admins to change, and validates uploaded image data', async () => {
  assert.deepEqual((await call('GET', '/api/site/icon')).body.icon, { dataUrl: '', updatedAt: 0 });
  assert.equal((await call('POST', '/api/admin/site/icon', { dataUrl: '' })).status, 401);
  const reader = await signUp();
  assert.equal((await call('POST', '/api/admin/site/icon', { dataUrl: '' }, { token: reader.token })).status, 403);
  const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
  const saved = await call('POST', '/api/admin/site/icon', { dataUrl }, { token: await adminToken() });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.icon.dataUrl, dataUrl);
  assert.equal((await call('GET', '/api/site/icon')).body.icon.updatedAt, clock);
  const invalid = await call('POST', '/api/admin/site/icon', { dataUrl: 'data:image/png;base64,SGVsbG8=' }, { token: await adminToken() });
  assert.equal(invalid.status, 400);
  const reset = await call('POST', '/api/admin/site/icon', { dataUrl: '' }, { token: await adminToken() });
  assert.deepEqual(reset.body.icon, { dataUrl: '', updatedAt: 0 });
});

test('library books stay hidden as drafts and every book-management action is admin-only', async () => {
  const reader = await signUp();
  const draft = { title: 'A Reader', author: 'Sam Example', description: '<script>alert(1)</script>Useful notes', category: 'Essays', coverUrl: 'data:image/png;base64,iVBORw0KGgo=', chapters: ['<p>First chapter</p>', 'Second chapter'] };
  assert.equal((await call('POST', '/api/admin/books', draft, { token: reader.token })).status, 403);
  assert.equal((await call('POST', '/api/admin/books', draft)).status, 401);
  const made = await call('POST', '/api/admin/books', draft, { token: await adminToken() });
  assert.equal(made.status, 200);
  const id = made.body.book.id;
  assert.match(id, /^b[a-f0-9]{24}$/);
  assert.equal(made.body.book.description, 'Useful notes');
  assert.equal(made.body.book.coverUrl, draft.coverUrl);
  assert.equal(made.body.book.chapters[0], 'First chapter');
  assert.equal((await call('GET', `/api/library/${id}`)).status, 404);
  assert.equal((await call('GET', '/api/admin/books', null, { token: reader.token })).status, 403);
  assert.equal((await call('PUT', `/api/admin/books/${id}`, { ...draft, status: 'published' }, { token: reader.token })).status, 403);
  const published = await call('PUT', `/api/admin/books/${id}`, { ...draft, status: 'published' }, { token: await adminToken() });
  assert.equal(published.status, 200);
  assert.equal((await call('GET', '/api/library')).body.books[0].id, id);
  const content = await call('GET', `/api/library/${id}`);
  assert.equal(content.body.chapters.length, 2);
  assert.equal((await call('DELETE', `/api/admin/books/${id}`, null, { token: reader.token })).status, 403);
  assert.equal((await call('DELETE', `/api/admin/books/${id}`, null, { token: await adminToken() })).status, 200);
  assert.equal((await call('GET', `/api/library/${id}`)).status, 404);
});

test('book reading positions and saved discoveries are private to the signed-in account', async () => {
  const owner = await signUp();
  const other = await signUp();
  const reading = [{ bookId: 'b0123456789abcdef01234567', chapter: 3, offset: 1200, bookmarks: [2, 3], updatedAt: clock }];
  assert.equal((await call('PUT', '/api/me/library', { items: reading })).status, 401);
  assert.equal((await call('PUT', '/api/me/library', { items: reading }, { token: owner.token })).status, 200);
  assert.deepEqual((await call('GET', '/api/me/library', null, { token: owner.token })).body.items, reading);
  assert.deepEqual((await call('GET', '/api/me/library', null, { token: other.token })).body.items, []);
  const answer = { id: 'answer-1', title: 'A guide to hope', prompt: 'Where can I find hope?', answer: 'A short answer.', reference: 'A Reader', savedAt: clock, kind: 'answer' };
  assert.equal((await call('PUT', '/api/me/saved', { items: [answer] }, { token: owner.token })).status, 200);
  assert.deepEqual((await call('GET', '/api/me/saved', null, { token: owner.token })).body.items, [answer]);
  assert.deepEqual((await call('GET', '/api/me/saved', null, { token: other.token })).body.items, []);
  assert.equal((await call('PUT', '/api/me/saved', { items: [{ ...answer, answer: '<script>bad</script>text' }] }, { token: owner.token })).body.items[0].answer, 'text');
});

test('traffic stats count anonymous page views and API traffic, and are admin-only', async () => {
  const reader = await signUp();
  assert.equal((await call('GET', '/api/admin/analytics')).status, 401);
  assert.equal((await call('GET', '/api/admin/analytics', null, { token: reader.token })).status, 403);
  assert.equal((await call('POST', '/api/analytics/pageview', { path: '/library/b0123456789abcdef01234567/read/4' })).status, 204);
  assert.equal((await call('POST', '/api/analytics/pageview', { path: '//external.example' })).status, 400);
  const stats = await call('GET', '/api/admin/analytics', null, { token: await adminToken() });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.trackedSinceRestart, true);
  const today = stats.body.days.at(-1);
  assert.equal(today.pageViews, 1);
  assert.equal(today.popularPages[0].path, '/library/book/read');
  assert.ok(today.apiRequests >= 4);
  assert.ok(today.incomingBytes > 0);
  assert.ok(today.outgoingBytes > 0);
  assert.ok(today.endpoints.some((item) => item.path === '/api/analytics'));
});

test('verified readers can share a text-only Bible reflection to the community', async () => {
  const reader = await signUp();
  const posted = await call('POST', '/api/posts', { note: 'A saved answer about hope in the Bible.', name: reader.name }, { token: reader.token });
  assert.equal(posted.status, 200);
  assert.equal(posted.body.post.note, 'A saved answer about hope in the Bible.');
  assert.deepEqual(posted.body.post.verses, []);
  assert.equal(posted.body.post.book, '');
});

test('readers can report community posts and only admins can dismiss or delete reports', async () => {
  const owner = await adminToken();
  const created = await call('POST', '/api/posts', { name: 'Thandi Mokoena', note: 'A reflection worth reviewing' }, { token: owner });
  assert.equal(created.status, 200);
  const postId = created.body.post.id;
  const reader = await signUp();
  assert.equal((await call('POST', `/api/posts/${postId}/report`, { reason: 'spam' })).status, 401);
  assert.equal((await call('POST', `/api/posts/${postId}/report`, { reason: 'spam' }, { token: owner })).body.error.code, 'report/own-post');
  assert.equal((await call('POST', `/api/posts/${postId}/report`, { reason: 'spam', details: 'Looks suspicious' }, { token: reader.token })).body.reported, true);
  assert.equal((await call('GET', '/api/admin/reports', null, { token: reader.token })).status, 403);
  assert.equal((await call('GET', '/api/admin/reports')).status, 401);
  const reports = await call('GET', '/api/admin/reports', null, { token: owner });
  assert.equal(reports.body.reports.length, 1);
  assert.equal(reports.body.reports[0].details, 'Looks suspicious');
  const reportId = reports.body.reports[0].id;
  assert.equal((await call('POST', `/api/admin/reports/${reportId}`, { action: 'dismiss' }, { token: reader.token })).status, 403);
  assert.equal((await call('POST', `/api/admin/reports/${reportId}`, { action: 'dismiss' }, { token: owner })).status, 200);
  assert.equal((await call('GET', `/api/posts/${postId}`)).status, 200);

  const second = await signUp();
  await call('POST', `/api/posts/${postId}/report`, { reason: 'inappropriate' }, { token: second.token });
  const nextReport = (await call('GET', '/api/admin/reports', null, { token: owner })).body.reports[0];
  assert.equal((await call('POST', `/api/admin/reports/${nextReport.id}`, { action: 'delete' }, { token: owner })).status, 200);
  assert.equal((await call('GET', `/api/posts/${postId}`)).status, 404);
  assert.equal((await call('GET', '/api/admin/reports', null, { token: owner })).body.reports.length, 0);
});

test('sign up returns a session; the PIN is stored only as a salted hash', async () => {
  const a = await signUp('Nadine@Example.com', '582914', { username: 'Nadine_M', name: 'Nadine Mosia', hint: 'grandma’s house number twice' });
  assert.ok(a.token);
  const saved = [...mock.store.values()].find((u) => u && u.email === 'nadine@example.com' && u.pinHash);
  assert.ok(saved.pinHash.startsWith('scrypt$'));
  assert.ok(!JSON.stringify(saved).includes('582914'));
  assert.ok(![...mock.store.values()].some((v) => JSON.stringify(v).includes('582914')));
  const me = await call('GET', '/api/auth/me', null, { token: a.token });
  assert.deepEqual(me.body.user, { uid: a.uid, email: 'nadine@example.com', username: 'nadine_m', name: 'Nadine Mosia' });
  // The name is on the profile at once, so sharing doesn't ask again.
  assert.equal((await call('GET', '/api/profile', null, { token: a.token })).body.profile.name, 'Nadine Mosia');
});

test('sign up stores a password hash and signs in with the email/password pair', async () => {
  const email = fresh();
  const password = 'safe-example-password';
  const created = await call('POST', '/api/auth/signup', { email, name: 'Sam Ndlovu', password });
  assert.equal(created.status, 200);
  const account = [...mock.store.values()].find((value) => value?.email === email);
  assert.ok(account.passwordHash.startsWith('scrypt$'));
  assert.equal(account.pinHash, undefined);
  assert.ok(!JSON.stringify(account).includes(password));
  const signedIn = await call('POST', '/api/auth/signin', { login: email, password });
  assert.equal(signedIn.body.user.email, email);
});

test('sign up refuses bad input with the codes the app understands', async () => {
  const dup = await signUp();
  const try_ = (body) => call('POST', '/api/auth/signup', { email: fresh(), username: `fresh_${++n}`, name: 'Sam Ndlovu', pin: '3958', ...body });
  assert.equal((await try_({ email: dup.email.toUpperCase() })).body.error.code, 'auth/email-already-in-use');
  assert.equal((await try_({ username: dup.username.toUpperCase() })).body.error.code, 'auth/username-taken');
  assert.equal((await try_({ email: 'nope' })).body.error.code, 'auth/invalid-email');
  for (const pin of ['12', '1234567', '12ab', '0000', '1234', '987654', '']) assert.equal((await try_({ pin })).body.error.code, 'auth/weak-pin', pin);
  for (const username of ['ab', '9lives', 'has space', 'admin', 'x'.repeat(21)]) assert.equal((await try_({ username })).body.error.code, 'auth/invalid-username', username);
  assert.equal((await try_({ name: 'Sam' })).body.error.code, 'share/bad-name');
  assert.equal((await try_({ pin: '3958', hint: 'it is 3958' })).body.error.code, 'auth/bad-hint');
  assert.equal((await try_({ pin: '3958', hint: 'backwards 8593' })).body.error.code, 'auth/bad-hint');
  assert.equal((await try_({ pin: '3958', hint: 'my number 395' })).body.error.code, 'auth/bad-hint');
});

test('sign in with email or username; a wrong PIN or unknown account gets the same answer', async () => {
  const a = await signUp();
  const byEmail = await call('POST', '/api/auth/signin', { login: a.email, pin: a.pin });
  assert.equal(byEmail.status, 200);
  assert.equal(byEmail.body.user.uid, a.uid);
  const byName = await call('POST', '/api/auth/signin', { login: `@${a.username.toUpperCase()}`, pin: a.pin });
  assert.equal(byName.body.user.uid, a.uid);
  const wrong = await call('POST', '/api/auth/signin', { login: a.email, pin: '9999' });
  const unknown = await call('POST', '/api/auth/signin', { login: fresh(), pin: '9999' });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.error.code, 'auth/invalid-credential');
  assert.equal(unknown.body.error.code, 'auth/invalid-credential');
  assert.equal(wrong.body.error.triesLeft, 4);
});

test('changing a password verifies the current password and ends existing sessions', async () => {
  const email = fresh();
  const oldPassword = 'strong-old-password';
  const created = await call('POST', '/api/auth/signup', { email, name: 'Sam Ndlovu', password: oldPassword, admin: true });
  assert.equal(created.status, 200);
  const token = created.body.token;
  assert.equal((await call('GET', '/api/me', null, { token })).body.admin, false, 'sign-up cannot make an account an admin');
  assert.equal((await call('POST', '/api/auth/password', { currentPassword: 'wrong-password', newPassword: 'strong-new-password' }, { token })).body.error.code, 'auth/invalid-credential');
  assert.equal((await call('GET', '/api/auth/me', null, { token })).status, 200, 'a wrong current password does not clear the session');
  const changed = await call('POST', '/api/auth/password', { currentPassword: oldPassword, newPassword: 'strong-new-password' }, { token });
  assert.equal(changed.status, 200);
  assert.equal((await call('GET', '/api/auth/me', null, { token })).status, 401, 'the old session is ended');
  assert.equal((await call('POST', '/api/auth/signin', { login: email, password: oldPassword })).status, 401);
  assert.equal((await call('POST', '/api/auth/signin', { login: email, password: 'strong-new-password' })).status, 200);
});

test('a missing or made-up token is refused, and signing out ends the session', async () => {
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
  assert.equal((await call('GET', '/api/auth/me', null, { token: 'tok_made_up_but_long_enough' })).status, 401);
  const a = await signUp();
  assert.equal((await call('POST', '/api/auth/signout', null, { token: a.token })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', null, { token: a.token })).status, 401);
});

test('five wrong PINs lock the account for 15 minutes, even with the right PIN; the lock then grows', async () => {
  const a = await signUp();
  for (let i = 0; i < 4; i++) assert.equal((await call('POST', '/api/auth/signin', { login: a.email, pin: '5555' })).status, 401);
  const locked = await call('POST', '/api/auth/signin', { login: a.email, pin: '5555' });
  assert.equal(locked.status, 429);
  assert.equal(locked.body.error.code, 'auth/locked');
  assert.equal(locked.headers.get('retry-after'), '900');
  assert.equal((await call('POST', '/api/auth/signin', { login: a.email, pin: a.pin })).body.error.code, 'auth/locked');
  clock += 16 * 60_000;
  for (let i = 0; i < 5; i++) await call('POST', '/api/auth/signin', { login: a.username, pin: '5555' });
  assert.equal((await call('POST', '/api/auth/signin', { login: a.email, pin: a.pin })).headers.get('retry-after'), String(30 * 60), 'the second lock is twice as long');
  clock += 31 * 60_000;
  assert.equal((await call('POST', '/api/auth/signin', { login: a.email, pin: a.pin })).status, 200);
});

test('password recovery never exposes a saved PIN hint', async () => {
  const a = await signUp(fresh(), '7302', { hint: 'the year we moved to Soweto' });
  assert.equal((await call('POST', '/api/auth/recover', { login: a.username })).status, 404);
  const unknown = await call('POST', '/api/auth/reset', { login: 'unknown@example.com' });
  assert.deepEqual(unknown.body, { ok: true, email: '' });
});

test('password reset emails a single-use expiring link, updates the password and ends old sessions', async () => {
  const a = await signUp();
  for (let i = 0; i < 5; i++) await call('POST', '/api/auth/signin', { login: a.email, pin: '5555' });
  const sent = await call('POST', '/api/auth/reset', { login: a.username, returnTo: '/library/b0123456789abcdef01234567/read/3' });
  assert.equal(sent.status, 200);
  assert.deepEqual(sent.body, { ok: true, email: '' });
  const resetUrl = new URL(emailLinks.get(a.email));
  const token = resetUrl.searchParams.get('token');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(resetUrl.searchParams.get('return'), '/library/b0123456789abcdef01234567/read/3');
  const resetKey = `bible-reset-link-${createHash('sha256').update(token).digest('hex')}`;
  const storedReset = mock.store.get(resetKey);
  assert.deepEqual(storedReset, { email: a.email, expiresAt: clock + 10 * 60_000 });
  await call('POST', '/api/auth/reset', { login: a.email, returnTo: 'https://evil.example' });
  const secondLink = new URL(emailLinks.get(a.email));
  assert.equal(secondLink.searchParams.get('return'), null);
  const activeToken = secondLink.searchParams.get('token');
  const bad = await call('POST', '/api/auth/reset/confirm', { token: 'A'.repeat(43), password: 'strong-new-password' });
  assert.equal(bad.body.error.code, 'auth/invalid-action-code');
  assert.equal((await call('POST', '/api/auth/reset/confirm', { token, password: 'strong-new-password' })).body.error.code, 'auth/invalid-action-code');
  assert.equal((await call('POST', '/api/auth/reset/confirm', { token: activeToken, password: 'short' })).body.error.code, 'auth/weak-password');
  const ok = await call('POST', '/api/auth/reset/confirm', { token: activeToken, password: 'strong-new-password' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.email, a.email);
  assert.equal((await call('GET', '/api/auth/me', null, { token: a.token })).status, 401, 'the old session ended');
  assert.equal((await call('POST', '/api/auth/signin', { login: a.email, pin: a.pin })).status, 401);
  assert.equal((await call('POST', '/api/auth/signin', { login: a.email, password: 'strong-new-password' })).status, 200);
  assert.equal((await call('POST', '/api/auth/reset/confirm', { token: activeToken, password: 'another-new-password' })).body.error.code, 'auth/invalid-action-code');
});

test('password recovery token guesses are rate limited and unused links expire', async () => {
  const a = await signUp();
  await call('POST', '/api/auth/reset', { login: a.email });
  let last;
  for (let i = 0; i < 7; i++) last = await call('POST', '/api/auth/reset/confirm', { token: 'A'.repeat(43), password: 'strong-new-password' });
  assert.equal(last.status, 429);
  const token = new URL(emailLinks.get(a.email)).searchParams.get('token');
  clock += 10 * 60_000 + 1;
  assert.equal((await call('POST', '/api/auth/reset/confirm', { token, password: 'strong-new-password' })).body.error.code, 'auth/invalid-action-code');
});

test('profile: starts empty, merges updates, and belongs to one user', async () => {
  const a = await unnamed();
  const b = await unnamed();
  assert.deepEqual((await call('GET', '/api/profile', null, { token: a.token })).body.profile, { name: '' });
  await call('PUT', '/api/profile', { name: 'Nadine', lastBook: 'JHN', lastChapter: 3, lastVerse: 16, updatedAt: 1000 }, { token: a.token });
  const put = await call('PUT', '/api/profile', { textSize: 'large', theme: 'dark', prefsUpdatedAt: 2000 }, { token: a.token });
  assert.deepEqual(put.body.profile, { name: 'Nadine', lastBook: 'JHN', lastChapter: 3, lastVerse: 16, updatedAt: 1000, textSize: 'large', theme: 'dark', prefsUpdatedAt: 2000 });
  assert.deepEqual((await call('GET', '/api/profile', null, { token: a.token })).body.profile, put.body.profile);
  assert.deepEqual((await call('GET', '/api/profile', null, { token: b.token })).body.profile, { name: '' });
  assert.equal((await call('GET', '/api/profile')).status, 401);
  assert.equal((await call('PUT', '/api/profile', { name: 'x' })).status, 401);
});

test('profile: bad values and unknown fields are refused', async () => {
  const a = await signUp();
  const put = (body) => call('PUT', '/api/profile', body, { token: a.token });
  for (const bad of [{ admin: true }, { name: 'x'.repeat(41) }, { lastBook: 'john' }, { lastChapter: 0 }, { lastChapter: 1.5 }, { lastVerse: 999 }, { textSize: 'huge' }, { theme: 'blue' }, { accent: 'hotpink' }, { updatedAt: 'now' }, { updatedAt: -1 }]) {
    assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
  }
  const far = await put({ updatedAt: clock + 10 * 24 * 3600_000 });
  assert.ok(far.body.profile.updatedAt <= clock + 5 * 60_000 + 1, 'a clock far in the future is capped');
});

test('CORS: only allowed sites may call from a browser', async () => {
  const ok = await call('GET', '/api/health', null, { origin: 'https://pages.example.org' });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://pages.example.org');
  const no = await call('GET', '/api/health', null, { origin: 'https://evil.example.net' });
  assert.equal(no.headers.get('access-control-allow-origin'), null);
  const pre = await call('OPTIONS', '/api/profile', null, { origin: 'https://pages.example.org' });
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get('access-control-allow-headers'), /Authorization/);
});

test('unknown paths and bad bodies get clean errors', async () => {
  assert.equal((await call('GET', '/api/nope')).status, 404);
  const res = await fetch(`${base}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json' });
  assert.equal(res.status, 400);
  const big = await fetch(`${base}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ login: 'x'.repeat(300_000) }) });
  assert.equal(big.status, 413);
});

test('without accounts, signing in says so plainly', async () => {
  const api = createApi({ master: {}, log: { warn() {}, error() {} } });
  const s = createServer((req, res) => api(req, res));
  const url = await listen(s);
  assert.equal((await (await fetch(`${url}/api/health`)).json()).accounts, false);
  const r = await fetch(`${url}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ login: 'a@b.co', pin: '4821' }) });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error.code, 'accounts/off');
  s.close();
});

test('when MasterAPI is unreachable the app gets a clear 502, not a crash', async () => {
  const down = async () => { throw new Error('down'); };
  const accounts = { me: async () => ({ id: 'u1', email: 'a@b.co' }) };
  const api = createApi({ master: { kvGet: down }, accounts, log: { warn() {}, error() {} } });
  const s = createServer((req, res) => api(req, res));
  const url = await listen(s);
  const r = await fetch(`${url}/api/profile`, { headers: { authorization: 'Bearer some-session-token-long-enough' } });
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error.code, 'server/storage-unavailable');
  s.close();
});

test('profile: translation and highlights are saved; bad highlights are refused', async () => {
  const a = await signUp();
  const put = (body) => call('PUT', '/api/profile', body, { token: a.token });
  const ok = await put({ translation: 'KJV', highlights: { 'JHN.3.16': 'yellow', 'PSA.23.1': 'green' }, highlightsUpdatedAt: 5 });
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body.profile.highlights, { 'JHN.3.16': 'yellow', 'PSA.23.1': 'green' });
  for (const bad of [{ highlights: { 'john 3': 'yellow' } }, { highlights: { 'JHN.3.16': 'purple' } }, { highlights: [] }, { translation: '../x' }]) {
    assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
  }
});

test('AI: explains a passage as a stream, and refuses empty requests', async () => {
  const res = await fetch(base + '/api/ai/explain', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind: 'meaning', reference: 'John 3:16', text: 'For God so loved the world', translation: 'BSB' }),
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /event-stream/);
  const events = (await res.text()).split('\n\n').filter(Boolean).map((l) => JSON.parse(l.replace(/^data: /, '')));
  const text = events.filter((e) => e.delta).map((e) => e.delta).join('');
  assert.match(text, /John 3:16/);
  assert.deepEqual(events.at(-1), { done: true });
  const bad = await call('POST', '/api/ai/explain', { kind: 'meaning', reference: 'John 3:16' });
  assert.equal(bad.body.error.code, 'ai/bad-request');
  const noQ = await call('POST', '/api/ai/explain', { kind: 'question', reference: 'John 3:16', text: 'x' });
  assert.equal(noQ.status, 400);
  const odd = await call('POST', '/api/ai/explain', { kind: 'toString', reference: 'John 3:16', text: 'x' });
  assert.equal(odd.status, 400);
});

test('AI: answers the reader’s own question', async () => {
  const res = await fetch(base + '/api/ai/explain', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind: 'question', reference: 'John 3:16', text: 'For God so loved the world', translation: 'BSB', question: 'Who is speaking here?' }),
  });
  assert.equal(res.status, 200);
  const events = (await res.text()).split('\n\n').filter(Boolean).map((l) => JSON.parse(l.replace(/^data: /, '')));
  assert.match(events.filter((e) => e.delta).map((e) => e.delta).join(''), /Who is speaking here\?/);
});

test('AI: receives full chapter context, translates selected text, and caches the global daily choice', async () => {
  const prompts = [];
  const systems = [];
  const storyJson = JSON.stringify({
    title: 'Small Steps Forward',
    story: 'When a path looked too long, Nia chose one manageable step. She rested, asked a friend for help, and kept going. By evening she had reached a place she once thought was far away. Progress did not come from doing everything at once, but from beginning again with patience.',
    guide: ['Choose one small step you can take today.', 'Ask someone you trust for support.', 'Notice the progress you have already made.'],
    reflection: 'What is one kind next step you can take today?',
  });
  const ai = {
    async stream({ prompt, system }) {
      prompts.push(prompt);
      systems.push(system);
      return (async function* () {
        yield prompt.startsWith('Choose the most helpful verse') ? '1' : prompt.startsWith('Create today') ? storyJson : 'A clear explanation.';
      })();
    },
  };
  const api = createApi({
    master: createMasterApi({ url: `http://127.0.0.1:${kvServer.address().port}`, key: 'k' }),
    ai,
    dailyVerses: [{ book: 'JHN', chapter: 3, verse: 16, text: 'For God so loved the world.' }],
    now: () => clock,
    log: { warn() {}, error() {} },
  });
  const server = createServer((req, res) => api(req, res));
  const url = await listen(server);
  try {
    const explainRes = await fetch(`${url}/api/ai/explain`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        kind: 'meaning',
        reference: 'John 3:16',
        text: 'For God so loved the world.',
        context: 'For God so loved the world. The next verse explains that Jesus came to save it.',
        translation: 'Berean Standard Bible',
      }),
    });
    assert.equal(explainRes.status, 200);
    assert.match(prompts[0], /Full chapter for context/);
    assert.match(prompts[0], /The next verse explains/);

    const translateRes = await fetch(`${url}/api/ai/explain`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'translate', reference: 'John 3:16', text: 'For God so loved the world.', translation: 'BSB', targetLanguage: 'French' }),
    });
    assert.equal(translateRes.status, 200);
    assert.match(prompts[1], /Translate this Bible passage into French/);

    const guideRes = await fetch(`${url}/api/ai/explain`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'guide', reference: 'The Bible', text: 'A question about the Bible.', question: 'Create a five-day guide about hope.' }),
    });
    assert.equal(guideRes.status, 200);
    assert.match(prompts[2], /Create a practical five-day Bible reading guide/);
    assert.match(prompts[2], /Create a five-day guide about hope/);
    assert.match(systems[2], /five-day reading guide/);

    const first = await fetch(`${url}/api/verse-of-day`);
    const second = await fetch(`${url}/api/verse-of-day`);
    assert.deepEqual((await first.json()).verse, { book: 'JHN', chapter: 3, verse: 16, text: 'For God so loved the world.' });
    assert.deepEqual((await second.json()).verse, { book: 'JHN', chapter: 3, verse: 16, text: 'For God so loved the world.' });
    assert.equal(prompts.filter((prompt) => prompt.startsWith('Choose the most helpful verse')).length, 1);

    const responses = await Promise.all([fetch(`${url}/api/explore/daily`), fetch(`${url}/api/explore/daily`)]);
    const dailyJson = await responses[0].json();
    assert.equal(responses[0].status, 200);
    assert.equal(responses[1].status, 200);
    assert.deepEqual(await responses[1].json(), dailyJson);
    assert.deepEqual(dailyJson.story.guide, JSON.parse(storyJson).guide);
    const dailyAgain = await fetch(`${url}/api/explore/daily`);
    assert.deepEqual(await dailyAgain.json(), dailyJson);
    assert.equal(prompts.filter((prompt) => prompt.startsWith('Create today')).length, 1);

    const cachedApi = createApi({
      master: createMasterApi({ url: `http://127.0.0.1:${kvServer.address().port}`, key: 'k' }),
      ai: { async stream() { throw new Error('The persisted shared story should be reused'); } },
      now: () => clock,
      log: { warn() {}, error() {} },
    });
    const cachedServer = createServer((req, res) => cachedApi(req, res));
    const cachedUrl = await listen(cachedServer);
    try {
      assert.deepEqual(await (await fetch(`${cachedUrl}/api/explore/daily`)).json(), dailyJson);
    } finally {
      await new Promise((resolve) => cachedServer.close(resolve));
    }

    const previousClock = clock;
    clock += 86_400_000;
    try {
      const nextDay = await fetch(`${url}/api/explore/daily`);
      assert.equal((await nextDay.json()).date, new Date(clock).toISOString().slice(0, 10));
      assert.notEqual(dailyJson.date, new Date(clock).toISOString().slice(0, 10));
      assert.equal(prompts.filter((prompt) => prompt.startsWith('Create today')).length, 2);
    } finally {
      clock = previousClock;
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Explore daily story reports invalid AI output instead of caching an empty result', async () => {
  const api = createApi({
    master: createMasterApi({ url: `http://127.0.0.1:${kvServer.address().port}`, key: 'k' }),
    ai: { async stream() { return (async function* () { yield 'not JSON'; })(); } },
    now: () => clock + 365 * 86_400_000,
    log: { warn() {}, error() {} },
  });
  const server = createServer((req, res) => api(req, res));
  const url = await listen(server);
  try {
    const response = await call('GET', '/api/explore/daily');
    assert.equal(response.status, 502);
    assert.equal(response.body.error.code, 'explore/daily-invalid');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('community: anyone reads, signed-in readers post with their first name, and only they can remove it', async () => {
  const a = await signUp();
  const b = await unnamed();
  await call('PUT', '/api/profile', { name: 'Thandi Mokoena' }, { token: a.token });
  const post = { book: 'JHN', chapter: 3, verses: [17, 16], translation: 'BSB', text: 'For God so loved the world…', note: 'God’s love is for everyone.' };
  assert.equal((await call('POST', '/api/posts', post)).status, 401);
  const made = await call('POST', '/api/posts', post, { token: a.token });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  assert.equal(made.body.post.name, 'Thandi M.', 'others see the first name and last initial');
  assert.deepEqual(made.body.post.verses, [16, 17]);
  const feed = await call('GET', '/api/posts');
  const mine = feed.body.posts.find((p) => p.id === made.body.post.id);
  assert.ok(mine);
  assert.equal(mine.mine, false);
  assert.equal(mine.uid, undefined, 'user ids are not published');
  assert.equal((await call('GET', '/api/posts', null, { token: a.token })).body.posts.find((p) => p.id === made.body.post.id).mine, true);
  assert.equal((await call('DELETE', `/api/posts/${made.body.post.id}`, null, { token: b.token })).status, 403);
  assert.equal((await call('DELETE', `/api/posts/${made.body.post.id}`, null, { token: a.token })).status, 200);
  assert.ok(!(await call('GET', '/api/posts')).body.posts.some((p) => p.id === made.body.post.id));
  for (const bad of [{ ...post, book: 'john' }, { ...post, verses: [] }, { ...post, text: '' }, { ...post, chapter: 0 }]) {
    assert.equal((await call('POST', '/api/posts', bad, { token: b.token })).status, 400, JSON.stringify(bad));
  }
});

test('community: sharing needs a name (typed now or on the profile), and keeps the verse’s look', async () => {
  const a = await unnamed();
  const post = { book: 'PSA', chapter: 23, verses: [1], translation: 'BSB', text: 'The LORD is my shepherd; I shall not want.', note: '' };
  const noName = await call('POST', '/api/posts', post, { token: a.token });
  assert.equal(noName.status, 400);
  assert.equal(noName.body.error.code, 'share/bad-name');
  const made = await call('POST', '/api/posts', { ...post, name: '  Lerato  Dlamini ', style: 'night' }, { token: a.token });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  assert.equal(made.body.post.name, 'Lerato D.');
  assert.equal(made.body.post.style, 'night');
  const odd = await call('POST', '/api/posts', { ...post, name: 'Lerato Dlamini', style: 'neon' }, { token: a.token });
  assert.equal(odd.body.post.style, undefined, 'unknown looks are dropped');
  for (const vulgar of [
    { ...post, note: 'This is fucking awful' },
    { ...post, note: 'This is f.u.c.k' },
  ]) {
    const rejected = await call('POST', '/api/posts', { ...vulgar, name: 'Lerato Dlamini' }, { token: a.token });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.body.error.code, 'share/not-allowed');
  }
  assert.equal((await call('POST', '/api/posts', { ...post, name: 'Bitch' }, { token: a.token })).body.error.code, 'share/bad-name');
  // The Bible's own words are never refused (older translations use words the filter would catch in a note).
  const kjv = await call('POST', '/api/posts', { ...post, text: 'Thou shalt not commit adultery with a whore.', name: 'Lerato Dlamini' }, { token: a.token });
  assert.equal(kjv.status, 200, JSON.stringify(kjv.body));
});

test('plans: anyone reads shared plans; signed-in readers share their own; only they can remove them', async () => {
  const a = await signUp();
  const b = await unnamed();
  const plan = { title: 'Hope in the Psalms', description: 'Three psalms', name: 'Sipho Ndlovu', days: [[{ book: 'PSA', chapter: 23 }], [{ book: 'PSA', chapter: 46 }, { book: 'PSA', chapter: 121, from: 1, to: 4, extra: 'x' }], [{ book: 'MAT', chapter: 5, from: 3 }]] };
  assert.equal((await call('POST', '/api/plans', plan)).status, 401);
  const made = await call('POST', '/api/plans', plan, { token: a.token });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const id = made.body.plan.id;
  assert.equal(made.body.plan.name, 'Sipho N.');
  assert.equal(made.body.plan.dayCount, 3);
  assert.deepEqual(made.body.plan.days[1][1], { book: 'PSA', chapter: 121, from: 1, to: 4 });
  assert.equal(made.body.plan.status, 'pending');
  assert.ok(!(await call('GET', '/api/plans')).body.plans.some((p) => p.id === id), 'waits for review');
  assert.equal((await call('GET', `/api/plans/${id}`)).status, 404, 'others can’t open it before review');
  const admin = await adminToken();
  assert.equal((await call('POST', `/api/admin/plans/${id}`, { decision: 'approve' }, { token: admin })).status, 200);
  const list = await call('GET', '/api/plans');
  const listed = list.body.plans.find((p) => p.id === id);
  assert.ok(listed);
  assert.equal(listed.days, undefined, 'lists carry summaries only');
  assert.equal(listed.uid, undefined, 'user ids are not published');
  assert.equal(listed.mine, false);
  const one = await call('GET', `/api/plans/${id}`, null, { token: a.token });
  assert.equal(one.body.plan.mine, true);
  assert.equal(one.body.plan.days.length, 3);
  assert.equal((await call('GET', '/api/plans/nope')).status, 404);
  assert.equal((await call('GET', '/api/plans/%2e%2e')).status, 404);
  assert.equal((await call('DELETE', `/api/plans/${id}`, null, { token: b.token })).status, 403);
  assert.equal((await call('DELETE', `/api/plans/${id}`, null, { token: a.token })).status, 200);
  assert.equal((await call('GET', `/api/plans/${id}`)).status, 404);
  const bads = [
    { ...plan, title: '' },
    { ...plan, days: [] },
    { ...plan, days: [[{ book: 'XYZ', chapter: 1 }]] },
    { ...plan, days: [[{ book: 'JUD', chapter: 2 }]] },
    { ...plan, days: [[{ book: 'JHN', chapter: 3, from: 5, to: 2 }]] },
    { ...plan, days: [[{ book: 'toString', chapter: 1 }]] },
    { ...plan, days: Array.from({ length: 401 }, () => [{ book: 'JHN', chapter: 1 }]) },
  ];
  for (const bad of bads) assert.equal((await call('POST', '/api/plans', bad, { token: b.token })).status, 400, JSON.stringify(bad).slice(0, 120));
  const nameless = await call('POST', '/api/plans', { ...plan, name: '' }, { token: b.token });
  assert.equal(nameless.body.error.code, 'share/bad-name');
});

test('profile: plan progress is saved and checked', async () => {
  const a = await signUp();
  const plans = { 'john-21': { startedAt: 1000, at: 2000, done: [3, 1, 2, 2] } };
  const put = await call('PUT', '/api/profile', { plans, plansUpdatedAt: 2000 }, { token: a.token });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  assert.deepEqual(put.body.profile.plans, { 'john-21': { startedAt: 1000, at: 2000, done: [1, 2, 3] } });
  for (const bad of [
    { plans: [] },
    { plans: { 'bad id!': { startedAt: 1, done: [] } } },
    { plans: { x: { startedAt: 1, done: [0] } } },
    { plans: { x: { startedAt: 'soon', done: [] } } },
    { plans: { x: { startedAt: 1, done: 'all' } } },
    { plans: Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`p${i}`, { startedAt: 1, done: [] }])) },
  ]) {
    assert.equal((await call('PUT', '/api/profile', bad, { token: a.token })).status, 400, JSON.stringify(bad).slice(0, 80));
  }
});

test('community: fake names and vulgar words are refused; a thought about a whole chapter is allowed', async () => {
  const a = await signUp();
  const post = { book: 'PSA', chapter: 23, verses: [1], translation: 'BSB', text: 'The LORD is my shepherd.', note: '' };
  for (const name of ['Thandi', 'Admin Team', 'Sipho99 Dlamini', 'Fuck You']) {
    const r = await call('POST', '/api/posts', { ...post, name }, { token: a.token });
    assert.equal(r.body.error?.code, 'share/bad-name', name);
  }
  const rude = await call('POST', '/api/posts', { ...post, name: 'Thandi Mokoena', note: 'this is sh1t' }, { token: a.token });
  assert.equal(rude.body.error.code, 'share/not-allowed');
  const emptyChapter = await call('POST', '/api/posts', { book: 'PSA', chapter: 23, verses: [], translation: 'BSB', name: 'Thandi Mokoena', note: '' }, { token: a.token });
  assert.equal(emptyChapter.status, 400);
  const chapter = await call('POST', '/api/posts', { book: 'PSA', chapter: 23, verses: [], translation: 'BSB', name: 'Thandi Mokoena', note: 'God leads me even in dark valleys.' }, { token: a.token });
  assert.equal(chapter.status, 200, JSON.stringify(chapter.body));
  assert.deepEqual(chapter.body.post.verses, []);
  assert.equal(chapter.body.post.text, '');
  const one = await call('GET', `/api/posts/${chapter.body.post.id}`);
  assert.equal(one.body.post.note, 'God leads me even in dark valleys.');
  assert.equal((await call('GET', '/api/posts/nope')).status, 404);
});

test('community: anyone can like a post once (by account or reader id), and unlike it', async () => {
  const a = await signUp();
  const made = await call('POST', '/api/posts', { book: 'JHN', chapter: 3, verses: [16], translation: 'BSB', text: 'For God so loved the world', note: '', name: 'Thandi Mokoena' }, { token: a.token });
  const id = made.body.post.id;
  assert.equal(made.body.post.likes, 0);
  const reader = { headers: { 'x-reader-id': 'reader-aaaaaaaaaaaaaaaa' } };
  assert.equal((await call('POST', `/api/posts/${id}/like`, { liked: true })).status, 400, 'someone with no reader id');
  assert.deepEqual((await call('POST', `/api/posts/${id}/like`, { liked: true }, reader)).body, { likes: 1, liked: true });
  assert.deepEqual((await call('POST', `/api/posts/${id}/like`, { liked: true }, reader)).body, { likes: 1, liked: true }, 'liking twice counts once');
  assert.deepEqual((await call('POST', `/api/posts/${id}/like`, { liked: true }, { token: a.token })).body, { likes: 2, liked: true });
  const feed = await call('GET', '/api/posts', null, reader);
  const p = feed.body.posts.find((x) => x.id === id);
  assert.equal(p.likes, 2);
  assert.equal(p.liked, true);
  assert.deepEqual((await call('POST', `/api/posts/${id}/like`, { liked: false }, reader)).body, { likes: 1, liked: false });
  assert.equal((await call('POST', '/api/posts/nope/like', { liked: true }, reader)).status, 404);
});

test('chapter guides: written by the AI once and served to everyone after; unknown chapters are 404', async () => {
  const r = await call('GET', '/api/guide?book=PSA&chapter=23');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.guide.summary);
  assert.equal(r.body.guide.book, 'PSA');
  assert.match(r.headers.get('cache-control'), /max-age/);
  const again = await call('GET', '/api/guide?book=PSA&chapter=23');
  assert.equal(again.body.guide.createdAt, r.body.guide.createdAt);
  assert.equal((await call('GET', '/api/guide?book=PSA&chapter=200')).status, 404);
  assert.equal((await call('GET', '/api/guide?book=XYZ&chapter=1')).status, 404);
});

test('presence: counts readers of the same book', async () => {
  const beat = (id, book) => call('POST', '/api/presence', { id, book });
  assert.equal((await beat('reader-one-aaaaaaaaaaaa', 'EXO')).body.count, 1);
  assert.equal((await beat('reader-two-aaaaaaaaaaaa', 'EXO')).body.count, 2);
  assert.equal((await beat('reader-two-aaaaaaaaaaaa', null)).body.count, 0);
  assert.equal((await beat('reader-one-aaaaaaaaaaaa', 'EXO')).body.count, 1);
  assert.equal((await beat('short', 'EXO')).status, 400);
});

test('plan reviews: readers’ plans wait for an admin, who approves or declines them with a reason', async () => {
  const a = await signUp();
  const b = await signUp();
  const admin = await adminToken();
  const plan = { title: 'Courage', description: 'Five days of courage', name: 'Ayanda Khumalo', days: [[{ book: 'JOS', chapter: 1 }], [{ book: 'PSA', chapter: 27 }]], dayTitles: ['Be strong', ''], illustration: 'david' };
  const made = (await call('POST', '/api/plans', plan, { token: a.token })).body.plan;
  assert.equal(made.status, 'pending');
  assert.deepEqual(made.dayTitles, ['Be strong', '']);
  assert.equal(made.illustration, 'david');
  assert.equal((await call('POST', '/api/plans', { ...plan, dayTitles: ['a', 'b', 'c'] }, { token: a.token })).status, 400, 'more titles than days');
  assert.equal((await call('POST', '/api/plans', { ...plan, illustration: '../x' }, { token: a.token })).body.plan.illustration, undefined);

  // Only admins see the queue and decide.
  assert.equal((await call('GET', '/api/me', null, { token: b.token })).body.admin, false);
  const status = (await call('GET', '/api/me', null, { token: admin })).body;
  assert.equal(status.admin, true);
  assert.ok(status.pending >= 1);
  assert.equal((await call('GET', '/api/admin/plans', null, { token: b.token })).status, 403);
  assert.equal((await call('POST', `/api/admin/plans/${made.id}`, { decision: 'approve' }, { token: b.token })).status, 403);
  const queue = (await call('GET', '/api/admin/plans', null, { token: admin })).body.plans;
  const queued = queue.find((p) => p.id === made.id);
  assert.ok(queued);
  assert.equal(queued.days.length, 2, 'the admin sees every day before deciding');

  // The author sees it while it waits; nobody else does.
  assert.equal((await call('GET', `/api/plans/${made.id}`, null, { token: a.token })).body.plan.status, 'pending');
  assert.equal((await call('GET', `/api/plans/${made.id}`, null, { token: b.token })).status, 404);

  const declined = await call('POST', `/api/admin/plans/${made.id}`, { decision: 'reject', reason: 'Please add a description of each day' }, { token: admin });
  assert.equal(declined.body.plan.status, 'rejected');
  const mine = (await call('GET', '/api/plans/mine', null, { token: a.token })).body.plans.find((p) => p.id === made.id);
  assert.equal(mine.status, 'rejected');
  assert.equal(mine.reason, 'Please add a description of each day');
  assert.ok(!(await call('GET', '/api/admin/plans', null, { token: admin })).body.plans.some((p) => p.id === made.id), 'out of the queue');
  assert.ok(!(await call('GET', '/api/plans')).body.plans.some((p) => p.id === made.id));

  // Changing their mind later is fine.
  await call('POST', `/api/admin/plans/${made.id}`, { decision: 'approve' }, { token: admin });
  assert.equal((await call('GET', '/api/plans')).body.plans[0].id, made.id, 'newly approved plans come first');
  assert.equal((await call('GET', `/api/plans/${made.id}`, null, { token: b.token })).body.plan.status, undefined, 'others don’t see review details');

  // An admin's own plan goes up at once, and an admin can remove anyone's plan.
  const own = (await call('POST', '/api/plans', { ...plan, name: 'Grace Mokoena' }, { token: admin })).body.plan;
  assert.equal(own.status, 'approved');
  assert.ok((await call('GET', '/api/plans')).body.plans.some((p) => p.id === own.id));
  assert.equal((await call('DELETE', `/api/plans/${made.id}`, null, { token: admin })).status, 200);
  assert.ok(!(await call('GET', '/api/plans')).body.plans.some((p) => p.id === made.id));
});

test('plan reviews: plans shared before reviews existed stay up', async () => {
  const m = createMockMasterApi({ key: 'k2' });
  const url = await listen(m.server);
  m.collections.set('bible_plans', new Map([['old1', { id: 'old1', uid: 'u1', name: 'Old R.', title: 'Older plan', days: [[{ book: 'JHN', chapter: 1 }]], createdAt: 5 }]]));
  const api2 = createApi({ master: createMasterApi({ url, key: 'k2' }), log: { warn() {}, error() {} } });
  const s2 = createServer(async (req, res) => {
    if (!(await api2(req, res))) res.writeHead(404).end();
  });
  const b2 = await listen(s2);
  try {
    const r = await (await fetch(`${b2}/api/plans`)).json();
    assert.deepEqual(r.plans.map((p) => p.id), ['old1']);
  } finally {
    s2.close();
    m.server.close();
  }
});

test('social: comments, saves, follows, profiles and the following feed', async () => {
  const a = await signUp();
  const b = await unnamed();
  const reader = { 'x-reader-id': 'reader-abcdefghijklmnop' };
  const post = { book: 'PSA', chapter: 46, verses: [10], translation: 'BSB', text: 'Be still, and know that I am God.', note: 'My verse this week.', name: 'Naledi Sithole', style: 'sage' };
  const made = (await call('POST', '/api/posts', post, { token: a.token })).body.post;
  assert.match(made.author, /^[a-f0-9]{20}$/);
  assert.equal(made.uid, undefined);
  assert.equal((await call('GET', '/api/me', null, { token: a.token })).body.author, made.author);

  // Comments: anyone reads, signed-in readers with a name write; vulgar ones are refused.
  assert.equal((await call('POST', `/api/posts/${made.id}/comments`, { text: 'Amen' })).status, 401);
  assert.equal((await call('POST', `/api/posts/${made.id}/comments`, { text: 'Amen' }, { token: b.token })).body.error.code, 'share/bad-name');
  assert.equal((await call('POST', `/api/posts/${made.id}/comments`, { text: 'this is shit', name: 'Sipho Ndlovu' }, { token: b.token })).body.error.code, 'share/not-allowed');
  const c = await call('POST', `/api/posts/${made.id}/comments`, { text: '  Needed this today. ', name: 'Sipho Ndlovu' }, { token: b.token });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.equal(c.body.comment.text, 'Needed this today.');
  assert.equal(c.body.comment.name, 'Sipho N.');
  assert.equal(c.body.count, 1);
  const list = (await call('GET', `/api/posts/${made.id}/comments`)).body.comments;
  assert.equal(list.length, 1);
  assert.equal(list[0].mine, false);
  assert.equal((await call('GET', `/api/posts/${made.id}`)).body.post.comments, 1);
  // The post's author may remove comments on it; strangers may not.
  const other = await signUp();
  assert.equal((await call('DELETE', `/api/posts/${made.id}/comments/${c.body.comment.id}`, null, { token: other.token })).status, 403);
  assert.equal((await call('GET', `/api/posts/${made.id}/comments`, null, { token: a.token })).body.comments[0].canRemove, true);
  assert.equal((await call('DELETE', `/api/posts/${made.id}/comments/${c.body.comment.id}`, null, { token: a.token })).body.count, 0);

  // Saves belong to the reader (a browser id works too) and make their own feed.
  assert.equal((await call('POST', `/api/posts/${made.id}/save`, { saved: true }, { headers: reader })).body.saved, true);
  const saved = (await call('GET', '/api/posts?feed=saved', null, { headers: reader })).body.posts;
  assert.deepEqual(saved.map((p) => p.id), [made.id]);
  assert.equal(saved[0].saved, true);
  await call('POST', `/api/posts/${made.id}/save`, { saved: false }, { headers: reader });
  assert.equal((await call('GET', '/api/posts?feed=saved', null, { headers: reader })).body.posts.length, 0);

  // Profiles and follows.
  const profile = (await call('GET', `/api/users/${made.author}`, null, { headers: reader })).body;
  assert.equal(profile.profile.name, 'Naledi S.');
  assert.equal(profile.profile.posts, 1);
  assert.equal(profile.profile.followed, false);
  assert.deepEqual(profile.posts.map((p) => p.id), [made.id]);
  assert.equal((await call('GET', '/api/users/0000000000aaaaaaaaaa')).status, 404);
  assert.equal((await call('POST', `/api/users/${made.author}/follow`, { follow: true }, { token: a.token })).body.error.code, 'follow/self');
  const f = await call('POST', `/api/users/${made.author}/follow`, { follow: true }, { headers: reader });
  assert.deepEqual(f.body, { followed: true, followers: 1 });
  assert.equal((await call('POST', `/api/users/${made.author}/follow`, { follow: true }, { headers: reader })).body.followers, 1, 'following twice counts once');
  const feed = (await call('GET', '/api/posts?feed=following', null, { headers: reader })).body.posts;
  assert.deepEqual(feed.map((p) => p.id), [made.id]);
  assert.equal((await call('GET', '/api/posts?feed=following', null, { token: b.token })).body.posts.length, 0);

  // A bio shows on the profile; a rude one is refused.
  assert.equal((await call('PUT', '/api/profile', { bio: 'Learning to be still.' }, { token: a.token })).status, 200);
  assert.equal((await call('GET', `/api/users/${made.author}`)).body.profile.bio, 'Learning to be still.');
  assert.equal((await call('PUT', '/api/profile', { bio: 'shit happens' }, { token: a.token })).status, 400);

  // Admins can remove any post.
  assert.equal((await call('DELETE', `/api/posts/${made.id}`, null, { token: await adminToken() })).status, 200);
  assert.equal((await call('GET', `/api/users/${made.author}`)).body.profile.posts, 0);
});

test('communities: start one like a church, join, post words or verses, and the founder looks after it', async () => {
  const pastor = await unnamed();
  const member = await signUp();
  const stranger = await signUp();
  const reader = { 'x-reader-id': 'reader-groups-abcdefghij' };
  assert.equal((await call('POST', '/api/groups', { title: 'Grace Church Soweto' })).status, 401);
  assert.equal((await call('POST', '/api/groups', { title: 'Grace Church Soweto' }, { token: pastor.token })).body.error.code, 'share/bad-name');
  assert.equal((await call('POST', '/api/groups', { title: 'Hi', name: 'Themba Nkosi' }, { token: pastor.token })).status, 400);
  const made = await call('POST', '/api/groups', { title: 'Grace Church Soweto', description: 'Sunday 9am. Everyone welcome.', style: 'sage', name: 'Themba Nkosi' }, { token: pastor.token });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const g = made.body.group;
  assert.equal(g.members, 1, 'the founder is the first member');
  assert.equal(g.mine, true);
  assert.equal(g.ownerName, 'Themba N.');
  assert.equal(g.status, 'pending', 'a new community waits for the admin');
  assert.equal((await call('POST', `/api/admin/groups/${g.id}`, { decision: 'approve' }, { token: await adminToken() })).status, 200);
  assert.ok((await call('GET', '/api/groups')).body.groups.some((x) => x.id === g.id));

  // Anyone can join (no account needed); posting needs an account and a name, and makes you a member.
  assert.deepEqual((await call('POST', `/api/groups/${g.id}/join`, { join: true }, { headers: reader })).body, { joined: true, members: 2 });
  assert.ok((await call('GET', '/api/groups?mine=1', null, { headers: reader })).body.groups.some((x) => x.id === g.id));
  const words = await call('POST', `/api/groups/${g.id}/posts`, { note: 'Prayer meeting moved to Thursday this week.', name: 'Themba Nkosi' }, { token: pastor.token });
  assert.equal(words.status, 200, JSON.stringify(words.body));
  assert.deepEqual(words.body.post.verses, []);
  assert.equal(words.body.post.group, g.id);
  assert.equal((await call('POST', `/api/groups/${g.id}/posts`, { note: '' }, { token: member.token })).status, 400);
  const verse = await call('POST', `/api/groups/${g.id}/posts`, { book: 'HEB', chapter: 10, verses: [25], translation: 'BSB', text: 'Let us not neglect meeting together…', note: 'See you Sunday!', name: 'Palesa Mahlangu' }, { token: member.token });
  assert.equal(verse.status, 200, JSON.stringify(verse.body));
  assert.equal((await call('POST', `/api/groups/${g.id}/posts`, { note: 'you are all shit', name: 'Palesa Mahlangu' }, { token: member.token })).body.error.code, 'share/not-allowed');

  const page = (await call('GET', `/api/groups/${g.id}`, null, { token: stranger.token })).body;
  assert.equal(page.group.members, 3);
  assert.equal(page.group.posts, 2);
  assert.deepEqual(page.posts.map((p) => p.id), [verse.body.post.id, words.body.post.id]);
  assert.equal(page.posts[0].canRemove, false);
  assert.ok(!(await call('GET', '/api/posts')).body.posts.some((p) => p.group), 'community posts stay in their community');

  // Likes and comments work on community posts too.
  assert.equal((await call('POST', `/api/posts/${verse.body.post.id}/like`, { liked: true }, { headers: reader })).body.likes, 1);
  assert.equal((await call('POST', `/api/posts/${words.body.post.id}/comments`, { text: 'Thanks pastor', name: 'Palesa Mahlangu' }, { token: member.token })).status, 200);

  // The founder can remove any post in it; others only their own.
  assert.equal((await call('DELETE', `/api/posts/${words.body.post.id}`, null, { token: stranger.token })).status, 403);
  assert.equal((await call('DELETE', `/api/posts/${verse.body.post.id}`, null, { token: pastor.token })).status, 200);
  assert.equal((await call('GET', `/api/groups/${g.id}`)).body.group.posts, 1);
  assert.equal((await call('DELETE', `/api/groups/${g.id}`, null, { token: member.token })).status, 403);
  assert.equal((await call('DELETE', `/api/groups/${g.id}`, null, { token: pastor.token })).status, 200);
  assert.equal((await call('GET', `/api/groups/${g.id}`)).status, 404);
});

test('isCloudflare knows Cloudflare addresses', async () => {
  const { isCloudflare } = await import('./api.mjs');
  assert.equal(isCloudflare('172.70.1.2'), true);
  assert.equal(isCloudflare('::ffff:104.23.9.9'), true);
  assert.equal(isCloudflare('2606:4700:10::1'), true);
  assert.equal(isCloudflare('8.8.8.8'), false);
  assert.equal(isCloudflare('41.13.5.6'), false);
});

test('verification: only verified readers post to the board, and the admin decides', async () => {
  const a = await signUp(undefined, '4821', { verify: false });
  const post = { book: 'PSA', chapter: 23, verses: [1], translation: 'BSB', text: 'The LORD is my shepherd; I shall not want.', note: '' };
  assert.equal((await call('GET', '/api/me', null, { token: a.token })).body.verify, 'none');
  const refused = await call('POST', '/api/posts', post, { token: a.token });
  assert.equal(refused.status, 403);
  assert.equal(refused.body.error.code, 'post/not-verified');
  assert.equal((await call('GET', '/api/admin/verify', null, { token: a.token })).status, 403, 'only admins see requests');
  await verify(a);
  assert.equal((await call('GET', '/api/me', null, { token: a.token })).body.verify, 'verified');
  assert.equal((await call('POST', '/api/posts', post, { token: a.token })).status, 200);
});

test('communities wait for the admin before anyone else can see, join or post', async () => {
  const a = await signUp(undefined, '4821', { verify: false });
  const b = await signUp();
  const made = await call('POST', '/api/groups', { title: 'Grace Church Soweto', description: 'Sunday family' }, { token: a.token });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const id = made.body.group.id;
  assert.equal(made.body.group.status, 'pending');
  assert.ok(!(await call('GET', '/api/groups')).body.groups.some((g) => g.id === id), 'hidden from the list');
  assert.equal((await call('GET', `/api/groups/${id}`, null, { token: b.token })).status, 404);
  assert.equal((await call('GET', `/api/groups/${id}`, null, { token: a.token })).status, 200, 'the founder can see it');
  const note = { note: 'Welcome everyone' };
  assert.equal((await call('POST', `/api/groups/${id}/posts`, note, { token: a.token })).status, 404, 'no posts until approved');
  const waiting = await call('GET', '/api/admin/groups', null, { token: await adminToken() });
  assert.ok(waiting.body.groups.some((g) => g.id === id));
  assert.equal((await call('POST', `/api/admin/groups/${id}`, { decision: 'approve' }, { token: await adminToken() })).status, 200);
  assert.ok((await call('GET', '/api/groups')).body.groups.some((g) => g.id === id), 'listed once approved');
  assert.equal((await call('POST', `/api/groups/${id}/posts`, note, { token: a.token })).status, 200, 'members post and it appears');
});

test('one bookmark is kept on the profile, and checked', async () => {
  const a = await signUp();
  const put = (bookmark) => call('PUT', '/api/profile', { bookmark, prefsUpdatedAt: Date.now() }, { token: a.token });
  assert.equal((await put('JHN.3.16')).status, 200);
  assert.equal((await call('GET', '/api/profile', null, { token: a.token })).body.profile.bookmark, 'JHN.3.16');
  assert.equal((await put('PSA.23')).body.profile.bookmark, 'PSA.23', 'a new bookmark replaces the old one');
  assert.equal((await put('')).status, 200);
  for (const bad of ['john 3', 'JHN.3.16.2', 5]) assert.equal((await put(bad)).status, 400, String(bad));
});
