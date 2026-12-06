// A stand-in for the accounts server that keeps "accounts" in this browser's localStorage.
// It exists only so the sign-in screens can be tried quickly without any server (npm run dev:demo).
// It is compiled in only when the build sets VITE_CLOUD=memory (npm run dev:demo); real builds never include it.
import type { Profile } from '../lib/types.ts';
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
const fail = (code: string): never => {
  throw { code };
};
const pause = () => new Promise((r) => setTimeout(r, 120));

interface Stored {
  uid: string;
  password: string;
}

export function createMemoryCloud(): Cloud {
  const listeners = new Set<(u: CloudUser | null) => void>();
  const current = (): CloudUser | null => {
    const email = read<string | null>(SESSION, null);
    const u = email ? read<Record<string, Stored>>(USERS, {})[email] : null;
    return email && u ? { uid: u.uid, email } : null;
  };
  const emit = () => listeners.forEach((cb) => cb(current()));

  return {
    capabilities: { email: true, google: false },
    onUser(cb) {
      listeners.add(cb);
      queueMicrotask(() => cb(current()));
      return () => listeners.delete(cb);
    },
    async signUp(email, password) {
      await pause();
      const users = read<Record<string, Stored>>(USERS, {});
      const key = email.trim().toLowerCase();
      if (users[key]) fail('auth/email-already-in-use');
      users[key] = { uid: `demo-${Date.now().toString(36)}`, password };
      write(USERS, users);
      write(SESSION, key);
      emit();
    },
    async signIn(email, password) {
      await pause();
      const key = email.trim().toLowerCase();
      const u = read<Record<string, Stored>>(USERS, {})[key];
      if (!u || u.password !== password) fail('auth/invalid-credential');
      write(SESSION, key);
      emit();
    },
    async signInWithGoogle(): Promise<CloudUser> {
      return fail('auth/google-not-configured');
    },
    async signOut() {
      localStorage.removeItem(SESSION);
      emit();
    },
    async resetPassword() {
      await pause();
    },
    async confirmReset() {
      await pause();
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
