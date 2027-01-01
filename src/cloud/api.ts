import type { Profile } from '../lib/types.ts';
import type { Cloud, CloudUser } from './types.ts';

export const TOKEN_KEY = 'app.token';

export interface ServerInfo {
  accounts?: boolean;
  email?: boolean;
  ai?: boolean;
  community?: boolean;
  plans?: boolean;
  /** Chapter overviews (AI, saved once per chapter). */
  guides?: boolean;
  /** "Reading now" counts. */
  presence?: boolean;
  likes?: boolean;
}
type Info = ServerInfo;

let infoPromise: Promise<ServerInfo | null> | null = null;

/** What this site's server offers (accounts, AI). Asked once; null when there is no server (e.g. a static host with no VITE_API_URL). */
export function serverInfo(base: string, timeoutMs = 60_000): Promise<ServerInfo | null> {
  infoPromise ??= (async () => {
    try {
      const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(timeoutMs), headers: { Accept: 'application/json' } });
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return null;
      return (await res.json()) as ServerInfo;
    } catch {
      return null;
    }
  })();
  return infoPromise;
}

/** Asks the server whether accounts are switched on. Null means no: the app then works without sign-in. */
export async function probeAccounts(base: string): Promise<Info | null> {
  const info = await serverInfo(base);
  return info?.accounts ? info : null;
}

/** Sign-in and saved places through the site's own API (which stores them in MasterAPI). */
export function createApiCloud(base: string, info: Info): Cloud {
  const listeners = new Set<(u: CloudUser | null) => void>();
  let user: CloudUser | null = null;
  let started = false;

  const token = () => localStorage.getItem(TOKEN_KEY);
  const emit = () => listeners.forEach((cb) => cb(user));
  const setSession = (t: string | null, u: CloudUser | null) => {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
    user = u;
    emit();
  };

  async function request<T>(method: string, path: string, body?: unknown, auth = false): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${base}${path}`, {
        method,
        headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(auth && token() ? { Authorization: `Bearer ${token()}` } : {}) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw { code: 'auth/network-request-failed' };
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = data?.error ?? {};
      if (auth && res.status === 401 && err.code === 'auth/unauthenticated') setSession(null, null);
      throw { code: err.code || 'server/error', message: typeof err.message === 'string' ? err.message : undefined, triesLeft: err.triesLeft };
    }
    return data as T;
  }

  const enter = (r: { token: string; user: CloudUser }) => setSession(r.token, r.user);

  async function restore() {
    if (token()) {
      try {
        user = (await request<{ user: CloudUser }>('GET', '/api/auth/me', undefined, true)).user;
      } catch {
        user = null; // expired (the token was dropped), or offline (it is kept, so a reload signs back in)
      }
    }
    emit();
  }

  return {
    capabilities: { email: Boolean(info.email) },
    onUser(callback) {
      listeners.add(callback);
      if (!started) {
        started = true;
        void restore();
      } else callback(user);
      return () => listeners.delete(callback);
    },
    async signUp(input) {
      enter(await request('POST', '/api/auth/signup', input));
    },
    async signIn(login, password) {
      enter(await request('POST', '/api/auth/signin', { login, password, pin: password }));
    },
    async changePassword(currentPassword, newPassword) {
      enter(await request('POST', '/api/auth/password', { currentPassword, newPassword }, true));
    },
    async signOut() {
      await request('POST', '/api/auth/signout', {}, true).catch(() => {}); // ends it on the server too, when online
      setSession(null, null);
    },
    async sendResetLink(login, returnTo) {
      await request('POST', '/api/auth/reset', { login, returnTo });
    },
    async confirmReset(token, password) {
      enter(await request('POST', '/api/auth/reset/confirm', { token, password }));
    },
    async passkeyRegisterOptions() {
      return request<Record<string, unknown>>('POST', '/api/auth/passkey/register/options', {}, true);
    },
    async passkeyRegister(challenge, response) {
      await request('POST', '/api/auth/passkey/register/verify', { challenge, response }, true);
    },
    async passkeySignInOptions() {
      return request<Record<string, unknown>>('POST', '/api/auth/passkey/signin/options', {});
    },
    async passkeySignIn(challenge, response) {
      enter(await request('POST', '/api/auth/passkey/signin/verify', { challenge, response }));
    },
    async loadProfile() {
      return (await request<{ profile: Profile }>('GET', '/api/profile', undefined, true)).profile;
    },
    async saveProfile(_uid, fields) {
      await request('PUT', '/api/profile', fields, true);
    },
  };
}
