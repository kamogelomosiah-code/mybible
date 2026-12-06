import type { Profile } from '../lib/types.ts';

export interface CloudUser {
  uid: string;
  email: string;
  name?: string;
}

/** What the app needs from an account service. The server API implements it; a pretend version implements it for demos. */
export interface Cloud {
  /** Whether "Forgot password?" works on this site. */
  capabilities: { email: boolean; google: boolean };
  /** Called now and whenever the user signs in or out. Returns an unsubscribe function. */
  onUser(callback: (user: CloudUser | null) => void): () => void;
  signUp(email: string, password: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signInWithGoogle(credential: string): Promise<CloudUser>;
  signOut(): Promise<void>;
  /** Emails a 6-digit code for choosing a new password. */
  resetPassword(email: string): Promise<void>;
  /** Checks the emailed code, sets the new password and signs the user in. */
  confirmReset(email: string, code: string, password: string): Promise<void>;
  loadProfile(uid: string): Promise<Profile | null>;
  /** Merges these fields into the user's record. */
  saveProfile(uid: string, fields: Profile): Promise<void>;
}

/** Errors carry codes such as "auth/email-already-in-use"; the accounts server uses the same ones. */
export interface CloudError {
  code?: string;
}
