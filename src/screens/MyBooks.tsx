import { ArrowLeft, BookOpen, LibraryBig, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RichText } from '../components/RichText.tsx';
import { ScriptureSources } from '../components/ScriptureSources.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { listSavedAnswers, removeSavedAnswer, type SavedAnswer } from '../lib/myBooks.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link } from '../lib/router.ts';
import { extractScriptureReferences } from '../lib/scriptureSources.ts';

export function MyBooks() {
  const { translation } = usePrefs();
  const [items, setItems] = useState<SavedAnswer[]>(listSavedAnswers);
  const [error, setError] = useState('');
  useEffect(() => {
    const refresh = () => setItems(listSavedAnswers());
    addEventListener('app:my-books-change', refresh);
    return () => removeEventListener('app:my-books-change', refresh);
  }, []);

  return (
    <div className="min-h-dvh pb-16">
      <TopBar left={<IconLink href={link('/')} label="Home"><ArrowLeft size={22} /></IconLink>} title={<span className="inline-flex items-center gap-2 text-base font-semibold"><LibraryBig size={18} /> My Books</span>} />
      <main className="mx-auto max-w-2xl px-5 pt-7 lg:pt-12">
        <header className="mb-6">
          <h1 className="font-serif text-3xl">Your saved discoveries</h1>
          <p className="mt-2 text-subtle">Answers and reading guides you have kept, stored privately on this device.</p>
        </header>
        {error && <p role="alert" className="mb-4 text-sm font-medium text-[#b3261e] dark:text-[#f2b8b5]">{error}</p>}
        {items.length ? (
          <ul className="space-y-4">
            {items.map((item) => (
              <li key={item.id} className="rounded-3xl bg-card p-5 sm:p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tonal text-accent"><BookOpen size={19} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-widest text-accent">{item.kind === 'guide' ? 'Reading guide' : 'Bible answer'}{item.reference !== 'The Bible' ? ` · ${item.reference}` : ''}</p>
                    <h2 className="mt-1 break-words text-lg font-semibold">{item.title}</h2>
                    <p className="mt-1 text-xs text-muted">Saved {new Date(item.savedAt).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => { try { removeSavedAnswer(item.id); setItems(listSavedAnswers()); setError(''); } catch (reason) { setError((reason as Error).message || 'Could not remove this saved item.'); } }} aria-label={`Remove ${item.title}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tonal hover:text-ink"><Trash2 size={17} /></button>
                </div>
                <p className="mt-4 rounded-2xl bg-page p-3 text-sm text-subtle">{item.prompt}</p>
                <div className="mt-4 leading-relaxed"><RichText text={item.answer} /></div>
                {extractScriptureReferences(item.answer).length > 0 && <ScriptureSources answer={item.answer} translation={translation} />}
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-3xl bg-card px-6 py-10 text-center">
            <LibraryBig size={30} className="mx-auto text-accent" />
            <h2 className="mt-3 font-semibold">Your library is ready</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-subtle">When you ask a Bible question or create a reading guide, save the result here to revisit it later.</p>
            <a href={link('/ask')} className="mt-5 inline-flex h-11 items-center rounded-full bg-accent px-5 font-medium text-on-accent">Research the Bible</a>
          </div>
        )}
      </main>
    </div>
  );
}
