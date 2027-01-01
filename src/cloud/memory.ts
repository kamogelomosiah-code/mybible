// A stand-in for the accounts server that keeps "accounts" in this browser's localStorage.
// It exists only so the sign-in screens can be tried quickly without any server (npm run dev:demo).
// It is compiled in only when the build sets VITE_CLOUD=memory (npm run dev:demo); real builds never include it.
import type { Profile } from '../lib/types.ts';
import { normalizeUsername } from '../lib/pin.ts';
import { passwordProblem } from './errors.ts';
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
  password?: string;
  wrong?: number;
}

export function createMemoryCloud(): Cloud {
  const listeners = new Set<(u: CloudUser | null) => void>();
  const resetTokens = new Map<string, string>();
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
  return {
    capabilities: { email: true },
    onUser(cb) {
      listeners.add(cb);
      queueMicrotask(() => cb(current()));
      return () => listeners.delete(cb);
    },
    async signUp({ name, email, password }) {
      await pause();
      const all = users();
      const key = email.trim().toLowerCase();
      if (all[key]) fail('auth/email-already-in-use');
      const bad = passwordProblem(password);
      if (bad) fail('auth/weak-pin', bad);
      all[key] = { uid: `demo-${Date.now().toString(36)}`, username: '', name, password };
      write(USERS, all);
      write(SESSION, key);
      emit();
    },
    async signIn(login, password) {
      await pause();
      const found = find(login);
      if (!found) return fail('auth/invalid-credential');
      const [key, u] = found;
      const all = users();
      if (u.password !== password) {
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
    async changePassword(currentPassword, newPassword) {
      await pause();
      const email = current()?.email;
      const bad = passwordProblem(newPassword);
      if (bad) fail('auth/weak-password', bad);
      const all = users();
      if (!email) return fail('auth/invalid-credential');
      const user = all[email];
      if (!user || user.password !== currentPassword) fail('auth/invalid-credential');
      user.password = newPassword;
      user.wrong = 0;
      write(USERS, all);
      emit();
    },
    async signOut() {
      localStorage.removeItem(SESSION);
      emit();
    },
    async sendResetLink(login) {
      await pause();
      const found = find(login);
      if (found) {
        const token = `demo-reset-${found[0]}`;
        resetTokens.set(token, found[0]);
        console.info(`[demo] password reset token: ${token}`);
      }
    },
    async confirmReset(token, password) {
      await pause();
      const email = resetTokens.get(token);
      if (!email) return fail('auth/invalid-action-code');
      const bad = passwordProblem(password);
      if (bad) fail('auth/weak-pin', bad);
      const all = users();
      Object.assign(all[email], { password, wrong: 0 });
      write(USERS, all);
      write(SESSION, email);
      resetTokens.delete(token);
      emit();
    },
    async passkeyRegisterOptions() {
      return fail('passkey/not-supported', 'Passkeys need the live account server');
    },
    async passkeyRegister() {
      return fail('passkey/not-supported', 'Passkeys need the live account server');
    },
    async passkeySignInOptions() {
      return fail('passkey/not-supported', 'Passkeys need the live account server');
    },
    async passkeySignIn() {
      return fail('passkey/not-supported', 'Passkeys need the live account server');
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
