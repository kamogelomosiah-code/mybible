// Accounts: email, username and name, saved in MasterAPI (see createMasterStore below). Passwords and legacy PINs are never stored:
// only salted scrypt hashes are kept. Sessions are random tokens; only their SHA-256 is stored, so a database copy can't sign anyone in.
//
// Wrong credentials lock the account for a while (5 wrong in a row: 15 minutes, then 30, 60 … up to a day). The count lives in
// the database, so restarting the server doesn't reset it. This matters because a PIN has few possible values.
//
// Password recovery uses a one-time email code and lets the person choose a new password. Email delivery and code checks are in api.mjs.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

const MINUTE = 60_000;
export const PIN_RULES = { min: 4, max: 6 };
export const MAX_WRONG_PINS = 5;
const FIRST_LOCK = 15 * MINUTE;
const LONGEST_LOCK = 24 * 60 * MINUTE;
const SESSION_DAYS = 90;
const RESERVED = new Set(['admin', 'administrator', 'moderator', 'support', 'staff', 'official', 'root', 'system', 'bible', 'dailybible', 'god', 'jesus', 'christ', 'lord', 'me', 'you', 'null', 'undefined', 'api', 'help']);

export class AccountError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    Object.assign(this, extra);
  }
}

export const normalizeEmail = (e) => String(e ?? '').trim().toLowerCase();
export const validEmail = (e) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const normalizeUsername = (u) => String(u ?? '').trim().replace(/^@/, '').toLowerCase();

/** What is wrong with a username, or '' when it is fine. 3 to 20 letters, numbers, dots or underscores, starting with a letter. */
export function usernameProblem(raw) {
  const u = normalizeUsername(raw);
  if (!u) return 'Choose a username';
  if (u.length < 3) return 'Your username needs at least 3 characters';
  if (u.length > 20) return 'Keep your username to 20 characters';
  if (!/^[a-z][a-z0-9._]*$/.test(u)) return 'Use letters, numbers, dots or underscores, starting with a letter';
  if (/[._]{2}|[._]$/.test(u)) return 'That username doesn’t work. Try another';
  if (RESERVED.has(u.replace(/[._]/g, ''))) return 'That username is taken';
  return '';
}

/** What is wrong with a PIN, or '' when it is fine. 4 to 6 digits, and not an easy one like 1111 or 1234. */
export function pinProblem(raw) {
  const pin = String(raw ?? '');
  if (!/^\d+$/.test(pin)) return 'Your PIN is numbers only';
  if (pin.length < PIN_RULES.min || pin.length > PIN_RULES.max) return `Use ${PIN_RULES.min} to ${PIN_RULES.max} numbers`;
  if (/^(\d)\1+$/.test(pin)) return 'That PIN is too easy to guess. Avoid repeating one number';
  const steps = [...pin].slice(1).map((d, i) => (Number(d) - Number(pin[i]) + 10) % 10);
  if (steps.every((s) => s === 1) || steps.every((s) => s === 9)) return 'That PIN is too easy to guess. Avoid counting up or down';
  return '';
}

/** What is wrong with a PIN hint, or ''. It is optional, short, and must not give the PIN away. */
export function hintProblem(raw, pin) {
  const hint = String(raw ?? '').trim();
  if (!hint) return '';
  if (hint.length > 80) return 'Keep your hint under 80 characters';
  const digits = hint.replace(/\D/g, '');
  const reversed = [...String(pin)].reverse().join('');
  if (pin && (digits.includes(String(pin)) || digits.includes(reversed))) return 'Your hint can’t contain the PIN itself';
  if (/\d{3,}/.test(hint)) return 'Leave long numbers out of your hint, so it doesn’t give the PIN away';
  return '';
}

/** "du•••@gmail.com": enough for the owner to recognise, not enough for anyone else. */
export function maskEmail(email) {
  const [user, domain] = String(email).split('@');
  if (!domain) return '';
  return `${user.slice(0, Math.min(2, Math.max(1, user.length - 1)))}•••@${domain}`;
}

