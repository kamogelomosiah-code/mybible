// The accounts and saved-place API. People, passwords and saved data live in MasterAPI; this server holds the app key
// and is the only thing that talks to it, so the browser never sees the key.
//   GET  /api/health                health and what is switched on
//   POST /api/auth/signup           { email, password }                 -> { token, user }
//   POST /api/auth/signin           { email, password }                 -> { token, user }
//   POST /api/auth/google           { credential }                       -> { token, user }
//   POST /api/auth/signout          (Bearer token)                       -> { ok }
//   GET  /api/auth/me               (Bearer token)                      -> { user }
//   POST /api/auth/reset            { email }                           -> { ok }   (MasterAPI emails a 6-digit code)
//   POST /api/auth/reset/confirm    { email, code, password }           -> { token, user }
//   GET  /api/profile               (Bearer token)                      -> { profile }
//   PUT  /api/profile               (Bearer token) { ...fields }        -> { profile }
//   GET  /api/posts?page=1          community feed (anyone)              -> { posts, more }
//   POST /api/posts                 (Bearer token) { book, chapter, verses, translation, text, note } -> { post }
//   DELETE /api/posts/<id>          (Bearer token, own posts only)      -> { ok }
//   GET  /api/plans?page=1          reading plans readers shared (anyone) -> { plans: [summary], more }
//   GET  /api/plans/<id>            one shared plan with its days         -> { plan }
//   POST /api/plans                 (Bearer token) { title, description, days, name } -> { plan }
//   DELETE /api/plans/<id>          (Bearer token, own plans only)      -> { ok }
//   GET  /api/posts/<id>            one post (anyone)                    -> { post }
//   POST /api/posts/<id>/like       { liked } (X-Reader-Id header, or signed in) -> { likes, liked }
//   GET  /api/guide?book=JHN&chapter=3[&from=1&to=21]  chapter overview + key verses (AI, saved once) -> { guide }
//   POST /api/presence              { id, book }                        -> { count } readers of that book right now
//   POST /api/ai/explain            { kind, reference, text, ... }      -> stream of { delta } … { done }  (OpenRouter or Gemini when their key is set)
import { createHash, randomBytes } from 'node:crypto';
import { MasterError } from './masterapi.mjs';
import { createGuides } from './guides.mjs';
import { aiCheck, isVulgar, nameProblem, publicName } from './moderation.mjs';
import { cleanPlanDays, cleanPlanProgress, PLAN_ID_RE, PLAN_LIMITS } from './plans.mjs';
import { createPresence } from './presence.mjs';
import { createLimiter } from './ratelimit.mjs';

const normalizeEmail = (e) => String(e ?? '').trim().toLowerCase();
const validEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

const MINUTE = 60_000;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;
const MAX_BODY = 256 * 1024; // highlights can be a few thousand entries
const MAX_HIGHLIGHTS = 5000;

const AI_SYSTEM =
  'You help everyday readers understand the Bible. Use simple everyday English that a 12-year-old can follow. Prefer short, familiar words and sentences. ' +
  'Explain any Bible or church term in everyday language. Avoid formal, academic, technical, or rare words. Be short and straight to the point: answer in at most three short sentences (under 70 words). ' +
  'Explain the selected passage in the context of the whole chapter. Where useful, connect it to ordinary life with a clear, familiar metaphor. ' +
  'Start with the answer itself: no greeting, no "Great question", no repeating the question or the verse, no summary at the end. ' +
  'No headings or lists unless asked. Stay faithful to the text and to mainstream Christian scholarship; if traditions differ, say so in a few words. ' +
  'Do not invent quotes, dates or facts. Do not preach or pressure. Name another passage (book chapter:verse) only when it really helps.';
const AI_KINDS = {
  meaning: 'What does this mean? Say it simply.',
  context: 'What background helps here: who wrote it, to whom, and what is happening around it?',
  apply: 'How could someone live this out today? One or two practical thoughts.',
  question: '',
  translate: '',
};
const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink'];
/** Looks a shared verse can have (the same as the verse image themes in src/lib/verseImage.ts). */
export const VERSE_STYLES = ['paper', 'sand', 'sage', 'sky', 'night', 'lavender', 'rose', 'ocean', 'mint', 'sunset'];
const PROFANITY = new Set([
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'shitty', 'bullshit', 'bitch', 'bitches', 'bastard', 'bastards',
  'cunt', 'cunts', 'dickhead', 'dickheads', 'dick', 'cock', 'piss', 'pissed', 'slut', 'sluts', 'whore', 'whores',
  'arsehole', 'asshole',
]);

