// A stand-in for the accounts server that keeps "accounts" in this browser's localStorage.
// It exists only so the sign-in screens can be tried quickly without any server (npm run dev:demo).
// It is compiled in only when the build sets VITE_CLOUD=memory (npm run dev:demo); real builds never include it.
import type { Profile } from '../lib/types.ts';
import { hintProblem, normalizeUsername, pinProblem, usernameProblem } from '../lib/pin.ts';
import type { Cloud, CloudUser } from './types.ts';

const USERS = 'demo.users';
const SESSION = 'demo.session';
const PROFILES = 'demo.profiles';

const read = <T>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) || '') as T;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));
const fail = (code: string, message?: string, extra: Record<string, unknown> = {}): never => {
  throw { code, message, ...extra };
};
const pause = () => new Promise((r) => setTimeout(r, 120));

interface Stored {
  uid: string;
  username: string;
  name: string;
  pin: string; // a pretend store in this browser only: never how real accounts keep a PIN
  hint: string;
  wrong?: number;
}

export function createMemoryCloud(): Cloud {
  const listeners = new Set<(u: CloudUser | null) => void>();
  const users = () => read<Record<string, Stored>>(USERS, {});
  const current = (): CloudUser | null => {
    const email = read<string | null>(SESSION, null);
    const u = email ? users()[email] : null;
    return email && u ? { uid: u.uid, email, username: u.username, name: u.name } : null;
  };
  const emit = () => listeners.forEach((cb) => cb(current()));
  const find = (login: string): [string, Stored] | null => {
    const text = login.trim().toLowerCase();
    const all = users();
    if (text.includes('@') && !text.startsWith('@')) return all[text] ? [text, all[text]] : null;
    return Object.entries(all).find(([, u]) => u.username === normalizeUsername(text)) ?? null;
  };
  const mask = (email: string) => email.replace(/^(.{1,2})[^@]*/, '$1•••');

  return {
    capabilities: { email: true },
    onUser(cb) {
      listeners.add(cb);
      queueMicrotask(() => cb(current()));
      return () => listeners.delete(cb);
    },
    async signUp({ name, username, email, pin, hint }) {
      await pause();
      const all = users();
      const key = email.trim().toLowerCase();
      if (all[key]) fail('auth/email-already-in-use');
      const bad = usernameProblem(username) || pinProblem(pin) || hintProblem(hint, pin);
      if (bad) fail('auth/weak-pin', bad);
      if (Object.values(all).some((u) => u.username === normalizeUsername(username))) fail('auth/username-taken');
      all[key] = { uid: `demo-${Date.now().toString(36)}`, username: normalizeUsername(username), name, pin, hint: hint.trim() };
      write(USERS, all);
      write(SESSION, key);
      emit();
    },
    async signIn(login, pin) {
      await pause();
      const found = find(login);
      if (!found) return fail('auth/invalid-credential');
      const [key, u] = found;
      const all = users();
      if (u.pin !== pin) {
        all[key].wrong = (u.wrong ?? 0) + 1;
        write(USERS, all);
        if (all[key].wrong! >= 5) fail('auth/locked', 'Too many wrong PINs. Try again in 15 minutes');
        fail('auth/invalid-credential', undefined, { triesLeft: 5 - all[key].wrong! });
      }
      all[key].wrong = 0;
      write(USERS, all);
      write(SESSION, key);
      emit();
    },
    async signOut() {
      localStorage.removeItem(SESSION);
      emit();
    },
    async recover(login) {
      await pause();
      const found = find(login);
      if (!found) return fail('auth/user-not-found');
      return { hint: found[1].hint, email: mask(found[0]), locked: (found[1].wrong ?? 0) >= 5 };
    },
    async sendResetCode(login) {
      await pause();
      const found = find(login);
      if (!found) return fail('auth/user-not-found');
      console.info('[demo] PIN reset code: 123456');
      return mask(found[0]);
    },
    async confirmReset(login, code, pin, hint) {
      await pause();
      const found = find(login);
      if (!found || code !== '123456') return fail('auth/invalid-action-code');
      const bad = pinProblem(pin) || hintProblem(hint, pin);
      if (bad) fail('auth/weak-pin', bad);
      const all = users();
      Object.assign(all[found[0]], { pin, hint: hint.trim(), wrong: 0 });
      write(USERS, all);
      write(SESSION, found[0]);
      emit();
    },
    async loadProfile(uid) {
      await pause();
      return read<Record<string, Profile>>(PROFILES, {})[uid] ?? null;
    },
    async saveProfile(uid, fields) {
      const all = read<Record<string, Profile>>(PROFILES, {});
      all[uid] = { ...all[uid], ...fields };
      write(PROFILES, all);
    },
  };
}
