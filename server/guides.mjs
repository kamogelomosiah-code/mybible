// Chapter guides: a scannable overview of a chapter (or passage) shown before it is read: a headline, what happens,
// the background, how it unfolds, who is in it, key themes and verses, what to watch for and one question to carry.
// Written by the AI the first time anyone opens that chapter, then saved in MasterAPI and served to everyone after.
import { BOOK_NAMES } from './books.mjs';
import { CHAPTER_COUNT } from './plans.mjs';

const VERSION = 2;
export const GUIDE_SYSTEM = [
  'You write chapter overviews that help everyday readers get the most out of a Bible passage before they read it.',
  'They should feel like a wise, well-read friend giving a quick orientation: specific to THIS passage, never generic.',
  'Reply with JSON only, with no code fences, in exactly this shape:',
  '{"title": string, "summary": string, "background": string, "flow": [{"from": number, "to": number, "title": string}],',
  ' "people": [{"name": string, "note": string}], "themes": [string], "keyVerses": [{"verse": number, "why": string}],',
  ' "watchFor": [string], "together": string, "reflect": string}',
  'title: a fresh headline for the passage in 3 to 7 words (not just the book and chapter), e.g. "A midnight talk about new birth".',
  'summary: what happens and why it matters, in 2 or 3 short sentences.',
  'background: 1 or 2 sentences of setting a reader needs: where this sits in the book\'s story (what came just before), and any historical or cultural fact that unlocks it. Only well established facts.',
  'flow: the passage in 2 to 5 parts, in order, covering it from start to end without gaps; each part has its verse range and a 2 to 6 word title.',
  'people: up to 4 people (or groups) who matter here, each with a note of one short phrase on who they are or what they do here. Empty if none.',
  'themes: 2 to 4 key themes, 1 to 3 words each.',
  'keyVerses: the 2 or 3 most important verses (verse numbers from the text given), each "why" one short sentence on what it means.',
  'watchFor: 2 or 3 specific things to notice while reading: a repeated word, a contrast, a surprise, an echo of an earlier scripture. Each one short sentence and name verses where it helps, e.g. "Notice how often \\"light\\" appears (vv. 19 to 21)."',
  'together: the big idea of the passage in one sentence.',
  'reflect: one honest, personal question to carry while reading.',
  'Write plain, warm English that a 14 year old understands. Keep every field short: the whole overview is scanned in under a minute.',
  'For short passages, use fewer flow parts, people and watchFor items.',
  'Stay faithful to the text and to mainstream Christian scholarship; where traditions read it differently, say so briefly. Do not invent facts, dates or quotes. Do not preach.',
].join('\n');

const clip = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const list = (v) => (Array.isArray(v) ? v : []);

/** Reads the AI's reply. Returns a clean guide, or null when there is nothing usable. Every part but the summary is optional. */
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
  const inRange = (n) => Number.isInteger(n) && n >= from && n <= to;

  const keyVerses = [];
  for (const k of list(j.keyVerses)) {
    const verse = Number(k?.verse);
    if (!inRange(verse) || keyVerses.some((x) => x.verse === verse)) continue;
    const why = clip(k?.why, 280);
    if (why) keyVerses.push({ verse, why });
    if (keyVerses.length === 3) break;
  }

  // The outline: parts in order, inside the passage, not overlapping.
  const flow = [];
  for (const f of list(j.flow)) {
    const a = Number(f?.from);
    const b = Number(f?.to ?? f?.from);
    const title = clip(f?.title, 60);
    if (!title || !inRange(a) || !inRange(b) || b < a) continue;
    if (flow.length && a <= flow[flow.length - 1].to) continue;
    flow.push({ from: a, to: b, title });
    if (flow.length === 6) break;
  }

  const people = [];
  for (const p of list(j.people)) {
    const name = clip(p?.name, 40);
    const note = clip(p?.note, 120);
    if (name && !people.some((x) => x.name.toLowerCase() === name.toLowerCase())) people.push({ name, note });
    if (people.length === 5) break;
  }

  const strings = (v, max, n) => [...new Set(list(v).map((x) => clip(x, max)).filter(Boolean))].slice(0, n);
  const guide = {
    summary,
    keyVerses: keyVerses.sort((a, b) => a.verse - b.verse),
    together: clip(j.together, 400),
  };
  const title = clip(j.title, 70);
  const background = clip(j.background, 450);
  const themes = strings(j.themes, 32, 4);
  const watchFor = strings(j.watchFor, 220, 3);
  const reflect = clip(j.reflect, 200);
  if (title) guide.title = title;
  if (background) guide.background = background;
  if (flow.length > 1) guide.flow = flow;
  if (people.length) guide.people = people;
  if (themes.length) guide.themes = themes;
  if (watchFor.length) guide.watchFor = watchFor;
  if (reflect) guide.reflect = reflect;
  return guide;
}

/** The text sent to the AI: where the passage sits, the end of the chapter before (so it can say what came just before), and the passage itself. */
export function guidePrompt({ book, chapter, verses, from, to, before = null, chapters = 0 }) {
  const lines = [];
  let size = 0;
  for (let v = from; v <= to; v++) {
    const t = verses[v - 1];
    if (!t) continue;
    const line = `${v} ${t}`;
    if (size + line.length > 12000) break;
    lines.push(line);
    size += line.length;
  }
  const whole = from === 1 && to === verses.length;
  const ref = `${BOOK_NAMES[book]} ${chapter}${whole ? '' : `:${from}–${to}`}`;
  const where = chapters ? `Chapter ${chapter} of ${chapters} in ${BOOK_NAMES[book]}.` : '';
  const lead = from > 1
    ? `Just before (${BOOK_NAMES[book]} ${chapter}:${Math.max(1, from - 3)}–${from - 1}):\n${verses.slice(Math.max(0, from - 4), from - 1).join(' ')}`
    : before?.length
      ? `End of the chapter before (${BOOK_NAMES[book]} ${chapter - 1}):\n${before.slice(-3).join(' ')}`
      : '';
  return [where, lead, `${ref} (Berean Standard Bible), verse by verse:\n${lines.join('\n')}`].filter(Boolean).join('\n\n');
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
    const before = from === 1 && chapter > 1 ? bibleText(book, chapter - 1) : null;
    const prompt = guidePrompt({ book, chapter, verses, from, to, before, chapters: CHAPTER_COUNT[book] });
    let out = '';
    for await (const piece of await ai.stream({ prompt, system: GUIDE_SYSTEM, maxTokens: 1400 })) out += piece;
    return parseGuide(out, { from, to });
  }

  /** A guide that is already written (memory or store), without asking the AI. Used to ground Explain in the chapter. */
  async function peek(book, chapter) {
    if (!Object.hasOwn(CHAPTER_COUNT, book) || !Number.isInteger(chapter)) return null;
    const verses = bibleText(book, chapter);
    if (!verses?.length) return null;
    const key = keyOf(book, chapter, 1, verses.length, true);
    if (memory.has(key)) return memory.get(key);
    const saved = await master.kvGet(key).catch(() => null);
    if (saved?.summary) memory.set(key, saved);
    return saved?.summary ? saved : null;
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

  return { get, peek };
}