class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/** The fields a profile may hold, and what each may contain. Anything else is refused. */
export function cleanProfile(input, now = Date.now()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'profile/invalid', 'Send an object');
  const out = {};
  const bad = (field) => new HttpError(400, 'profile/invalid', `Bad value for ${field}`);
  const time = (v, field) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw bad(field);
    return Math.min(Math.floor(v), now + 5 * MINUTE); // a wrong clock must not freeze "newest wins"
  };
  for (const [k, v] of Object.entries(input)) {
    switch (k) {
      case 'name':
        if (typeof v !== 'string' || v.length > 40) throw bad(k);
        out.name = v;
        break;
      case 'lastBook':
        if (typeof v !== 'string' || !/^[0-9A-Z]{3}$/.test(v)) throw bad(k);
        out.lastBook = v;
        break;
      case 'lastChapter':
        if (!Number.isInteger(v) || v < 1 || v > 150) throw bad(k);
        out.lastChapter = v;
        break;
      case 'lastVerse':
        if (!Number.isInteger(v) || v < 1 || v > 200) throw bad(k);
        out.lastVerse = v;
        break;
      case 'translation':
        if (typeof v !== 'string' || !/^[A-Za-z0-9]{2,16}$/.test(v)) throw bad(k);
        out.translation = v;
        break;
      case 'highlights': {
        if (!v || typeof v !== 'object' || Array.isArray(v)) throw bad(k);
        const entries = Object.entries(v);
        if (entries.length > MAX_HIGHLIGHTS) throw bad(k);
        for (const [ref, color] of entries) if (!/^[0-9A-Z]{3}\.\d{1,3}\.\d{1,3}$/.test(ref) || !HIGHLIGHT_COLORS.includes(color)) throw bad(k);
        out.highlights = v;
        break;
      }
      case 'plans': {
        const plans = cleanPlanProgress(v, (t) => time(t, k));
        if (!plans) throw bad(k);
        out.plans = plans;
        break;
      }
      case 'updatedAt':
      case 'prefsUpdatedAt':
      case 'highlightsUpdatedAt':
      case 'plansUpdatedAt':
        out[k] = time(v, k);
        break;
      case 'textSize':
        if (!['small', 'medium', 'large'].includes(v)) throw bad(k);
        out.textSize = v;
        break;
      case 'theme':
        if (!['light', 'dark'].includes(v)) throw bad(k);
        out.theme = v;
        break;
      case 'accentTheme':
        if (!['earth', 'ocean', 'forest', 'rose', 'violet', 'amber'].includes(v)) throw bad(k);
        out.accentTheme = v;
        break;
      default:
        throw new HttpError(400, 'profile/invalid', `Unknown field ${k}`);
    }
  }
  return out;
}

