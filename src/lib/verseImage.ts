// A plain, minimal picture of a verse: soft background, the words in Lora, the reference underneath.
// Drawn on a canvas in the browser (no AI), so the words are always exactly the Bible text.

export type VerseStyle = 'paper' | 'sand' | 'sage' | 'sky' | 'night' | 'lavender' | 'rose' | 'ocean' | 'mint' | 'sunset';
export type ImageFormat = 'square' | 'story';

export interface StyleDef {
  id: VerseStyle;
  label: string;
  bg: string;
  ink: string;
  accent: string;
  muted: string;
}

export const VERSE_STYLES: StyleDef[] = [
  { id: 'paper', label: 'Paper', bg: '#faf8f5', ink: '#1f1d1a', accent: '#8b6f47', muted: '#7a746b' },
  { id: 'sand', label: 'Sand', bg: '#efe5d5', ink: '#2b241b', accent: '#8b6f47', muted: '#7d6f5d' },
  { id: 'sage', label: 'Sage', bg: '#e4e9e0', ink: '#1f2a1f', accent: '#55704f', muted: '#66745f' },
  { id: 'sky', label: 'Sky', bg: '#e3eaf1', ink: '#1b2633', accent: '#4c6a8a', muted: '#637487' },
  { id: 'night', label: 'Night', bg: '#161616', ink: '#ededed', accent: '#c9a877', muted: '#9a958d' },
  { id: 'lavender', label: 'Lavender', bg: '#eee8ff', ink: '#211a33', accent: '#57428a', muted: '#5a5367' },
  { id: 'rose', label: 'Rose', bg: '#fce4ec', ink: '#35151f', accent: '#87354b', muted: '#62404a' },
  { id: 'ocean', label: 'Ocean', bg: '#dff3f5', ink: '#102b30', accent: '#13616d', muted: '#3e5b5f' },
  { id: 'mint', label: 'Mint', bg: '#e3f2e6', ink: '#183021', accent: '#2f6842', muted: '#3d5b47' },
  { id: 'sunset', label: 'Sunset', bg: '#fff0dc', ink: '#3a2412', accent: '#8a4c17', muted: '#654a31' },
];
export const STYLE_BY_ID = Object.fromEntries(VERSE_STYLES.map((s) => [s.id, s])) as Record<VerseStyle, StyleDef>;
export const isVerseStyle = (v: unknown): v is VerseStyle => typeof v === 'string' && Object.hasOwn(STYLE_BY_ID, v);

export const FORMATS: Record<ImageFormat, { width: number; height: number; label: string }> = {
  square: { width: 1080, height: 1080, label: 'Square' },
  story: { width: 1080, height: 1920, label: 'Story' },
};

/** Scripts written without spaces between words, which may break between any two characters. */
const NO_SPACES = /[⺀-鿿豈-﫿＀-￯฀-๿]/;

/** Breaks text into lines no wider than maxWidth. `measure` gives the width of a string at the current font. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  const pushPieces = (word: string) => {
    // A word (or a run of CJK text) too long for a line is broken between characters.
    for (const ch of Array.from(word)) {
      if (line && measure(line + ch) > maxWidth) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
  };
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) line = candidate;
    else if (NO_SPACES.test(word) || measure(word) > maxWidth) {
      if (line && !NO_SPACES.test(word)) {
        lines.push(line);
        line = '';
      } else if (line) line += ' ';
      pushPieces(word);
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export interface Layout {
  fontSize: number;
  lineHeight: number;
  lines: string[];
}

/** The largest text size (within limits) at which the verse fits the box. */
export function layoutVerse(text: string, box: { width: number; height: number }, measureAt: (s: string, size: number) => number, sizes = { max: 76, min: 26 }): Layout {
  for (let size = sizes.max; size >= sizes.min; size -= 2) {
    const lines = wrapText(text, box.width, (s) => measureAt(s, size));
    const lineHeight = Math.round(size * 1.45);
    if (lines.length * lineHeight <= box.height) return { fontSize: size, lineHeight, lines };
  }
  // Very long passages: smallest size, and cut with an ellipsis so it never spills off the picture.
  const size = sizes.min;
  const lineHeight = Math.round(size * 1.45);
  const max = Math.max(1, Math.floor(box.height / lineHeight));
  const lines = wrapText(text, box.width, (s) => measureAt(s, size));
  if (lines.length > max) {
    lines.length = max;
    lines[max - 1] = `${lines[max - 1].replace(/[\s,.;:]+$/, '')}…`;
  }
  return { fontSize: size, lineHeight, lines };
}

