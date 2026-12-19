import { useEffect, useState } from 'react';
import { getPassage } from '../lib/bible.ts';
import { link } from '../lib/router.ts';
import { extractScriptureReferences, type ScriptureReference } from '../lib/scriptureSources.ts';

export function ScriptureSources({ answer, translation }: { answer: string; translation: string }) {
  const references = extractScriptureReferences(answer);
  const [sources, setSources] = useState<{ reference: ScriptureReference; text: string; error?: string }[]>([]);

  useEffect(() => {
    let live = true;
    Promise.all(references.map(async (reference) => {
      try {
        const passage = await getPassage(translation, reference.book, reference.chapter, reference.from, reference.to);
        return { reference, text: passage.verses.map((verse) => verse.text).join(' ') };
      } catch {
        return { reference, text: '', error: `Verse text unavailable in ${translation}. Open the passage to choose another translation.` };
      }
    })).then((items) => live && setSources(items));
    return () => {
      live = false;
    };
  }, [answer, translation]);

  if (!references.length) {
    return <p role="alert" className="mt-4 rounded-2xl bg-tonal px-4 py-3 text-sm text-on-tonal">No verse citations were returned. Ask again for an answer supported by specific Bible verses.</p>;
  }

  return (
    <section className="mt-5 border-t border-line pt-4" aria-label="Scripture sources">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">Scripture sources</h3>
      <ul className="grid gap-2">
        {references.map((reference) => {
          const source = sources.find((item) => item.reference.label === reference.label);
          return (
            <li key={`${reference.book}-${reference.chapter}-${reference.from}-${reference.to}`}>
              <a href={link(`/read/${reference.book}/${reference.chapter}/${reference.from}`)} className="block rounded-2xl bg-page p-4 transition hover:bg-tonal/60">
                <span className="font-semibold text-accent">{reference.label} <span aria-hidden>↗</span></span>
                {source?.text ? <span className="mt-1 block font-serif leading-relaxed">{source.text}</span> : source?.error ? <span className="mt-1 block text-sm text-subtle">{source.error}</span> : <span className="mt-1 block text-sm text-subtle">Loading verse…</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
