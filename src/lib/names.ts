// Names on what readers share: a real first and last name. The server checks the same rules (server/moderation.mjs)
// and also turns away rude words; this copy lets the app say what is wrong before anything is sent.

const NOT_NAMES = new Set(['admin', 'administrator', 'moderator', 'mod', 'support', 'staff', 'official', 'anonymous', 'anon', 'guest', 'user', 'test',
  'tester', 'nobody', 'unknown', 'none', 'null', 'undefined', 'someone', 'somebody', 'reader', 'daily', 'bible', 'god', 'jesus', 'christ', 'lord', 'satan', 'devil']);

const tidy = (raw: string) => String(raw ?? '').replace(/\s+/g, ' ').trim();

/** What is wrong with a sharer's name, or '' when it looks like a real first and last name. */
export function nameProblem(raw: string): string {
  const name = tidy(raw);
  if (!name) return 'Add your first and last name so others know who shared this';
  if (name.length > 40) return 'That name is too long';
  if (/[0-9@#/:_]|https?|www\./i.test(name)) return 'Use your real name, without numbers, links or symbols';
  if (!/^\p{L}[\p{L}\p{M}'’.-]*(?: \p{L}[\p{L}\p{M}'’.-]*)+$/u.test(name)) return 'Use your first and last name, for example Thandi Mokoena';
  const parts = name.split(' ');
  if (parts.some((p) => p.replace(/[^\p{L}]/gu, '').length < 1) || parts[0].replace(/[^\p{L}]/gu, '').length < 2) return 'Use your first and last name, for example Thandi Mokoena';
  if (parts.some((p) => /^(\p{L})\1+$/u.test(p.toLowerCase()))) return 'Use your real name';
  if (parts.some((p) => NOT_NAMES.has(p.toLowerCase().replace(/[^\p{L}]/gu, '')))) return 'Use your real name';
  return '';
}

/** How others see a name: first name and last initial ("Thandi M."). */
export function publicName(raw: string): string {
  const parts = tidy(raw).split(' ').filter(Boolean);
  if (parts.length < 2) return parts[0] || 'A reader';
  return `${parts.slice(0, -1).join(' ')} ${Array.from(parts.at(-1)!)[0].toUpperCase()}.`;
}