export interface VerseImageInput {
  text: string;
  reference: string;
  /** e.g. "BSB" */
  translation: string;
  style: VerseStyle;
  format: ImageFormat;
  /** Small label at the top, such as "Verse of the day". */
  label?: string;
  /** Shown small at the bottom, e.g. the site name. */
  footer?: string;
  dir?: 'ltr' | 'rtl';
  lang?: string;
}

const SERIF = '"Lora Variable", Georgia, "Times New Roman", serif';
const SANS = 'Poppins, system-ui, -apple-system, "Segoe UI", sans-serif';

async function fontsReady() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([document.fonts.load(`400 48px ${SERIF}`), document.fonts.load(`600 28px ${SANS}`), document.fonts.load(`500 24px ${SANS}`)]).catch(() => {});
}

/** Draws the picture and returns it as a PNG. */
export async function renderVerseImage(input: VerseImageInput): Promise<Blob> {
  await fontsReady();
  const { width, height } = FORMATS[input.format];
  const s = STYLE_BY_ID[input.style] ?? VERSE_STYLES[0];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = s.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (input.dir === 'rtl') ctx.direction = 'rtl';

  const pad = 120;
  const story = input.format === 'story';
  const box = { width: width - pad * 2, height: story ? 1000 : 560 };
  // No quote marks around the verse: many verses have their own, and the plain words read best.
  const layout = layoutVerse(
    input.text.trim(),
    box,
    (str, size) => {
      ctx.font = `400 ${size}px ${SERIF}`;
      return ctx.measureText(str).width;
    },
    story ? { max: 88, min: 28 } : undefined,
  );

  // Everything sits as one block in the middle: label, verse, a short rule, reference.
  const labelH = input.label ? 90 : 0;
  const textH = layout.lines.length * layout.lineHeight;
  const blockH = labelH + textH + 70 + 40;
  let y = Math.round((height - blockH) / 2);

  if (input.label) {
    ctx.fillStyle = s.accent;
    ctx.font = `600 26px ${SANS}`;
    ctx.letterSpacing = '6px';
    ctx.fillText(input.label.toUpperCase(), width / 2, y + 26);
    ctx.letterSpacing = '0px';
    y += labelH;
  }

  ctx.fillStyle = s.ink;
  ctx.font = `400 ${layout.fontSize}px ${SERIF}`;
  for (const line of layout.lines) {
    y += layout.lineHeight;
    ctx.fillText(line, width / 2, y - (layout.lineHeight - layout.fontSize) / 2);
  }

  y += 44;
  ctx.fillStyle = s.accent;
  ctx.fillRect(width / 2 - 28, y, 56, 4);
  y += 64;
  ctx.direction = 'ltr';
  ctx.fillStyle = s.ink;
  ctx.font = `600 32px ${SANS}`;
  ctx.fillText(`${input.reference} · ${input.translation}`, width / 2, y);

  if (input.footer) {
    ctx.fillStyle = s.muted;
    ctx.font = `500 24px ${SANS}`;
    ctx.fillText(input.footer, width / 2, height - (story ? 130 : 70));
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture'))), 'image/png'));
}

/** A file name such as "john-3-16.png". */
export const imageFileName = (reference: string) =>
  `${reference
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'verse'}.png`;
