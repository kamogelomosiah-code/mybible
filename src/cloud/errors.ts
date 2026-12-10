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
      return typeof left === 'number' && left <= 3 ? `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left before a short lock` : 'Wrong email, username or PIN';
    }
    case 'auth/user-not-found':
      return 'We couldn’t find an account with that email or username';
    case 'auth/invalid-email':
      return 'Enter a valid email address';
    // The server explains these rules in its own words.
    case 'auth/weak-pin':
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
      return 'That code is wrong or has expired';
    case 'email/not-configured':
      return 'Email isn’t set up on this site yet';
    case 'server/storage-unavailable':
      return 'Can’t reach the saved data right now. Try again in a moment';
    default:
      return 'Something went wrong. Please try again';
  }
}

export const validEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email.trim());

/** Checks for signing in that can be done before asking the server. Returns a message, or null when fine. */
export function checkSignIn(login: string, pin: string): string | null {
  if (!login.trim()) return 'Enter your email or username';
  if (!pin) return 'Enter your PIN';
  if (!/^\d+$/.test(pin)) return 'Your PIN is numbers only';
  return null;
}

/** Checks for signing up. Returns a message, or null when fine. */
export function checkSignUp(input: { name: string; username: string; email: string; pin: string; hint: string }): string | null {
  return nameProblem(input.name) || usernameProblem(input.username) || (validEmail(input.email) ? '' : 'Enter a valid email address') || pinProblem(input.pin) || hintProblem(input.hint, input.pin) || null;
}