export function createApi({
  master = null,
  ai = master ? { name: 'masterapi', stream: (o) => master.aiStream(o) } : null,
  translator = null,
  dailyVerses = [],
  verifyGoogleToken = null,
  allowedOrigins = [],
  /** (book, chapter) => array of verse texts (BSB), used to write chapter guides. */
  bibleText = () => null,
  /** Whether each note is also checked by the AI before it is shared. */
  aiModeration = true,
  trustProxy = false,
  ipLimit = 40,
  aiLimit = 30,
  translationLimit = 15,
  now = () => Date.now(),
  log = console,
}) {
  const profileKey = (uid) => `bible-profile-${uid}`;
  const corsOrigins = new Set(allowedOrigins.map(originOf).filter(Boolean));

  const perIp = createLimiter(ipLimit, 15 * MINUTE, now);
  const signinPerEmail = createLimiter(8, 15 * MINUTE, now);
  const resetPerEmail = createLimiter(3, 60 * MINUTE, now);
  const resetPerIp = createLimiter(10, 60 * MINUTE, now);
  const codeTries = createLimiter(5, 15 * MINUTE, now);
  const aiPerIp = createLimiter(aiLimit, 60 * MINUTE, now);
  const translationPerIp = createLimiter(translationLimit, 60 * MINUTE, now);
  const dailyVerseFlights = new Map();
  let translationLanguagesCache = null;
  const postsPerUser = createLimiter(10, 60 * MINUTE, now);
  const plansPerUser = createLimiter(10, 60 * MINUTE, now);
  const guidesPerIp = createLimiter(40, 60 * MINUTE, now);
  const presencePerIp = createLimiter(600, 60 * MINUTE, now);
  const likesPerIp = createLimiter(120, 60 * MINUTE, now);
  const guides = createGuides({ ai, master, bibleText, now, log });
  const presence = createPresence({ now });

  const uidOf = (u) => String(u.id ?? u._id ?? u.uid ?? sha256(normalizeEmail(u.email)));
  const publicUser = (u) => ({ uid: uidOf(u), email: normalizeEmail(u.email), ...(typeof u.name === 'string' && u.name ? { name: u.name } : {}) });

  const checkPasswordRule = (password) => {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
      throw new HttpError(400, 'auth/weak-password', 'Password must be at least 8 characters');
    }
  };

  /** Turns what MasterAPI said into the codes the app understands. Anything unexpected becomes a 502. */
  const fromMaster = (e, kind) => {
    if (!(e instanceof MasterError)) return e;
    const text = e.message.toLowerCase();
    if (kind === 'signup') {
      if (e.status === 409 || /already|exist|registered|taken|in use/.test(text)) return new HttpError(409, 'auth/email-already-in-use', 'That email is already registered');
      if (e.status === 400 && /password/.test(text)) return new HttpError(400, 'auth/weak-password', 'Password must be at least 8 characters');
      if (e.status === 400 && /email/.test(text)) return new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
    }
    if (kind === 'signin' && [400, 401, 403, 404].includes(e.status)) return new HttpError(401, 'auth/invalid-credential', 'Wrong email or password');
    return e;
  };

  async function requireUser(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    const user = m ? await userForToken(m[1]) : null;
    if (!user) throw new HttpError(401, 'auth/unauthenticated', 'Please sign in again');
    return user;
  }

  async function userForToken(token) {
    if (token.startsWith('g_')) {
      const session = await master.kvGet(`bible-google-session-${sha256(token)}`);
      if (!session || !Number.isFinite(session.expiresAt) || session.expiresAt <= now()) return null;
      return { id: session.uid, email: session.email, name: session.name };
    }
    return master.me(token);
  }

  function clientIp(req) {
    if (trustProxy) {
      const parts = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length) return parts[parts.length - 1]; // the address our own proxy saw
    }
    return req.socket.remoteAddress || 'unknown';
  }

  function send(res, status, body, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    res.end(JSON.stringify(body));
  }

  async function readBody(req) {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw new HttpError(413, 'request/too-large', 'Request too large');
      chunks.push(c);
    }
    if (!size) return {};
    try {
      const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      return v && typeof v === 'object' ? v : {};
    } catch {
      throw new HttpError(400, 'request/bad-json', 'Bad JSON');
    }
  }

  const routes = {
    'GET /api/health': async () => ({
      ok: true,
      accounts: Boolean(master),
      email: Boolean(master?.canResetPassword),
      googleAuth: Boolean(verifyGoogleToken),
      ai: Boolean(master && ai),
      community: Boolean(master),
      plans: Boolean(master),
      guides: Boolean(master),
      presence: Boolean(master),
      likes: Boolean(master),
      deeplTranslation: Boolean(translator),
    }),
    'GET /api/translation/languages': async () => {
      if (!translator) throw new HttpError(503, 'translation/not-configured', 'Page translation is not set up on this site');
      if (translationLanguagesCache && translationLanguagesCache.expiresAt > now()) return translationLanguagesCache.value;
      const targets = await translator.getTargetLanguages();
      const available = new Map(targets.map(({ code }) => [String(code).toUpperCase(), code]));
      const requested = [
        { id: 'zu', name: 'isiZulu', codes: ['ZU'] },
        { id: 'xh', name: 'isiXhosa', codes: ['XH'] },
        { id: 'af', name: 'Afrikaans', codes: ['AF'] },
        { id: 'nso', name: 'Sepedi', codes: ['NSO'] },
        { id: 'en', name: 'English', codes: ['EN-US', 'EN-GB', 'EN'] },
        { id: 'tn', name: 'Setswana', codes: ['TN'] },
        { id: 'st', name: 'Sesotho', codes: ['ST'] },
      ];
      const languages = [];
      const unsupported = [];
      for (const language of requested) {
        const code = language.codes.map((candidate) => available.get(candidate)).find(Boolean);
        if (code) languages.push({ id: language.id, name: language.name, code });
        else unsupported.push(language.name);
      }
      const value = { languages, unsupported };
      translationLanguagesCache = { value, expiresAt: now() + 60 * MINUTE };
      return value;
    },
    'POST /api/translation/page': async (req, body) => {
      if (!translator) throw new HttpError(503, 'translation/not-configured', 'Page translation is not set up on this site');
      if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 30_000) {
        throw new HttpError(400, 'translation/invalid-text', 'Choose a page with text under 30,000 characters');
      }
      if (typeof body.language !== 'string') throw new HttpError(400, 'translation/unsupported-language', 'Choose a supported language');
      if (!translationPerIp.hit(clientIp(req))) throw new HttpError(429, 'translation/too-many', 'Too many translation requests. Try again later');
      const { languages } = await routes['GET /api/translation/languages']();
      const language = languages.find(({ id }) => id === body.language);
      if (!language) throw new HttpError(400, 'translation/unsupported-language', 'This language is not supported by DeepL');
      try {
        const result = await translator.translateText(body.text, null, language.code);
        return { translation: result.text, language: language.id };
      } catch (error) {
        log.error('[translation]', error);
        if (error?.httpStatusCode === 456) throw new HttpError(503, 'translation/quota-reached', 'The translation service has reached its current usage limit');
        if (error?.httpStatusCode === 429) throw new HttpError(503, 'translation/busy', 'The translation service is busy. Try again shortly');
        throw new HttpError(502, 'translation/unavailable', 'This page could not be translated right now. Try again shortly');
      }
    },

    'POST /api/auth/google': async (_req, body) => {
      if (!verifyGoogleToken) throw new HttpError(503, 'auth/google-not-configured', 'Google sign-in is not set up on this site');
      if (typeof body.credential !== 'string' || body.credential.length < 20 || body.credential.length > 16_384) {
        throw new HttpError(400, 'auth/google-credential-required', 'A Google sign-in credential is required');
      }
      let claims;
      try {
        claims = await verifyGoogleToken(body.credential);
      } catch (error) {
        if (error?.code === 'google/invalid-token') {
          throw new HttpError(401, 'auth/invalid-google-credential', 'Google sign-in could not be verified. Please try again');
        }
        throw error;
      }
      const email = normalizeEmail(claims?.email);
      if (typeof claims?.sub !== 'string' || !claims.sub || !validEmail(email) || claims.email_verified !== true) {
        throw new HttpError(401, 'auth/unverified-google-account', 'Use a Google account with a verified email address');
      }

      const userKey = `bible-google-user-${sha256(claims.sub)}`;
      const previous = await master.kvGet(userKey);
      const generatedUid = `google_${sha256(claims.sub).slice(0, 40)}`;
      const uid = typeof previous?.uid === 'string' && /^google_[a-f0-9]{40}$/.test(previous.uid) ? previous.uid : generatedUid;
      const tokenName = typeof claims.name === 'string' ? claims.name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) : '';
      const name = tokenName || (typeof previous?.name === 'string' ? previous.name.slice(0, 40) : '');
      const record = { uid, email, ...(name ? { name } : {}) };
      await master.kvPut(userKey, record);
      const token = `g_${randomBytes(32).toString('base64url')}`;
      await master.kvPut(`bible-google-session-${sha256(token)}`, { ...record, expiresAt: now() + 30 * 24 * 60 * MINUTE });
      return { token, user: publicUser({ id: uid, email, name }) };
    },

    'POST /api/auth/signout': async (req) => {
      const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
      if (token?.startsWith('g_')) {
        const key = `bible-google-session-${sha256(token)}`;
        const session = await master.kvGet(key);
        if (session) await master.kvPut(key, { ...session, expiresAt: 0 });
      }
      return { ok: true };
    },

    'POST /api/auth/signup': async (req, body) => {
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      checkPasswordRule(body.password);
      try {
        const r = await master.register(email, body.password);
        return { token: r.token, user: publicUser(r.user ?? { email }) };
      } catch (e) {
        throw fromMaster(e, 'signup');
      }
    },

    'POST /api/auth/signin': async (req, body) => {
      const email = normalizeEmail(body.email);
      if (!signinPerEmail.hit(email)) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      if (!validEmail(email) || typeof body.password !== 'string' || !body.password) throw new HttpError(401, 'auth/invalid-credential', 'Wrong email or password');
      try {
        const r = await master.login(email, body.password);
        signinPerEmail.reset(email);
        return { token: r.token, user: publicUser(r.user ?? { email }) };
      } catch (e) {
        throw fromMaster(e, 'signin');
      }
    },

    'GET /api/auth/me': async (req) => ({ user: publicUser(await requireUser(req)) }),

    'POST /api/auth/reset': async (req, body) => {
      if (!master.canResetPassword) throw new HttpError(501, 'email/not-configured', 'Password reset isn’t set up on this site yet');
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      if (!resetPerEmail.hit(email) || !resetPerIp.hit(clientIp(req))) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      await master.otpSend(email);
      return { ok: true };
    },

    'POST /api/auth/reset/confirm': async (req, body) => {
      if (!master.canResetPassword) throw new HttpError(501, 'email/not-configured', 'Password reset isn’t set up on this site yet');
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw new HttpError(400, 'auth/invalid-email', 'Enter a valid email address');
      checkPasswordRule(body.password);
      if (!codeTries.hit(email)) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      if (!/^\d{4,8}$/.test(String(body.code ?? '')) || !(await master.otpVerify(email, String(body.code)))) {
        throw new HttpError(400, 'auth/invalid-action-code', 'That code is wrong or has expired');
      }
      await master.setPassword(email, body.password);
      codeTries.reset(email);
      const r = await master.login(email, body.password);
      return { token: r.token, user: publicUser(r.user ?? { email }) };
    },

    'GET /api/profile': async (req) => {
      const user = await requireUser(req);
      return { profile: (await master.kvGet(profileKey(uidOf(user)))) ?? {} };
    },

    'PUT /api/profile': async (req, body) => {
      const user = await requireUser(req);
      const fields = cleanProfile(body, now());
      const key = profileKey(uidOf(user));
      const merged = { ...((await master.kvGet(key)) ?? {}), ...fields };
      await master.kvPut(key, merged);
      return { profile: merged };
    },
  };

  const POSTS = 'bible_posts';
  const PAGE = 20;
  const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '');
  const containsProfanity = (value) => {
    const normalized = value
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[0@]/g, 'o')
      .replace(/[13!]/g, 'i')
      .replace(/4/g, 'a')
      .replace(/[5$]/g, 's')
      .replace(/7/g, 't');
    return [...PROFANITY].some((word) => {
      const spaced = [...word].join('[^a-z]*');
      return new RegExp(`(^|[^a-z])${spaced}($|[^a-z])`).test(normalized);
    });
  };

  async function optionalUser(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) return null;
    try {
      return await userForToken(m[1]);
    } catch {
      return null;
    }
  }

  const publicPost = (d, viewerUid, likes = { count: 0, liked: false }) => ({
    id: String(d.id ?? d._id),
    name: d.name || 'A reader',
    book: d.book,
    chapter: d.chapter,
    verses: Array.isArray(d.verses) ? d.verses : [],
    translation: d.translation,
    text: d.text || '',
    note: d.note || '',
    ...(VERSE_STYLES.includes(d.style) ? { style: d.style } : {}),
    createdAt: d.createdAt,
    likes: likes.count,
    liked: likes.liked,
    mine: Boolean(viewerUid && d.uid === viewerUid),
  });

  /**
   * The name shown on something a reader shares. It must be a real-looking first and last name (typed now, or saved on the
   * profile); others see the first name and last initial ("Thandi M.").
   */
  async function sharerName(uid, typed) {
    const full = clean(typed, 60) || clean(((await master.kvGet(profileKey(uid))) ?? {}).name, 60);
    const problem = nameProblem(full);
    if (problem) throw new HttpError(400, 'share/bad-name', problem);
    return publicName(full);
  }

  /** Words people share are checked for vulgarity: by the word list, then (when set up) by the AI. */
  async function checkWords(...texts) {
    const all = texts.filter(Boolean).join('\n');
    if (!all) return;
    if (isVulgar(all) || (aiModeration && (await aiCheck(ai, all, log)))) {
      throw new HttpError(400, 'share/not-allowed', 'Please keep it kind and clean. Some words in this can’t be shared here');
    }
  }

  // Likes: kept per post in MasterAPI (bible-likes-<id>) and in memory, one change at a time per post.
  // A like belongs to a signed-in account, or else to the browser's own random reader id (X-Reader-Id).
  const likeCache = new Map();
  const likeQueue = new Map();
  const likesKey = (id) => `bible-likes-${id}`;
  const likerOf = async (req) => {
    const viewer = await optionalUser(req);
    if (viewer) return `u:${uidOf(viewer)}`;
    const rid = String(req.headers['x-reader-id'] || '');
    return /^[A-Za-z0-9_-]{16,64}$/.test(rid) ? `r:${sha256(rid).slice(0, 32)}` : null;
  };
  async function likesOf(id) {
    if (!likeCache.has(id)) {
      const saved = await master.kvGet(likesKey(id)).catch(() => null);
      likeCache.set(id, new Set(Array.isArray(saved?.by) ? saved.by : []));
      if (likeCache.size > 5000) likeCache.delete(likeCache.keys().next().value);
    }
    return likeCache.get(id);
  }
  const likeView = async (id, liker) => {
    const set = await likesOf(id);
    return { count: set.size, liked: Boolean(liker && set.has(liker)) };
  };

  async function listPosts(req, url) {
    const page = Math.max(1, Math.min(50, Math.floor(Number(url.searchParams.get('page'))) || 1));
    const viewer = await optionalUser(req);
    const liker = await likerOf(req);
    const { items, pagination } = await master.dataList(POSTS, { sort: '-createdAt', limit: PAGE, page });
    const uid = viewer ? uidOf(viewer) : null;
    const posts = await Promise.all(items.map(async (d) => publicPost(d, uid, await likeView(String(d.id ?? d._id), liker))));
    return { posts, more: pagination ? pagination.page < pagination.pages : items.length === PAGE };
  }

  async function getPost(req, id) {
    const doc = await master.dataGet(POSTS, id);
    if (!doc) throw new HttpError(404, 'post/not-found', 'That post isn’t here any more');
    const viewer = await optionalUser(req);
    return { post: publicPost(doc, viewer ? uidOf(viewer) : null, await likeView(id, await likerOf(req))) };
  }

  async function likePost(req, id, body) {
    const liker = await likerOf(req);
    if (!liker) throw new HttpError(400, 'like/no-reader', 'Refresh the page and try again');
    if (!likesPerIp.hit(clientIp(req))) throw new HttpError(429, 'like/too-many', 'Too many likes for now. Try again later');
    if (!(await master.dataGet(POSTS, id))) throw new HttpError(404, 'post/not-found', 'That post isn’t here any more');
    const want = body.liked !== false;
    const run = (likeQueue.get(id) ?? Promise.resolve()).then(async () => {
      const set = await likesOf(id);
      if (want === set.has(liker)) return;
      if (want) set.add(liker);
      else set.delete(liker);
      await master.kvPut(likesKey(id), { by: [...set].slice(-20000) });
    });
    likeQueue.set(id, run.catch(() => {}));
    await run;
    return { likes: (await likesOf(id)).size, liked: want };
  }

  async function createPost(req, body) {
    const user = await requireUser(req);
    const uid = uidOf(user);
    const book = typeof body.book === 'string' && /^[0-9A-Z]{3}$/.test(body.book) ? body.book : null;
    const chapter = Number.isInteger(body.chapter) && body.chapter >= 1 && body.chapter <= 150 ? body.chapter : null;
    // No verses means a thought about the whole chapter, which then needs the reader's own words.
    const verses = Array.isArray(body.verses) && body.verses.length <= 40 && body.verses.every((v) => Number.isInteger(v) && v >= 1 && v <= 200) ? [...new Set(body.verses)].sort((a, b) => a - b) : null;
    const translation = typeof body.translation === 'string' && /^[A-Za-z0-9]{2,16}$/.test(body.translation) ? body.translation : null;
    const text = verses?.length ? clean(body.text, 2000) : '';
    const note = clean(body.note, 600);
    const typedName = clean(body.name, 40);
    const style = VERSE_STYLES.includes(body.style) ? body.style : undefined;
    if (!book || !chapter || !verses || !translation || !text) throw new HttpError(400, 'post/invalid', 'Choose a verse to share');
    const name = await sharerName(uid, typedName);
    if ([text, note, name].some(containsProfanity)) throw new HttpError(400, 'community/vulgarity', 'Please remove vulgar language before sharing');
    if (!postsPerUser.hit(uid)) throw new HttpError(429, 'post/too-many', 'You’ve shared a lot this hour. Try again a little later');
    const fields = { uid, name, book, chapter, verses, translation, text, note, ...(style ? { style } : {}), createdAt: now() };
    const doc = await master.dataCreate(POSTS, fields);
    return { post: publicPost({ ...fields, ...doc }, uid) };
  }

  async function deletePost(req, id) {
    const user = await requireUser(req);
    const doc = await master.dataGet(POSTS, id);
    if (!doc) throw new HttpError(404, 'post/not-found', 'That post is already gone');
    if (doc.uid !== uidOf(user)) throw new HttpError(403, 'post/not-yours', 'You can only remove your own posts');
    await master.dataRemove(POSTS, id);
    return { ok: true };
  }

  async function verseOfDay() {
    const date = new Date(now()).toISOString().slice(0, 10);
    let flight = dailyVerseFlights.get(date);
    if (!flight) {
      flight = (async () => {
        if (!dailyVerses.length) throw new HttpError(503, 'daily-verse/unavailable', 'The daily verse is not configured');
        const day = Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${date.slice(0, 4)}-01-01T00:00:00Z`)) / 86_400_000);
        const verse = dailyVerses[day % dailyVerses.length];
        const saved = await master.kvGet('bible-verse-of-day');
        if (saved?.date === date && saved.verse?.book === verse.book && saved.verse?.chapter === verse.chapter && saved.verse?.verse === verse.verse) {
          return saved.verse;
        }
        await master.kvPut('bible-verse-of-day', { date, verse });
        return verse;
      })().finally(() => dailyVerseFlights.delete(date));
      dailyVerseFlights.set(date, flight);
    }
    return flight;
  }

  const PLANS = 'bible_plans';
  const PLAN_PAGE = 20;
  const planSummary = (d, viewerUid) => ({
    id: String(d.id ?? d._id),
    title: d.title,
    description: d.description || '',
    dayCount: Array.isArray(d.days) ? d.days.length : 0,
    name: d.name || 'A reader',
    createdAt: d.createdAt,
    mine: Boolean(viewerUid && d.uid === viewerUid),
  });

  async function listPlans(req, url) {
    const page = Math.max(1, Math.min(50, Math.floor(Number(url.searchParams.get('page'))) || 1));
    const viewer = await optionalUser(req);
    const { items, pagination } = await master.dataList(PLANS, { sort: '-createdAt', limit: PLAN_PAGE, page });
    const uid = viewer ? uidOf(viewer) : null;
    return {
      plans: items.filter((d) => cleanPlanDays(d.days)).map((d) => planSummary(d, uid)),
      more: pagination ? pagination.page < pagination.pages : items.length === PLAN_PAGE,
    };
  }

  async function getPlan(req, id) {
    const doc = await master.dataGet(PLANS, id);
    const days = doc && cleanPlanDays(doc.days);
    if (!days) throw new HttpError(404, 'plan/not-found', 'That plan isn’t available any more');
    const viewer = await optionalUser(req);
    return { plan: { ...planSummary(doc, viewer ? uidOf(viewer) : null), days } };
  }

  async function createPlan(req, body) {
    const user = await requireUser(req);
    const uid = uidOf(user);
    const title = clean(body.title, PLAN_LIMITS.title);
    const description = clean(body.description, PLAN_LIMITS.description);
    const days = cleanPlanDays(body.days);
    if (!title) throw new HttpError(400, 'plan/invalid', 'Give your plan a name');
    if (!days) throw new HttpError(400, 'plan/invalid', 'Choose what to read each day');
    const name = await sharerName(uid, body.name);
    await checkWords(title, description);
    if (!plansPerUser.hit(uid)) throw new HttpError(429, 'plan/too-many', 'You’ve shared a lot this hour. Try again a little later');
    const fields = { uid, name, title, description, days, createdAt: now() };
    const doc = await master.dataCreate(PLANS, fields);
    return { plan: { ...planSummary({ ...fields, ...doc }, uid), days } };
  }

  async function deletePlan(req, id) {
    const user = await requireUser(req);
    const doc = await master.dataGet(PLANS, id);
    if (!doc) throw new HttpError(404, 'plan/not-found', 'That plan is already gone');
    if (doc.uid !== uidOf(user)) throw new HttpError(403, 'plan/not-yours', 'You can only remove your own plans');
    await master.dataRemove(PLANS, id);
    return { ok: true };
  }

  /** Explain a passage with the AI (OpenRouter or Gemini when a key is set, else MasterAPI's AI). Streams the answer as server-sent events: {delta}, then {done} (or {error}). */
  async function explain(req, body, res, cors) {
    // hasOwn, not truthiness: the 'question' kind has no fixed prompt of its own.
    const kind = typeof body.kind === 'string' && Object.hasOwn(AI_KINDS, body.kind) ? body.kind : null;
    const reference = typeof body.reference === 'string' ? body.reference.trim().slice(0, 80) : '';
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const context = typeof body.context === 'string' ? body.context.trim() : '';
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const targetLanguage = typeof body.targetLanguage === 'string' ? body.targetLanguage.trim().slice(0, 80) : '';
    if (
      !kind ||
      !reference ||
      !text ||
      text.length > 20_000 ||
      context.length > 60_000 ||
      question.length > 300 ||
      (kind === 'question' && !question) ||
      (kind === 'translate' && !targetLanguage)
    ) {
      throw new HttpError(400, 'ai/bad-request', 'Choose some verses first');
    }
    if (!aiPerIp.hit(clientIp(req))) throw new HttpError(429, 'ai/too-many-requests', 'You’ve asked a lot this hour. Try again a little later');
    const translation = typeof body.translation === 'string' ? body.translation.slice(0, 40) : '';
    const prompt = kind === 'translate'
      ? `Translate this Bible passage into ${targetLanguage}. Preserve its meaning and tone. Return only the translation, with no commentary.\n\n${reference}${translation ? ` (${translation})` : ''}:\n"${text}"`
      : `${reference}${translation ? ` (${translation})` : ''}:\n"${text}"${context ? `\n\nFull chapter for context:\n"${context}"` : ''}\n\n${kind === 'question' ? question : AI_KINDS[kind]}`;
    const system = kind === 'translate'
      ? 'Translate Bible passages faithfully into the requested language. Preserve meaning and tone. Return only the translation.'
      : AI_SYSTEM;
    const stream = await ai.stream({ prompt, system });
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', ...cors });
    const event = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
    try {
      for await (const delta of stream) event({ delta });
      event({ done: true });
    } catch (e) {
      log.error('[ai]', e);
      event({ error: 'The answer was cut off. Try again' });
    }
    res.end();
  }

  /** Handles /api/* requests. Returns false for anything else so the caller can serve the website. */
  return async function handle(req, res) {
    const url = new URL(req.url || '/', 'http://x');
    if (!url.pathname.startsWith('/api/')) return false;
    if (!master && url.pathname !== '/api/health' && !url.pathname.startsWith('/api/translation/')) return false;

    const origin = req.headers.origin;
    const cors = {};
    if (origin && corsOrigins.has(origin)) {
      cors['Access-Control-Allow-Origin'] = origin;
      cors['Vary'] = 'Origin';
      cors['Access-Control-Allow-Headers'] = 'Authorization, Content-Type, X-Reader-Id';
      cors['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
      cors['Access-Control-Max-Age'] = '600';
    }
    if (req.method === 'OPTIONS') {
      send(res, 204, {}, cors);
      return true;
    }
    const route = routes[`${req.method} ${url.pathname}`];
    try {
      if (url.pathname === '/api/posts') {
        if (req.method === 'GET') return send(res, 200, await listPosts(req, url), cors), true;
        if (req.method === 'POST') return send(res, 200, await createPost(req, await readBody(req)), cors), true;
      }
      if (req.method === 'GET' && url.pathname === '/api/verse-of-day') {
        return send(res, 200, { verse: await verseOfDay() }, cors), true;
      }
      const postId = /^\/api\/posts\/([A-Za-z0-9_-]{1,64})$/.exec(url.pathname);
      if (postId && req.method === 'DELETE') return send(res, 200, await deletePost(req, postId[1]), cors), true;
      if (postId && req.method === 'GET') return send(res, 200, await getPost(req, postId[1]), cors), true;
      const likeId = /^\/api\/posts\/([A-Za-z0-9_-]{1,64})\/like$/.exec(url.pathname);
      if (likeId && req.method === 'POST') return send(res, 200, await likePost(req, likeId[1], await readBody(req)), cors), true;
      if (url.pathname === '/api/guide' && req.method === 'GET') {
        const q = url.searchParams;
        const int = (k) => (q.has(k) ? Math.floor(Number(q.get(k))) || 0 : undefined);
        const r = await guides.get(String(q.get('book') || ''), int('chapter') ?? 0, { from: int('from'), to: int('to') }, () => guidesPerIp.hit(clientIp(req)));
        if (r.guide) return send(res, 200, { guide: r.guide }, { ...cors, 'Cache-Control': 'public, max-age=3600' }), true;
        if (r.status === 404) throw new HttpError(404, 'guide/not-found', 'No overview for that chapter');
        if (r.status === 429) throw new HttpError(429, 'guide/too-many', 'Overviews are busy. Try again a little later');
        throw new HttpError(502, 'guide/unavailable', 'The overview isn’t available right now');
      }
      if (url.pathname === '/api/presence' && req.method === 'POST') {
        const body = await readBody(req);
        const id = typeof body.id === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(body.id) ? body.id : null;
        const book = body.book === null ? null : typeof body.book === 'string' && /^[0-9A-Z]{3}$/.test(body.book) ? body.book : undefined;
        if (!id || book === undefined) throw new HttpError(400, 'presence/invalid', 'Bad request');
        if (!presencePerIp.hit(clientIp(req))) return send(res, 200, { count: book ? presence.count(book) : 0 }, cors), true;
        return send(res, 200, { count: presence.beat(id, book) }, cors), true;
      }
      if (url.pathname === '/api/plans') {
        if (req.method === 'GET') return send(res, 200, await listPlans(req, url), cors), true;
        if (req.method === 'POST') return send(res, 200, await createPlan(req, await readBody(req)), cors), true;
      }
      const planId = /^\/api\/plans\/([^/]+)$/.exec(url.pathname);
      if (planId) {
        if (!PLAN_ID_RE.test(planId[1])) throw new HttpError(404, 'plan/not-found', 'That plan isn’t available any more');
        if (req.method === 'GET') return send(res, 200, await getPlan(req, planId[1]), cors), true;
        if (req.method === 'DELETE') return send(res, 200, await deletePlan(req, planId[1]), cors), true;
      }
      if (req.method === 'POST' && url.pathname === '/api/ai/explain') {
        await explain(req, await readBody(req), res, cors);
        return true;
      }
      if (!route) throw new HttpError(404, 'request/not-found', 'Not found');
      if (url.pathname.startsWith('/api/auth/') && !perIp.hit(clientIp(req))) throw new HttpError(429, 'auth/too-many-requests', 'Too many tries');
      const body = req.method === 'GET' ? {} : await readBody(req);
      send(res, 200, await route(req, body), cors);
    } catch (e) {
      if (res.headersSent) res.end();
      else if (e instanceof HttpError) send(res, e.status, { error: { code: e.code, message: e.message } }, cors);
      else {
        log.error('[api]', e);
        const ai = url.pathname.startsWith('/api/ai/');
        send(res, 502, { error: { code: ai ? 'ai/unavailable' : 'server/storage-unavailable', message: 'The saved data could not be reached. Try again in a moment.' } }, cors);
      }
    }
    return true;
  };
}
