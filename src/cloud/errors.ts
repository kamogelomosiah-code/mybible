import { nameProblem } from '../lib/names.ts';
import { hintProblem, pinProblem, usernameProblem } from '../lib/pin.ts';
import type { CloudError } from './types.ts';

/** Short, plain messages for the sign-in screens. */
export function friendlyAuthError(error: unknown): string {
  const e = error as CloudError | null;
  switch (e?.code) {
    case 'auth/email-already-in-use':
      return 'That email already has an account. Sign in instead';
    case 'auth/username-taken':
      return 'That username is taken. Try another';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/invalid-login-credentials': {
      const left = e.triesLeft;
      return typeof left === 'number' && left <= 3 ? `Wrong password. ${left} ${left === 1 ? 'try' : 'tries'} left before a short lock` : 'Wrong email or password';
    }
    case 'auth/user-not-found':
      return 'We couldn’t find an account with that email or username';
    case 'auth/invalid-email':
      return 'Enter a valid email address';
    // The server explains these rules in its own words.
    case 'auth/weak-pin':
    case 'auth/weak-password':
    case 'auth/invalid-username':
    case 'auth/bad-hint':
    case 'auth/locked':
    case 'share/bad-name':
      return e.message || 'Please check what you typed';
    case 'auth/too-many-requests':
      return 'Too many tries. Please wait a few minutes';
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again';
    case 'auth/invalid-action-code':
      return 'That reset link is invalid or has expired. Request another link and try again';
    case 'email/not-configured':
      return 'Email isn’t set up on this site yet';
    case 'email/send-failed':
      return 'We couldn’t send the reset link. Try again later';
    case 'server/storage-unavailable':
      return 'Can’t reach the saved data right now. Try again in a moment';
    default:
      return 'Something went wrong. Please try again';
  }
}

export const validEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email.trim());
export const passwordProblem = (password: string): string =>
  password.length < 8 ? 'Use at least 8 characters' : password.length > 128 ? 'Keep your password under 128 characters' : '';

/** Checks for signing in that can be done before asking the server. Returns a message, or null when fine. */
export function checkSignIn(login: string, password: string): string | null {
  if (!login.trim()) return 'Enter your email address';
  if (!validEmail(login)) return 'Enter a valid email address';
  if (!password) return 'Enter your password';
  if (password.length < 8 && !/^\d{4,6}$/.test(password)) return 'Use at least 8 characters';
  return null;
}

/** Checks for signing up. Returns a message, or null when fine. */
export function checkSignUp(input: { name: string; email: string; password: string }): string | null {
  return nameProblem(input.name) || (validEmail(input.email) ? '' : 'Enter a valid email address') || passwordProblem(input.password) || null;
}
