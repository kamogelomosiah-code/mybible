import type { Profile } from '../lib/types.ts';

export interface CloudUser {
  uid: string;
  email: string;
  username?: string;
  name?: string;
}

export interface SignUpInput {
  /** First and last name (others see "Thandi M."). */
  name: string;
  username?: string;
  email: string;
  /** A simple password of at least 8 characters. */
  password: string;
  /** Legacy PIN fields remain accepted by older servers. */
  pin?: string;
  hint?: string;
}

/** What the app needs from an account service. The server API implements it; a pretend version implements it for demos. */
export interface Cloud {
  /** Whether password recovery can email a link on this site. */
  capabilities: { email: boolean };
  /** Called now and whenever the user signs in or out. Returns an unsubscribe function. */
  onUser(callback: (user: CloudUser | null) => void): () => void;
  signUp(input: SignUpInput): Promise<void>;
  /** Email, and a password. Older servers may still accept a PIN. */
  signIn(login: string, password: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  signOut(): Promise<void>;
  /** Emails a one-time password reset link without revealing whether the account exists. */
  sendResetLink(login: string, returnTo?: string): Promise<void>;
  /** Checks the emailed link token and sets a new password. */
  confirmReset(token: string, password: string): Promise<void>;
  passkeyRegisterOptions(): Promise<Record<string, unknown>>;
  passkeyRegister(challenge: string, response: unknown): Promise<void>;
  passkeySignInOptions(): Promise<Record<string, unknown>>;
  passkeySignIn(challenge: string, response: unknown): Promise<void>;
  loadProfile(uid: string): Promise<Profile | null>;
  /** Merges these fields into the user's record. */
  saveProfile(uid: string, fields: Profile): Promise<void>;
}

/** Errors carry codes such as "auth/email-already-in-use"; the accounts server uses the same ones. */
export interface CloudError {
  code?: string;
  /** The server's own words, used where it explains a rule (a PIN that is too easy, a taken username). */
  message?: string;
  /** Wrong PINs left before the account is locked for a while. */
  triesLeft?: number;
}
