// Keeping the community clean: real-looking names, and no vulgar or hateful words in what people share.
// Words that appear in the Bible itself (hell, damn, ass, bastard, whore, harlot…) are not blocked, so readers can quote it.
// The word list catches the obvious; when an AI is set up, it also reviews each note (see aiCheck).

/** Clearly vulgar or hateful words, matched as whole words after undoing common disguises (f*ck, sh1t, a$$…). */
const WORDS = [
  'fuck', 'fucks', 'fucked', 'fucker', 'fuckers', 'fucking', 'fuckin', 'fck', 'fcking', 'fuk', 'fuking', 'fking', 'motherfucker', 'mf', 'wtf', 'stfu',
  'shit', 'shits', 'shitty', 'shitting', 'bullshit', 'bs', 'cunt', 'cunts', 'twat', 'twats', 'bitch', 'bitches', 'bitchy', 'biatch',
  'dick', 'dicks', 'dickhead', 'cock', 'cocks', 'cocksucker', 'pussy', 'pussies', 'prick', 'pricks', 'wanker', 'wank', 'jerkoff', 'jackass',
  'asshole', 'assholes', 'arsehole', 'arse', 'dumbass', 'slut', 'sluts', 'slutty', 'skank', 'hoe', 'hoes', 'porn', 'porno', 'nude', 'nudes',
  'sex', 'sexy', 'boobs', 'tits', 'titties', 'dildo', 'horny', 'blowjob', 'handjob', 'rape', 'rapist', 'retard', 'retarded',
  'nigger', 'niggers', 'nigga', 'niggas', 'faggot', 'faggots', 'fag', 'fags', 'dyke', 'tranny', 'spic', 'chink', 'kike', 'wetback', 'coon',
  'kaffir', 'kaffer', 'k4ffir', 'hotnot', 'boesman',
  // South African slang
  'poes', 'fok', 'fokken', 'fokof', 'naai', 'msunu', 'masepa', 'doos', 'moffie',
];
const BLOCKED = new Set(WORDS);
/** Caught even inside longer words ("fuckingidiot"): none of these occur inside ordinary English or Bible words. */
const INSIDE = ['fuck', 'nigger', 'nigga', 'faggot', 'motherf', 'cocksuck', 'blowjob', 'kaffir'];

/** Undo common disguises: case, accents, leetspeak, symbols inside words, letters repeated for effect. */
export function normalize(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[0134578@$!|]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' })[c])
    .replace(/(\p{L})[*._\-]+(?=\p{L})/gu, '$1') // f*ck, s.h.i.t, f-u-c-k
    .replace(/(\p{L})\1{2,}/gu, '$1$1'); // fuuuuck -> fuuck
}

/** True if the text has a blocked word. */
export function isVulgar(text) {
  const n = normalize(text);
  const squeezed = n.replace(/(\p{L})\1+/gu, '$1'); // fuuck -> fuck, shiit -> shit
  for (const form of [n, squeezed]) {
    for (const w of form.split(/[^\p{L}]+/u)) if (w && BLOCKED.has(w)) return true;
    const joined = form.replace(/[^\p{L}]+/gu, '');
    if (INSIDE.some((w) => joined.includes(w))) return true;
  }
  return false;
}

/** Names that pretend to be the site or nobody in particular. */
const NOT_NAMES = new Set(['admin', 'administrator', 'moderator', 'mod', 'support', 'staff', 'official', 'anonymous', 'anon', 'guest', 'user', 'test',
  'tester', 'nobody', 'unknown', 'none', 'null', 'undefined', 'someone', 'somebody', 'reader', 'daily', 'bible', 'god', 'jesus', 'christ', 'lord', 'satan', 'devil']);

/**
 * Checks a sharer's name: a first and a last name, in letters (any alphabet), with spaces, hyphens or apostrophes.
 * Returns an error message, or '' when the name is fine.
 */
export function nameProblem(raw) {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return 'Add your first and last name so others know who shared this';
  if (name.length > 40) return 'That name is too long';
  if (/[0-9@#/:_]|https?|www\./i.test(name)) return 'Use your real name, without numbers, links or symbols';
  if (!/^\p{L}[\p{L}\p{M}'’.-]*(?: \p{L}[\p{L}\p{M}'’.-]*)+$/u.test(name)) return 'Use your first and last name, for example Thandi Mokoena';
  const parts = name.split(' ');
  if (parts.some((p) => p.replace(/[^\p{L}]/gu, '').length < 1) || parts[0].replace(/[^\p{L}]/gu, '').length < 2) return 'Use your first and last name, for example Thandi Mokoena';
  if (parts.some((p) => /^(\p{L})\1+$/u.test(p.toLowerCase()))) return 'Use your real name';
  if (parts.some((p) => NOT_NAMES.has(p.toLowerCase().replace(/[^\p{L}]/gu, '')))) return 'Use your real name';
  if (isVulgar(name)) return 'Use your real name';
  return '';
}

/** How a name is shown on posts and plans: first name and last initial ("Thandi M."), for privacy. */
export function publicName(raw) {
  const parts = String(raw ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (parts.length < 2) return parts[0] || 'A reader';
  const last = parts.at(-1);
  return `${parts.slice(0, -1).join(' ')} ${Array.from(last)[0].toUpperCase()}.`;
}

const AI_CHECK_SYSTEM =
  'You moderate a friendly Christian Bible-reading community. Reply with exactly one word: BLOCK if the text contains vulgarity, sexual content, ' +
  'insults, hate, harassment, threats, spam or advertising; otherwise ALLOW. Quoting or discussing the Bible, sin, death or hard topics respectfully is ALLOW.';

/**
 * Asks the AI whether a note is fit to share. Returns true to block. If the AI can't be reached, the word list alone decides
 * (returns false), so sharing still works.
 */
export async function aiCheck(ai, text, log = console) {
  if (!ai || !text.trim()) return false;
  try {
    let out = '';
    const stream = await ai.stream({ prompt: `Text:\n"""${text.slice(0, 1500)}"""`, system: AI_CHECK_SYSTEM });
    for await (const piece of stream) {
      out += piece;
      if (out.length > 40) break;
    }
    return /^\W*block/i.test(out.trim());
  } catch (e) {
    log.warn?.('[moderation] AI check unavailable', e?.message);
    return false;
  }
}
