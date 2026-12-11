import { Settings as Gear } from 'lucide-react';
import { useState } from 'react';
import { LinkButton } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import { BOOK_BY_CODE } from '../data/books.ts';
import { VERSE_OF_DAY } from '../data/verseOfDay.ts';
import { greeting, pickForDay, tidyVerse } from '../lib/daily.ts';
import { togetherChapter } from '../lib/together.ts';
import { usePlace } from '../lib/place.ts';
import { usePrefs } from '../lib/prefs.ts';
import { readPath } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

export function Home() {
  const prefs = usePrefs();
  const place = usePlace();
  const account = useAccount();
  const [now] = useState(() => new Date());
  const verse = pickForDay(VERSE_OF_DAY, now);
  const image = pickForDay(BACKGROUNDS, now);
  const reference = `${BOOK_BY_CODE[verse.book].name} ${verse.chapter}:${verse.verse}`;
  const together = togetherChapter(now);

  return (
    <div className="min-h-dvh">
      <section className="relative h-[60dvh] min-h-[380px] overflow-hidden bg-[#2c3550] text-white">
        <img src={`${import.meta.env.BASE_URL}${image}`} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/40" />
        <div className="relative z-10 mx-auto flex h-full max-w-2xl flex-col px-6 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold tracking-wide opacity-90">{APP_NAME}</span>
            <div className="-mr-2 flex items-center gap-1">
              {account.available && account.ready && !account.user && (
                <a href="#/signin" className="rounded-full px-3 py-2 text-sm font-medium hover:bg-white/15">
                  Sign in
                </a>
              )}
              <a href="#/settings" aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/15">
                <Gear size={21} />
              </a>
            </div>
          </div>
          <div className="mt-auto">
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{greeting(now, prefs.name)}</h1>
            <figure className="mt-5">
              <blockquote className="font-serif text-xl leading-relaxed [text-shadow:0_1px_8px_rgb(0_0_0/0.35)] sm:text-2xl">
                {tidyVerse(verse.text)}
              </blockquote>
              <figcaption className="mt-3 text-sm font-semibold uppercase tracking-wider opacity-90">{reference}</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <main className="mx-auto flex max-w-md flex-col items-stretch gap-3 px-6 py-8 sm:items-center">
        {place ? (
          <>
            <LinkButton href={`#${readPath(place.book, place.chapter, place.verse)}`} className="flex-col gap-0.5">
              <span>Continue reading</span>
              <span className="text-xs font-normal opacity-85">
                {BOOK_BY_CODE[place.book].name} {place.chapter}:{place.verse}
              </span>
            </LinkButton>
            <LinkButton href="#/books" variant="secondary">
              Open Bible
            </LinkButton>
          </>
        ) : (
          <LinkButton href="#/books">Open Bible</LinkButton>
        )}
        <LinkButton href="#/community" variant="secondary" className="flex-col gap-0.5">
          <span>Community</span>
          <span className="text-xs font-normal opacity-85">
            Reading together today: {BOOK_BY_CODE[together.book].name} {together.chapter}
          </span>
        </LinkButton>
      </main>
    </div>
  );
}