async function hashPin(pin, salt = randomBytes(16)) {
  const key = await scrypt(String(pin), salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function hashPassword(password, salt = randomBytes(16)) {
  const key = await scrypt(String(password), salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function pinMatches(pin, stored) {
  const [, salt, key] = String(stored).split('$');
  if (!salt || !key) return false;
  const want = Buffer.from(key, 'base64');
  const got = await scrypt(String(pin), Buffer.from(salt, 'base64'), want.length, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(got, want);
}

async function passwordMatches(password, stored) {
  if (!stored) return false;
  const [, salt, key] = String(stored).split('$');
  if (!salt || !key) return false;
  const want = Buffer.from(key, 'base64');
  const got = await scrypt(String(password), Buffer.from(salt, 'base64'), want.length, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(got, want);
}

const DUMMY_HASH = hashPin('0000');

/**
 * @param store  where users and sessions live: createMasterStore(master)
 */
export function createAccounts({ store, now = () => Date.now() }) {
  const view = (u) => ({ id: u.id, email: u.email, username: u.username, name: u.name || '' });
  const passkeyChallenges = new Map();

  async function newSession(user) {
    const token = randomBytes(32).toString('base64url');
    await store.addSession({ hash: sha256(token), uid: user.id, createdAt: new Date(now()), expiresAt: new Date(now() + SESSION_DAYS * 24 * 60 * MINUTE) });
    return { token, user: view(user) };
  }

  /** Finds an account by its email or its username. */
  async function find(login) {
    const text = String(login ?? '').trim();
    if (!text || text.length > 254) return null;
    return text.includes('@') && !text.startsWith('@') ? store.findUser({ email: normalizeEmail(text) }) : store.findUser({ username: normalizeUsername(text) });
  }

  function lockedFor(user) {
    const left = (user.lockedUntil ?? 0) - now();
    return left > 0 ? left : 0;
  }

  const lockedError = (ms) =>
    new AccountError(429, 'auth/locked', `Too many wrong passwords. Try again in ${Math.ceil(ms / MINUTE)} minute${Math.ceil(ms / MINUTE) === 1 ? '' : 's'}`, { retryAfter: Math.ceil(ms / 1000) });

  return {
    async signUp({ email: rawEmail, username: rawUsername = '', name, pin = '', hint = '', password = '' }) {
      const email = normalizeEmail(rawEmail);
      if (!validEmail(email)) throw new AccountError(400, 'auth/invalid-email', 'Enter a valid email address');
      let username = normalizeUsername(rawUsername);
      if (!username) username = `reader${randomBytes(5).toString('hex')}`;
      else {
        const badUsername = usernameProblem(username);
        if (badUsername) throw new AccountError(400, 'auth/invalid-username', badUsername);
      }
      let passwordHash;
      if (password) {
        if (password.length < 8 || password.length > 128) throw new AccountError(400, 'auth/weak-password', 'Use between 8 and 128 password characters');
        passwordHash = await hashPassword(password);
      } else {
        const badPin = pinProblem(pin);
        if (badPin) throw new AccountError(400, 'auth/weak-pin', badPin);
        const badHint = hintProblem(hint, pin);
        if (badHint) throw new AccountError(400, 'auth/bad-hint', badHint);
      }
      const user = {
        id: `u${randomBytes(12).toString('hex')}`,
        email,
        username,
        name: String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
        pinHash: password ? undefined : await hashPin(pin),
        passwordHash,
        hint: String(hint ?? '').trim(),
        wrongPins: 0,
        locks: 0,
        lockedUntil: 0,
        createdAt: new Date(now()),
      };
      const clash = await store.addUser(user);
      if (clash === 'email') throw new AccountError(409, 'auth/email-already-in-use', 'That email is already registered');
      if (clash === 'username') throw new AccountError(409, 'auth/username-taken', 'That username is taken');
      return newSession(user);
    },

    /** Email and password (or a legacy PIN). Unknown accounts and wrong credentials get the same answer. */
    async signIn(login, pin, password) {
      const user = await find(login);
      if (!user) {
        await pinMatches(String(pin ?? ''), await DUMMY_HASH); // same time as a real check
        throw new AccountError(401, 'auth/invalid-credential', 'Wrong email or password');
      }
      const locked = lockedFor(user);
      if (locked) throw lockedError(locked);
      const credential = password !== undefined
        ? user.passwordHash
          ? await passwordMatches(password, user.passwordHash)
          : (/^\d{1,12}$/.test(String(password)) && (await pinMatches(password, user.pinHash)))
        : (/^\d{1,12}$/.test(String(pin ?? '')) && (await pinMatches(pin, user.pinHash)));
      if (credential) {
        if (user.wrongPins || user.locks) await store.updateUser(user.id, { wrongPins: 0, locks: 0, lockedUntil: 0 });
        return newSession(user);
      }
      const wrong = (user.wrongPins ?? 0) + 1;
      if (wrong >= MAX_WRONG_PINS) {
        const ms = Math.min(FIRST_LOCK * 2 ** (user.locks ?? 0), LONGEST_LOCK);
        await store.updateUser(user.id, { wrongPins: 0, locks: (user.locks ?? 0) + 1, lockedUntil: now() + ms });
        throw lockedError(ms);
      }
      await store.updateUser(user.id, { wrongPins: wrong });
      throw new AccountError(401, 'auth/invalid-credential', 'Wrong email or password', { triesLeft: MAX_WRONG_PINS - wrong });
    },

    /** The signed-in account for this token, or null. */
    async me(token) {
      if (typeof token !== 'string' || token.length < 20 || token.length > 200) return null;
      const session = await store.findSession(sha256(token));
      if (!session || new Date(session.expiresAt).getTime() <= now()) return null;
      const user = await store.findUser({ id: session.uid });
      return user ? view(user) : null;
    },

    async signOut(token) {
      if (typeof token === 'string') await store.removeSession(sha256(token));
    },

    async changePassword(uid, currentPassword, nextPassword) {
      const user = await store.findUser({ id: uid });
      if (!user) throw new AccountError(401, 'auth/unauthenticated', 'Please sign in again');
      await this.signIn(user.email, '', String(currentPassword ?? ''));
      return this.resetPin(user.email, '', '', String(nextPassword ?? ''));
    },

    /** Internal lookup for password-reset delivery. The recovery API never returns legacy hints. */
    async recovery(login) {
      const user = await find(login);
      if (!user) return null;
      return { email: user.email, maskedEmail: maskEmail(user.email), locked: lockedFor(user) > 0 };
    },

    /** Sets a new password once the emailed code has been checked: unlocks the account, ends every other session, signs in. */
    async resetPin(email, pin, hint, password = '') {
      const user = await store.findUser({ email: normalizeEmail(email) });
      if (!user) throw new AccountError(400, 'auth/invalid-action-code', 'That code is wrong or has expired');
      if (password) {
        if (password.length < 8 || password.length > 128) throw new AccountError(400, 'auth/weak-password', 'Use between 8 and 128 password characters');
        await store.updateUser(user.id, { passwordHash: await hashPassword(password), pinHash: undefined, hint: '', wrongPins: 0, locks: 0, lockedUntil: 0 });
        await store.removeSessions(user.id);
        return newSession({ ...user });
      }
      const badPin = pinProblem(pin);
      if (badPin) throw new AccountError(400, 'auth/weak-pin', badPin);
      const nextHint = hint === undefined ? '' : String(hint).trim();
      const badHint = hintProblem(nextHint, pin);
      if (badHint) throw new AccountError(400, 'auth/bad-hint', badHint);
      await store.updateUser(user.id, { pinHash: await hashPin(pin), hint: nextHint, wrongPins: 0, locks: 0, lockedUntil: 0 });
      await store.removeSessions(user.id);
      return newSession({ ...user, hint: nextHint });
    },

    beginPasskeyChallenge(uid, purpose) {
      const challenge = randomBytes(32).toString('base64url');
      passkeyChallenges.set(`${purpose}:${uid}`, challenge);
      return challenge;
    },
    consumePasskeyChallenge(uid, purpose, challenge) {
      const key = `${purpose}:${uid}`;
      if (passkeyChallenges.get(key) !== challenge) return false;
      passkeyChallenges.delete(key);
      return true;
    },
    beginPasskeySignInChallenge() {
      const challenge = randomBytes(32).toString('base64url');
      passkeyChallenges.set(`signin:${challenge}`, challenge);
      return challenge;
    },
    consumePasskeySignInChallenge(challenge) {
      if (passkeyChallenges.get(`signin:${challenge}`) !== challenge) return false;
      passkeyChallenges.delete(`signin:${challenge}`);
      return true;
    },
    async addPasskey(uid, credential) {
      await store.addPasskey(uid, credential);
    },
    async getPasskey(id) {
      return store.getPasskey(id);
    },
    async updatePasskeyCounter(id, counter) {
      await store.updatePasskeyCounter(id, counter);
    },
    async findPasskeyUser(id) {
      const credential = await store.getPasskey(id);
      if (!credential?.uid) return null;
      return store.findUser({ id: credential.uid });
    },
    async newSessionForUser(user) {
      return newSession(user);
    },

    async setName(id, name) {
      await store.updateUser(id, { name: String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) });
    },
  };
}

/**
 * Users and sessions saved in MasterAPI's key/value store, through this server (which holds the key). Keys:
 *   bible-acct-<id>                     the account (email, username, name, password/PIN hash, legacy hint, lock state)
 *   bible-acct-email-<sha256 of email>  { id }  so sign-in by email finds the account
 *   bible-acct-user-<sha256 of username> { id } same for the username
 *   bible-sess-<sha256 of token>        { uid, expiresAt }
 *   bible-acct-sessions-<id>            { hashes } so a new PIN can end every session
 * MasterAPI has no "write only if missing", so sign-ups run one at a time here; this server is the only writer, which also
 * lets it keep a memory copy and skip a round trip on most requests.
 */
export function createMasterStore(master, { max = 5000 } = {}) {
  const cache = new Map();
  const remember = (k, v) => {
    cache.set(k, v);
    if (cache.size > max) cache.delete(cache.keys().next().value);
    return v;
  };
  const get = async (k) => (cache.has(k) ? cache.get(k) : remember(k, (await master.kvGet(k)) ?? null));
  const put = async (k, v) => {
    await master.kvPut(k, v);
    remember(k, v);
  };
  let queue = Promise.resolve();
  const oneAtATime = (fn) => {
    const run = queue.then(fn);
    queue = run.catch(() => {});
    return run;
  };
  const userKey = (id) => `bible-acct-${id}`;
  const emailKey = (email) => `bible-acct-email-${sha256(email)}`;
  const nameKey = (username) => `bible-acct-user-${sha256(username)}`;
  const sessKey = (hash) => `bible-sess-${hash}`;
  const listKey = (id) => `bible-acct-sessions-${id}`;
  const credentialKey = (id) => `bible-passkey-${sha256(id)}`;
  const deleted = (v) => !v || v.deleted;

  async function findUser(q) {
    let id = q.id;
    if (q.email !== undefined) id = (await get(emailKey(q.email)))?.id;
    else if (q.username !== undefined) id = (await get(nameKey(q.username)))?.id;
    if (!id || !/^u[0-9a-f]{24}$/.test(id)) return null;
    const u = await get(userKey(id));
    return deleted(u) ? null : structuredClone(u);
  }

  return {
    addUser: (user) =>
      oneAtATime(async () => {
        if (!deleted(await get(emailKey(user.email)))) return 'email';
        if (!deleted(await get(nameKey(user.username)))) return 'username';
        await put(userKey(user.id), { ...user, createdAt: +new Date(user.createdAt) });
        await put(nameKey(user.username), { id: user.id });
        await put(emailKey(user.email), { id: user.id });
        return null;
      }),
    findUser,
    updateUser: (id, fields) =>
      oneAtATime(async () => {
        const u = await get(userKey(id));
        if (!deleted(u)) await put(userKey(id), { ...u, ...fields });
      }),
    addSession: (s) =>
      oneAtATime(async () => {
        await put(sessKey(s.hash), { uid: s.uid, createdAt: +new Date(s.createdAt), expiresAt: +new Date(s.expiresAt) });
        const list = (await get(listKey(s.uid)))?.hashes ?? [];
        // Keep the newest 50 sign-ins per account; older ones are ended.
        const keep = [...list.filter((h) => h !== s.hash), s.hash];
        for (const h of keep.splice(0, Math.max(0, keep.length - 50))) await put(sessKey(h), { deleted: true });
        await put(listKey(s.uid), { hashes: keep });
      }),
    async findSession(hash) {
      if (!/^[0-9a-f]{64}$/.test(hash)) return null;
      const v = await get(sessKey(hash));
      return deleted(v) ? null : v;
    },
    removeSession: (hash) =>
      oneAtATime(async () => {
        const v = await get(sessKey(hash));
        if (deleted(v)) return;
        await put(sessKey(hash), { deleted: true });
        const list = (await get(listKey(v.uid)))?.hashes ?? [];
        await put(listKey(v.uid), { hashes: list.filter((h) => h !== hash) });
      }),
    removeSessions: (uid) =>
      oneAtATime(async () => {
        for (const h of (await get(listKey(uid)))?.hashes ?? []) await put(sessKey(h), { deleted: true });
        await put(listKey(uid), { hashes: [] });
      }),
    addPasskey: (uid, credential) =>
      oneAtATime(async () => {
        await put(credentialKey(credential.id), { uid, ...credential });
        const u = await get(userKey(uid));
        if (!deleted(u)) await put(userKey(uid), { ...u, passkeyIds: [...new Set([...(u.passkeyIds ?? []), credential.id])] });
      }),
    getPasskey: async (id) => {
      const c = await get(credentialKey(id));
      return deleted(c) ? null : structuredClone(c);
    },
    updatePasskeyCounter: (id, counter) =>
      oneAtATime(async () => put(credentialKey(id), { ...(await get(credentialKey(id))), counter })),
  };
}
