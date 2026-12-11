import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_TRANSLATION } from '../config.ts';
import { loadBook, type BookText } from './bible.ts';
import { buildPlan, type ChapterPlan } from './plans.ts';

interface Loaded {
  book: string;
  text?: BookText;
  failed?: boolean;
}

/** Loads the chapter's text and builds its plan. `plan` stays null while loading, on failure, and for a chapter that does not exist. */
export function useChapterPlan(book: string, chapter: number): { plan: ChapterPlan | null; loading: boolean; failed: boolean; retry: () => void } {
  const [state, setState] = useState<Loaded>({ book: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadBook(DEFAULT_TRANSLATION, book).then(
      (text) => live && setState({ book, text }),
      () => live && setState({ book, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [book, attempt]);

  const current = state.book === book ? state : null;
  const plan = useMemo(() => buildPlan(book, chapter, current?.text?.[chapter - 1]), [book, chapter, current?.text]);
  return { plan, loading: !current, failed: Boolean(current?.failed), retry: () => setAttempt((n) => n + 1) };
}
