import { Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { APP_NAME } from '../config.ts';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import { renderVerseImage, type VerseStyle } from '../lib/verseImage.ts';

/** The key verse of a reading as a calm picture (drawn in the browser from the Bible text), with a way to share it. */
export function VersePicture({
  text,
  reference,
  translation,
  style,
  label,
  onShare,
}: {
  text: string;
  reference: string;
  translation: string;
  style: VerseStyle;
  label: string;
  onShare: () => void;
}) {
  const t = TRANSLATION_BY_ID[translation];
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    let made = '';
    setFailed(false);
    renderVerseImage({ text, reference, translation: t?.abbr ?? translation, style, format: 'square', label, footer: APP_NAME, dir: t?.dir, lang: t?.lang }).then(
      (blob) => {
        if (!live) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [text, reference, translation, style, label, t]);

  if (failed) return null;
  return (
    <figure className="relative">
      {url ? (
        <img src={url} alt={`${reference}: ${text}`} className="aspect-square w-full rounded-[28px] object-cover" />
      ) : (
        <div className="aspect-square w-full animate-pulse rounded-[28px] bg-card" aria-label="Drawing the verse" />
      )}
      {url && (
        <button
          onClick={onShare}
          aria-label={`Share ${reference}`}
          className="absolute bottom-3 right-3 flex h-11 items-center gap-1.5 rounded-full bg-black/55 px-4 text-sm font-medium text-white backdrop-blur hover:bg-black/70"
        >
          <Share2 size={16} /> Share
        </button>
      )}
    </figure>
  );
}
