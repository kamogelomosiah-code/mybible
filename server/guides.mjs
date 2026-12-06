// Chapter guides: a short overview of a chapter (or passage), its key verses and what they mean together.
// Written by the AI the first time anyone opens that chapter, then saved in MasterAPI and served to everyone after.
import { BOOK_NAMES } from './books.mjs';
import { CHAPTER_COUNT } from './plans.mjs';

const VERSION = 1;
export const GUIDE_SYSTEM =
  'You write short reading guides that help everyday readers understand the Bible. Reply with JSON only, with no code fences, in this shape: ' +
  '{"summary": string, "keyVerses": [{"verse": number, "why": string}], "together": string}. ' +
  'summary: what is happening in the passage and why it matters, in 2 or 3 short sentences of plain, warm English. ' +
  'keyVerses: the 2 or 3 most important verses of the passage (verse numbers from the text given), each "why" one short sentence on what it means. ' +
  'together: one or two sentences on how those verses fit together and what the passage teaches as a whole. ' +
  'Stay faithful to the text and to mainstream Christian scholarship. Do not invent facts. Do not preach.';

const clip = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Reads the AI's reply. Returns a clean guide, or null when there is nothing usable. */
export function parseGuide(reply, { from, to }) {
  const raw = String(reply ?? '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  let j = null;
  if (start >= 0 && end > start) {
    try {
      j = JSON.parse(raw.slice(start, end + 1));
    } catch {
      j = null;
    }
  }
  if (!j || typeof j !== 'object') {
    const summary = clip(raw.replace(/[{}"[\]]/g, ''), 700);
    return summary ? { summary, keyVerses: [], together: '' } : null;
  }
  const summary = clip(j.summary, 700);
  if (!summary) return null;
  const keyVerses = [];
  for (const k of Array.isArray(j.keyVerses) ? j.keyVerses : []) {
    const verse = Number(k?.verse);
    if (!Number.isInteger(verse) || verse < from || verse > to || keyVerses.some((x) => x.verse === verse)) continue;
    const why = clip(k?.why, 280);
    if (why) keyVerses.push({ verse, why });
    if (keyVerses.length === 3) break;
  }
  return { summary, keyVerses: keyVerses.sort((a, b) => a.verse - b.verse), together: clip(j.together, 400) };
}

/**
 * @param ai        { stream({prompt, system}) } – the same AI as Explain
 * @param master    MasterAPI client (kvGet / kvPut) for saving guides
 * @param bibleText (book, chapter) => string[] | null – the BSB text, so the guide is written from the passage itself
 */
export function createGuides({ ai, master, bibleText, now = () => Date.now(), log = console }) {
  const memory = new Map();
  const making = new Map();

  const keyOf = (book, chapter, from, to, whole) => `bible-guide-v${VERSION}-${book}-${chapter}${whole ? '' : `-${from}-${to}`}`;

  async function generate(book, chapter, verses, from, to) {
    const lines = [];
    let size = 0;
    for (let v = from; v <= to; v++) {
      const t = verses[v - 1];
      if (!t) continue;
      const line = `${v} ${t}`;
      if (size + line.length > 9000) break;
      lines.push(line);
      size += line.length;
    }
    const ref = `${BOOK_NAMES[book]} ${chapter}${from > 1 || to < verses.length ? `:${from}–${to}` : ''}`;
    const prompt = `${ref} (Berean Standard Bible), verse by verse:\n${lines.join('\n')}`;
    let out = '';
    for await (const piece of await ai.stream({ prompt, system: GUIDE_SYSTEM })) out += piece;
    return parseGuide(out, { from, to });
  }

  /** The guide for a chapter, or for verses from–to of it. `canWrite` says whether a new one may be written now (rate limit). */
  async function get(book, chapter, { from, to } = {}, canWrite = () => true) {
    if (!Object.hasOwn(CHAPTER_COUNT, book) || !Number.isInteger(chapter) || chapter < 1 || chapter > CHAPTER_COUNT[book]) return { status: 404 };
    const verses = bibleText(book, chapter);
    if (!verses?.length) return { status: 404 };
    const a = Math.max(1, Math.min(from || 1, verses.length));
    const b = Math.max(a, Math.min(to || verses.length, verses.length));
    const whole = a === 1 && b === verses.length;
    const key = keyOf(book, chapter, a, b, whole);
    if (memory.has(key)) return { guide: memory.get(key) };
    const saved = await master.kvGet(key).catch(() => null);
    if (saved?.summary) {
      memory.set(key, saved);
      return { guide: saved };
    }
    if (making.has(key)) return { guide: await making.get(key) };
    if (!canWrite()) return { status: 429 };
    const job = (async () => {
      const g = await generate(book, chapter, verses, a, b);
      if (!g) return null;
      const guide = { ...g, book, chapter, from: a, to: b, createdAt: now() };
      memory.set(key, guide);
      await master.kvPut(key, guide).catch((e) => log.warn?.('[guides] could not save', e?.message));
      return guide;
    })();
    making.set(key, job);
    try {
      const guide = await job;
      return guide ? { guide } : { status: 502 };
    } finally {
      making.delete(key);
    }
  }

  return { get };
}
