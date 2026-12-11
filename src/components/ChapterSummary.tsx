// The summary at the end of a chapter: the AI explains the chapter and ministers its message, in the reader's language.
import { HeartHandshake } from 'lucide-react';
import { refName } from '../data/books.ts';
import type { Guide } from '../lib/guide.ts';
import { AiParagraphs, LanguageChips, useAiText, useLanguage } from './AiWords.tsx';
import { Sheet } from './Sheet.tsx';

/** Words to show when the AI is off: built from the chapter's overview, if one was written. */
function offlineSummary(guide: Guide | null | undefined): string {
  if (!guide) return '';
  return [guide.summary, guide.together, guide.reflect].filter(Boolean).join('\n\n');
}

export function ChapterSummarySheet({
  book,
  chapter,
  text,
  translation,
  ai,
  guide,
  onClose,
}: {
  book: string;
  chapter: number;
  text: string;
  translation: string;
  ai: boolean;
  guide?: Guide | null;
  onClose: () => void;
}) {
  const [lang, setLang] = useLanguage();
  const reference = `${refName(book)} ${chapter}`;
  const answer = useAiText(ai ? { kind: 'minister', reference, text, translation, book, chapter, targetLanguage: lang } : null);
  const fallback = offlineSummary(guide);
  return (
    <Sheet
      title={
        <span className="flex items-center gap-2">
          <HeartHandshake size={18} className="text-accent" /> {reference} in summary
        </span>
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        {ai && <LanguageChips value={lang} onChange={setLang} disabled={answer.loading} />}
        {ai && !answer.error ? (
          answer.text ? (
            <AiParagraphs text={answer.text} loading={answer.loading} />
          ) : (
            <p className="animate-pulse text-subtle">Reading {reference} and preparing a word for you…</p>
          )
        ) : fallback ? (
          <AiParagraphs text={fallback} loading={false} />
        ) : (
          <p className="text-subtle">{answer.error || 'The summary isn’t available right now. Try again a little later.'}</p>
        )}
        {(ai || fallback) && <p className="text-xs text-muted">Written by AI from the passage. Read it alongside the chapter itself.</p>}
      </div>
    </Sheet>
  );
}
