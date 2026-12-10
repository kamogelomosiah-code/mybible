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
  username: string;
  email: string;
  /** 4 to 6 numbers. */
  pin: string;
  /** Optional words that remind the person of their PIN, shown on "Forgot your PIN?". */
  hint: string;
}

/** What "Forgot your PIN?" can show before any code is sent. */
export interface Recovery {
  hint: string;
  /** Masked, e.g. "du•••@gmail.com". */
  email: string;
  locked: boolean;
}

/** What the app needs from an account service. The server API implements it; a pretend version implements it for demos. */
export interface Cloud {
  /** Whether "Forgot your PIN?" can email a code on this site. */
  capabilities: { email: boolean };
  /** Called now and whenever the user signs in or out. Returns an unsubscribe function. */
  onUser(callback: (user: CloudUser | null) => void): () => void;
  signUp(input: SignUpInput): Promise<void>;
  /** Email or username, and the PIN. */
  signIn(login: string, pin: string): Promise<void>;
  signOut(): Promise<void>;
  /** The hint the person wrote at sign-up, for "Forgot your PIN?". */
  recover(login: string): Promise<Recovery>;
  /** Emails a 6-digit code for choosing a new PIN. Returns the masked email it went to. */
  sendResetCode(login: string): Promise<string>;
  /** Checks the emailed code, sets the new PIN (and hint) and signs the user in. */
  confirmReset(login: string, code: string, pin: string, hint: string): Promise<void>;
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
