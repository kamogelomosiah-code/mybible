import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createApi } from './api.mjs';
import { createMasterApi } from './masterapi.mjs';
import { createMockMasterApi } from './mockMasterApi.mjs';

let mock, kvServer, site, base, clock, translatedInputs, translationFailure;

const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));

before(async () => {
  mock = createMockMasterApi({ key: 'k' });
  kvServer = mock.server;
  const kvUrl = await listen(kvServer);
  clock = Date.now();
  const master = createMasterApi({ url: kvUrl, key: 'k', resetPath: '/auth/reset-password' });
  const bibleText = (b, c) => (b === 'PSA' && c === 23 ? ['The LORD is my shepherd; I shall not want.', 'He makes me lie down in green pastures.'] : null);
  const verifyGoogleToken = async (credential) => {
    if (credential === 'valid-google-credential') {
      return { sub: 'google-sub-123', email: 'google@example.com', email_verified: true, name: 'Google Reader' };
    }
    if (credential === 'unverified-google-credential') {
      return { sub: 'google-sub-123', email: 'google@example.com', email_verified: false, name: 'Google Reader' };
    }
    throw Object.assign(new Error('Invalid Google token'), { code: 'google/invalid-token' });
  };
  translatedInputs = [];
  const translator = {
    getTargetLanguages: async () => [{ code: 'AF', name: 'Afrikaans' }, { code: 'EN-US', name: 'English (American)' }],
    translateText: async (text, source, target) => {
      translatedInputs.push({ text, source, target });
      if (translationFailure) throw translationFailure;
      return { text: `translated: ${text}` };
    },
  };
  const api = createApi({
    master,
    bibleText,
    verifyGoogleToken,
    translator,
    allowedOrigins: ['https://pages.example.org'],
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

let n = 0;
const fresh = () => `reader${++n}@example.com`;
const signUp = async (email = fresh(), password = 'correct horse') => {
  const r = await call('POST', '/api/auth/signup', { email, password });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return { email, password, token: r.body.token, uid: r.body.user.uid };
};
test('health says accounts and Google sign-in are on and whether password reset works', async () => {
  assert.deepEqual((await call('GET', '/api/health')).body, { ok: true, accounts: true, email: true, googleAuth: true, ai: true, community: true, plans: true, guides: true, presence: true, likes: true, deeplTranslation: true });
});

test('page translation lists only requested languages DeepL supports and translates only submitted chapter text', async () => {
  const options = await call('GET', '/api/translation/languages');
  assert.equal(options.status, 200);
  assert.deepEqual(options.body.languages.map(({ id, name }) => ({ id, name })), [
    { id: 'af', name: 'Afrikaans' },
    { id: 'en', name: 'English' },
  ]);
  assert.deepEqual(options.body.unsupported, ['isiZulu', 'isiXhosa', 'Sepedi', 'Setswana', 'Sesotho']);

  const result = await call('POST', '/api/translation/page', { text: 'Only this chapter', language: 'af' });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { translation: 'translated: Only this chapter', language: 'af' });
  assert.deepEqual(translatedInputs.at(-1), { text: 'Only this chapter', source: null, target: 'AF' });
});

test('page translation rejects unsupported languages and oversized text before calling DeepL', async () => {
  const count = translatedInputs.length;
  assert.equal((await call('POST', '/api/translation/page', { text: 'Bible text', language: 'zu' })).body.error.code, 'translation/unsupported-language');
  assert.equal((await call('POST', '/api/translation/page', { text: 'x'.repeat(30_001), language: 'af' })).body.error.code, 'translation/invalid-text');
  assert.equal(translatedInputs.length, count);
});

test('page translation reports DeepL quota errors clearly', async () => {
  translationFailure = Object.assign(new Error('Quota exhausted'), { httpStatusCode: 456 });
  const result = await call('POST', '/api/translation/page', { text: 'Bible text', language: 'af' });
  translationFailure = null;
  assert.equal(result.status, 503);
  assert.equal(result.body.error.code, 'translation/quota-reached');
});

test('DeepL translation works without MasterAPI and allows the configured static-site origin', async (t) => {
  const api = createApi({
    translator: {
      getTargetLanguages: async () => [{ code: 'AF', name: 'Afrikaans' }],
      translateText: async (text) => ({ text: `translated: ${text}` }),
    },
    allowedOrigins: ['https://pages.example.org'],
  });
  const standalone = createServer(async (req, res) => {
    if (!(await api(req, res))) res.writeHead(404).end();
  });
  const standaloneBase = await listen(standalone);
  t.after(() => standalone.close());

  const health = await fetch(`${standaloneBase}/api/health`).then((res) => res.json());
  assert.equal(health.accounts, false);
  assert.equal(health.deeplTranslation, true);
  const languages = await fetch(`${standaloneBase}/api/translation/languages`, { headers: { origin: 'https://pages.example.org' } });
  assert.equal(languages.headers.get('access-control-allow-origin'), 'https://pages.example.org');
  assert.deepEqual((await languages.json()).languages.map(({ id }) => id), ['af']);
});

test('Google ID tokens create persistent app sessions which authorize profiles and can be signed out', async () => {
  const login = await call('POST', '/api/auth/google', { credential: 'valid-google-credential' });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  assert.equal(login.body.user.email, 'google@example.com');
  assert.match(login.body.user.uid, /^google_/);
  assert.equal(login.body.user.name, 'Google Reader');
  const me = await call('GET', '/api/auth/me', null, { token: login.body.token });
  assert.deepEqual(me.body.user, login.body.user);
  const profile = await call('PUT', '/api/profile', { name: 'Google Reader' }, { token: login.body.token });
  assert.equal(profile.status, 200);
  const again = await call('POST', '/api/auth/google', { credential: 'valid-google-credential' });
  assert.equal(again.body.user.uid, login.body.user.uid);
  assert.equal((await call('POST', '/api/auth/signout', null, { token: login.body.token })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', null, { token: login.body.token })).status, 401);
});

test('Google auth rejects invalid credentials and unverified email claims', async () => {
  assert.equal((await call('POST', '/api/auth/google', { credential: 'invalid-google-credential' })).status, 401);
  assert.equal((await call('POST', '/api/auth/google', { credential: 'unverified-google-credential' })).body.error.code, 'auth/unverified-google-account');
  assert.equal((await call('POST', '/api/auth/google', { credential: 'short' })).status, 400);
});

test('sign up returns a session; the password itself is never stored by this app', async () => {
  const a = await signUp('Nadine@Example.com', 'my long password');
  assert.ok(a.token);
  assert.ok(![...mock.store.values()].some((v) => JSON.stringify(v).includes('my long password')));
  const me = await call('GET', '/api/auth/me', null, { token: a.token });
  assert.deepEqual(me.body.user, { uid: a.uid, email: 'nadine@example.com' });
});

test('sign up refuses bad input with the codes the app understands', async () => {
  const dup = await signUp();
  assert.equal((await call('POST', '/api/auth/signup', { email: dup.email.toUpperCase(), password: 'another one 1' })).body.error.code, 'auth/email-already-in-use');
  assert.equal((await call('POST', '/api/auth/signup', { email: fresh(), password: 'short' })).body.error.code, 'auth/weak-password');
  assert.equal((await call('POST', '/api/auth/signup', { email: 'nope', password: 'long enough 1' })).body.error.code, 'auth/invalid-email');
  assert.equal((await call('POST', '/api/auth/signup', { email: fresh() })).status, 400);
});

test('sign in works, and a wrong password or unknown email gets the same answer', async () => {
  const a = await signUp();
  const ok = await call('POST', '/api/auth/signin', { email: a.email, password: a.password });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.uid, a.uid);
  const wrong = await call('POST', '/api/auth/signin', { email: a.email, password: 'wrong password' });
  const unknown = await call('POST', '/api/auth/signin', { email: fresh(), password: 'whatever it is' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
  assert.equal(wrong.body.error.code, 'auth/invalid-credential');
});

test('a missing or made-up token is refused', async () => {
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
  assert.equal((await call('GET', '/api/auth/me', null, { token: 'tok_made_up' })).status, 401);
});

test('profile: starts empty, merges updates, and belongs to one user', async () => {
  const a = await signUp();
  const b = await signUp();
  assert.deepEqual((await call('GET', '/api/profile', null, { token: a.token })).body.profile, {});
  await call('PUT', '/api/profile', { name: 'Nadine', lastBook: 'JHN', lastChapter: 3, lastVerse: 16, updatedAt: 1000 }, { token: a.token });
  const put = await call('PUT', '/api/profile', { textSize: 'large', theme: 'dark', accentTheme: 'ocean', prefsUpdatedAt: 2000 }, { token: a.token });
  assert.deepEqual(put.body.profile, { name: 'Nadine', lastBook: 'JHN', lastChapter: 3, lastVerse: 16, updatedAt: 1000, textSize: 'large', theme: 'dark', accentTheme: 'ocean', prefsUpdatedAt: 2000 });
  assert.deepEqual((await call('GET', '/api/profile', null, { token: a.token })).body.profile, put.body.profile);
  assert.deepEqual((await call('GET', '/api/profile', null, { token: b.token })).body.profile, {});
  assert.equal((await call('GET', '/api/profile')).status, 401);
  assert.equal((await call('PUT', '/api/profile', { name: 'x' })).status, 401);
});

test('profile: bad values and unknown fields are refused', async () => {
  const a = await signUp();
  const put = (body) => call('PUT', '/api/profile', body, { token: a.token });
  for (const bad of [{ admin: true }, { name: 'x'.repeat(41) }, { lastBook: 'john' }, { lastChapter: 0 }, { lastChapter: 1.5 }, { lastVerse: 999 }, { textSize: 'huge' }, { theme: 'blue' }, { accentTheme: 'neon' }, { updatedAt: 'now' }, { updatedAt: -1 }]) {
    assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
  }
  const far = await put({ updatedAt: clock + 10 * 24 * 3600_000 });
  assert.ok(far.body.profile.updatedAt <= clock + 5 * 60_000 + 1, 'a clock far in the future is capped');
});

test('forgot password: emailed code sets a new password and signs in; wrong codes are refused', async () => {
  const a = await signUp();
  assert.equal((await call('POST', '/api/auth/reset', { email: a.email })).status, 200);
  const code = mock.codes.get(a.email);
  const bad = await call('POST', '/api/auth/reset/confirm', { email: a.email, code: code === '111111' ? '222222' : '111111', password: 'brand new pass' });
  assert.equal(bad.body.error.code, 'auth/invalid-action-code');
  assert.equal((await call('POST', '/api/auth/reset/confirm', { email: a.email, code, password: 'short' })).body.error.code, 'auth/weak-password');
  const ok = await call('POST', '/api/auth/reset/confirm', { email: a.email, code, password: 'brand new pass' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.email, a.email);
  assert.equal((await call('POST', '/api/auth/signin', { email: a.email, password: a.password })).status, 401);
  assert.equal((await call('POST', '/api/auth/signin', { email: a.email, password: 'brand new pass' })).status, 200);
});

test('forgot password: guessing codes is slowed down', async () => {
  const a = await signUp();
  await call('POST', '/api/auth/reset', { email: a.email });
  let last;
  for (let i = 0; i < 7; i++) last = await call('POST', '/api/auth/reset/confirm', { email: a.email, code: '000000', password: 'brand new pass' });
  assert.equal(last.status, 429);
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

test('too many wrong passwords in a row are slowed down', async () => {
  const a = await signUp();
  let last;
  for (let i = 0; i < 9; i++) last = await call('POST', '/api/auth/signin', { email: a.email, password: `wrong guess ${i}` });
  assert.equal(last.status, 429);
  assert.equal(last.body.error.code, 'auth/too-many-requests');
});

test('unknown paths and bad bodies get clean errors', async () => {
  assert.equal((await call('GET', '/api/nope')).status, 404);
  const res = await fetch(`${base}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json' });
  assert.equal(res.status, 400);
  const big = await fetch(`${base}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'x'.repeat(300_000) }) });
  assert.equal(big.status, 413);
});

test('when MasterAPI is unreachable the app gets a clear 502, not a crash', async () => {
  const down = async () => { throw new Error('down'); };
  const api = createApi({ master: { canResetPassword: false, login: down, me: down, kvGet: down }, log: { warn() {}, error() {} } });
  const s = createServer((req, res) => api(req, res));
  const url = await listen(s);
  const r = await fetch(`${url}/api/auth/signin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'password 123' }) });
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error.code, 'server/storage-unavailable');
  s.close();
});

test('profile: translation and highlights are saved; bad highlights are refused', async () => {
  const a = await signUp();
  const put = (body) => call('PUT', '/api/profile', body, { token: a.token });
  const ok = await put({ translation: 'KJV', accentTheme: 'forest', highlights: { 'JHN.3.16': 'yellow', 'PSA.23.1': 'green' }, highlightsUpdatedAt: 5 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.profile.accentTheme, 'forest');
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

test('AI: receives full chapter context and translates selected text', async () => {
  const prompts = [];
  const ai = {
    async stream({ prompt }) {
      prompts.push(prompt);
      return (async function* () {
        yield 'A clear explanation.';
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

  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('daily verse stays the same during a UTC day and advances to a unique scheduled verse', async () => {
  let time = Date.parse('2026-03-01T23:59:00Z');
  const verses = [
    { book: 'JHN', chapter: 3, verse: 16, text: 'For God so loved the world.' },
    { book: 'PSA', chapter: 23, verse: 1, text: 'The LORD is my shepherd.' },
  ];
  const master = createMasterApi({ url: `http://127.0.0.1:${kvServer.address().port}`, key: 'k' });
  const api = createApi({ master, dailyVerses: verses, now: () => time, log: { warn() {}, error() {} } });
  const server = createServer((req, res) => api(req, res));
  const url = await listen(server);
  try {
    const first = await (await fetch(`${url}/api/verse-of-day`)).json();
    const sameDay = await (await fetch(`${url}/api/verse-of-day`)).json();
    time += 60_000;
    const nextDay = await (await fetch(`${url}/api/verse-of-day`)).json();
    assert.deepEqual(first.verse, sameDay.verse);
    assert.notDeepEqual(first.verse, nextDay.verse);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('community: anyone reads, signed-in readers post with their first name, and only they can remove it', async () => {
  const a = await signUp();
  const b = await signUp();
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
  const a = await signUp();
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
    { ...post, name: 'Bitch' },
  ]) {
    const rejected = await call('POST', '/api/posts', { ...vulgar, name: vulgar.name || 'Lerato' }, { token: a.token });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.body.error.code, 'community/vulgarity');
  }
});

test('plans: anyone reads shared plans; signed-in readers share their own; only they can remove them', async () => {
  const a = await signUp();
  const b = await signUp();
  const plan = { title: 'Hope in the Psalms', description: 'Three psalms', name: 'Sipho Ndlovu', days: [[{ book: 'PSA', chapter: 23 }], [{ book: 'PSA', chapter: 46 }, { book: 'PSA', chapter: 121, from: 1, to: 4, extra: 'x' }], [{ book: 'MAT', chapter: 5, from: 3 }]] };
  assert.equal((await call('POST', '/api/plans', plan)).status, 401);
  const made = await call('POST', '/api/plans', plan, { token: a.token });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const id = made.body.plan.id;
  assert.equal(made.body.plan.name, 'Sipho N.');
  assert.equal(made.body.plan.dayCount, 3);
  assert.deepEqual(made.body.plan.days[1][1], { book: 'PSA', chapter: 121, from: 1, to: 4 });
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
  const unnamed = await call('POST', '/api/plans', { ...plan, name: '' }, { token: b.token });
  assert.equal(unnamed.body.error.code, 'share/bad-name');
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
