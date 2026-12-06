import type { CloudError } from './types.ts';

/** Short, plain messages for the sign-in screen. */
export function friendlyAuthError(error: unknown): string {
  switch ((error as CloudError | null)?.code) {
    case 'auth/email-already-in-use':
      return 'That email is already registered';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'Wrong email or password';
    case 'auth/invalid-email':
      return 'Enter a valid email address';
    case 'auth/weak-password':
      return 'Password must be at least 8 characters';
    case 'auth/too-many-requests':
      return 'Too many tries. Please wait a few minutes';
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again';
    case 'auth/invalid-google-credential':
    case 'auth/unverified-google-account':
      return 'Google sign-in could not be verified. Please try again';
    case 'auth/google-not-configured':
      return 'Google sign-in is not set up for this site yet';
    case 'auth/invalid-action-code':
      return 'That code is wrong or has expired';
    case 'email/not-configured':
      return 'Email isn’t set up on this site yet';
    case 'server/storage-unavailable':
      return 'Can’t reach the saved data right now. Try again in a moment';
    default:
      return 'Something went wrong. Please try again';
  }
}

export const MIN_PASSWORD = 8;

/** Checks that can be done before asking the server. Returns a message, or null when fine. */
export function checkCredentials(email: string, password: string, creating: boolean): string | null {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email address';
  if (creating && password.length < MIN_PASSWORD) return 'Password must be at least 8 characters';
  if (!password) return 'Enter your password';
  return null;
}
