// Rules for usernames, PINs and PIN hints. The server checks the same rules (server/accounts.mjs; pin.test.ts keeps the
// two in step); this copy lets the app say what is wrong before anything is sent.

export const PIN_MIN = 4;
export const PIN_MAX = 6;
const RESERVED = new Set(['admin', 'administrator', 'moderator', 'support', 'staff', 'official', 'root', 'system', 'bible', 'dailybible', 'god', 'jesus', 'christ', 'lord', 'me', 'you', 'null', 'undefined', 'api', 'help']);

export const normalizeUsername = (u: string) => String(u ?? '').trim().replace(/^@/, '').toLowerCase();

/** What is wrong with a username, or '' when it is fine. */
export function usernameProblem(raw: string): string {
  const u = normalizeUsername(raw);
  if (!u) return 'Choose a username';
  if (u.length < 3) return 'Your username needs at least 3 characters';
  if (u.length > 20) return 'Keep your username to 20 characters';
  if (!/^[a-z][a-z0-9._]*$/.test(u)) return 'Use letters, numbers, dots or underscores, starting with a letter';
  if (/[._]{2}|[._]$/.test(u)) return 'That username doesn’t work. Try another';
  if (RESERVED.has(u.replace(/[._]/g, ''))) return 'That username is taken';
  return '';
}

/** What is wrong with a PIN, or '' when it is fine. */
export function pinProblem(raw: string): string {
  const pin = String(raw ?? '');
  if (!/^\d+$/.test(pin)) return 'Your PIN is numbers only';
  if (pin.length < PIN_MIN || pin.length > PIN_MAX) return `Use ${PIN_MIN} to ${PIN_MAX} numbers`;
  if (/^(\d)\1+$/.test(pin)) return 'That PIN is too easy to guess. Avoid repeating one number';
  const steps = [...pin].slice(1).map((d, i) => (Number(d) - Number(pin[i]) + 10) % 10);
  if (steps.every((s) => s === 1) || steps.every((s) => s === 9)) return 'That PIN is too easy to guess. Avoid counting up or down';
  return '';
}

/** What is wrong with a PIN hint, or ''. Optional, short, and it must not give the PIN away. */
export function hintProblem(raw: string, pin: string): string {
  const hint = String(raw ?? '').trim();
  if (!hint) return '';
  if (hint.length > 80) return 'Keep your hint under 80 characters';
  const digits = hint.replace(/\D/g, '');
  const reversed = [...String(pin)].reverse().join('');
  if (pin && (digits.includes(String(pin)) || digits.includes(reversed))) return 'Your hint can’t contain the PIN itself';
  if (/\d{3,}/.test(hint)) return 'Leave long numbers out of your hint, so it doesn’t give the PIN away';
  return '';
}
