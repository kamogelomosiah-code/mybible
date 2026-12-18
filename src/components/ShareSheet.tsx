import { Check, Download, Link2, Send, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { APP_NAME } from '../config.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { createPost, feedChanged, useCommunityAvailable } from '../lib/community.ts';
import { link, postPath, readPath } from '../lib/router.ts';
import { FORMATS, imageFileName, renderVerseImage, STYLE_BY_ID, VERSE_STYLES, type ImageFormat, type VerseStyle } from '../lib/verseImage.ts';
import { ShareAs } from './ShareAs.tsx';
import { Sheet } from './Sheet.tsx';

interface Props {
  book: string;
  chapter: number;
  verses: number[];
  reference: string;
  text: string;
  translation: string;
  /** A small heading on the picture and the sheet, e.g. "Verse of the day". */
  label?: string;
  onClose: () => void;
  onPosted: () => void;
}

const STYLE_KEY = 'app.verseStyle';
const savedStyle = (): VerseStyle => {
  const v = typeof localStorage === 'undefined' ? null : localStorage.getItem(STYLE_KEY);
  return v && Object.hasOwn(STYLE_BY_ID, v) ? (v as VerseStyle) : 'paper';
};

/** The picture of the verse, redrawn when the look changes. */
function useVerseImage(input: Parameters<typeof renderVerseImage>[0]) {
  const [image, setImage] = useState<{ url: string; blob: Blob } | null>(null);
  const key = JSON.stringify(input);
  useEffect(() => {
    let live = true;
    let url = '';
    renderVerseImage(input).then(
      (blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setImage({ url, blob });
      },
      () => live && setImage(null),
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);
  return image;
}

/** Share chosen verses: as a plain picture, to the community with a thought, or as a link to a friend. */
export function ShareSheet({ book, chapter, verses, reference, text, translation, label, onClose, onPosted }: Props) {
  const community = useCommunityAvailable();
  const t = TRANSLATION_BY_ID[translation];
  const abbr = t?.abbr ?? translation;
  const [style, setStyle] = useState<VerseStyle>(savedStyle);
  const [format, setFormat] = useState<ImageFormat>('square');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [saved, setSaved] = useState(false);
  const image = useVerseImage({ text, reference, translation: abbr, style, format, label, footer: APP_NAME, dir: t?.dir, lang: t?.lang });
  const fileName = imageFileName(reference);
  const file = image ? new File([image.blob], fileName, { type: 'image/png' }) : null;
  const canShareFile = Boolean(file && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] }));

  const pickStyle = (s: VerseStyle) => {
    setStyle(s);
    localStorage.setItem(STYLE_KEY, s);
  };

  const saveImage = () => {
    if (!image) return;
    const a = document.createElement('a');
    a.href = image.url;
    a.download = fileName;
    document.body.append(a);
    a.click();
    a.remove();
    setSaved(true);
  };

  const shareImage = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: reference, text: `${reference} (${abbr})` });
    } catch {
      /* the person closed the share menu */
    }
  };

  const post = async (name: string) => {
    setBusy(true);
    setError('');
    try {
      const p = await createPost({ book, chapter, verses, translation, text, note: note.trim(), name, style });
      feedChanged();
      setDone(p.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendToFriend = async () => {
    const url = `${location.origin}${link(readPath(book, chapter, verses[0]))}`;
    const message = `“${text}”\n${reference} (${abbr})`;
    try {
      if (navigator.share) await navigator.share({ title: reference, text: message, url });
      else {
        await navigator.clipboard.writeText(`${message}\n${url}`);
        setSent(true);
      }
    } catch {
      /* the person closed the share menu */
    }
  };

  const chip = (on: boolean) => `h-9 rounded-full px-4 text-sm font-medium transition ${on ? 'bg-ink text-page' : 'bg-card hover:bg-tonal'}`;

  return (
    <Sheet title={label ? `Share the ${label.toLowerCase()}` : 'Share'} onClose={onClose}>
      <div className="mb-3 flex justify-center rounded-3xl bg-card p-3">
        {image ? (
          <img
            src={image.url}
            alt={`${text} ${reference}`}
            className={`rounded-2xl shadow-sm ${format === 'story' ? 'h-72 w-auto' : 'aspect-square w-full max-w-72'}`}
          />
        ) : (
          <div className={`animate-pulse rounded-2xl bg-tonal ${format === 'story' ? 'h-72 w-40' : 'aspect-square w-full max-w-72'}`} />
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Background color and text theme">
          {VERSE_STYLES.map((s) => (
            <button
              key={s.id}
              role="radio"
              aria-checked={style === s.id}
              aria-label={s.label}
              title={s.label}
              onClick={() => pickStyle(s.id)}
              style={{ background: s.bg, color: s.accent }}
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition hover:scale-105 ${
                style === s.id ? 'border-transparent ring-2 ring-accent ring-offset-2 ring-offset-page' : 'border-line'
              }`}
            >
              {style === s.id && <Check size={16} strokeWidth={3} />}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Shape">
          {(Object.keys(FORMATS) as ImageFormat[]).map((f) => (
            <button key={f} role="radio" aria-checked={format === f} onClick={() => setFormat(f)} className={chip(format === f)}>
              {FORMATS[f].label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6 flex gap-2">
        <button
          onClick={saveImage}
          disabled={!image}
          className="flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-tonal px-2 py-2 text-center text-base font-medium leading-snug text-on-tonal whitespace-normal break-words transition hover:brightness-95 disabled:opacity-60"
        >
          {saved ? <Check size={18} /> : <Download size={18} />}
          {saved ? 'Saved' : 'Save image'}
        </button>
        {canShareFile && (
          <button
            onClick={shareImage}
            className="flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-tonal px-2 py-2 text-center text-base font-medium leading-snug text-on-tonal whitespace-normal break-words transition hover:brightness-95"
          >
            <Share2 size={18} />
            Share image
          </button>
        )}
      </div>

      {community && (
        <section className="mb-6 border-t border-line pt-5">
          <h3 className="mb-3 font-semibold">Post to the community</h3>
          {done ? (
            <div className="rounded-2xl bg-tonal p-4 text-on-tonal">
              <p className="flex items-center gap-2 font-semibold">
                <Check size={18} /> Shared with the community
              </p>
              <p className="mt-1 text-sm opacity-90">Others can read it, like it and share it.</p>
              <div className="mt-3 flex gap-2">
                <a href={link(postPath(done))} onClick={onClose} className="h-10 rounded-full bg-accent px-4 text-sm font-semibold leading-10 text-on-accent">
                  See it
                </a>
                <button onClick={onPosted} className="h-10 rounded-full px-4 text-sm font-medium hover:bg-page/40">
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              <label className="mb-1.5 block text-sm font-medium" htmlFor="share-note">
                What does this mean to you? <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea
                id="share-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={600}
                rows={3}
                placeholder="What you understood, a prayer, or why it matters today"
                className="mb-3 w-full resize-none rounded-2xl border-2 border-line bg-page px-4 py-3 text-base outline-none transition-colors focus:border-accent"
              />
              {error && <p className="mb-2 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
              <ShareAs action="Share with the community" icon={<Send size={18} />} busy={busy} onShare={post} />
            </>
          )}
        </section>
      )}

      <button onClick={sendToFriend} className="flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-full border border-line px-4 py-2 text-center text-base font-medium leading-snug whitespace-normal break-words transition hover:bg-tonal">
        <Link2 size={18} />
        {sent ? 'Copied: paste it anywhere' : 'Send the words and a link'}
      </button>
    </Sheet>
  );
}
