import { ArrowLeft, ArrowRight, Clock, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PlanPicture } from '../components/PlanParts.tsx';
import { IconLink, TopBar } from '../components/ui.tsx';
import { APP_NAME } from '../config.ts';
import { ARTICLE_BY_SLUG, ARTICLES, type Article } from '../data/explore.ts';
import { STARTER_BY_ID } from '../data/plans.ts';
import { getPassage } from '../lib/bible.ts';
import { readingLabel, type Reading } from '../lib/plan.ts';
import { articlePath, link, planPath, readPath } from '../lib/router.ts';
import { applySeo } from '../lib/seo.ts';

/** One Explore article: a short read, with the passages it quotes shown in full. */
export function ArticleScreen({ slug }: { slug: string }) {
  const article = ARTICLE_BY_SLUG[slug];
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (article) applySeo({ title: `${article.title} – ${APP_NAME}`, description: article.summary, path: `explore/${slug}/` });
  }, [article, slug]);

  const share = async () => {
    const url = `${location.origin}${link(articlePath(slug))}`;
    try {
      if (navigator.share) await navigator.share({ title: article.title, text: article.summary, url });
      else {
        await navigator.clipboard.writeText(`${article.title}\n${url}`);
        setCopied(true);
      }
    } catch {
      /* closed */
    }
  };

  const top = (
    <TopBar
      left={
        <IconLink href={link('/explore')} label="Explore">
          <ArrowLeft size={22} />
        </IconLink>
      }
      title={<span className="text-base font-semibold">Explore</span>}
      right={
        article && (
          <button onClick={share} aria-label="Share" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal">
            <Share2 size={20} />
          </button>
        )
      }
    />
  );
  if (!article)
    return (
      <div className="min-h-dvh">
        {top}
        <p className="mx-auto max-w-md px-6 py-16 text-center text-subtle">We couldn’t find that article.</p>
      </div>
    );

  const plan = article.plan ? STARTER_BY_ID[article.plan] : undefined;
  const more = ARTICLES.filter((a) => a.slug !== slug).slice(0, 3);
  return (
    <div className="min-h-dvh pb-16">
      {top}
      <main className="mx-auto max-w-2xl px-5 pt-6 lg:pt-10">
        <PlanPicture name={article.illustration} className="aspect-[16/7] rounded-[28px]" />
        <p className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-accent">
          {article.kind}
          <span className="inline-flex items-center gap-1 font-medium normal-case tracking-normal text-muted">
            <Clock size={13} /> {article.minutes} min read
          </span>
        </p>
        <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">{article.title}</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-subtle">{article.summary}</p>
        {copied && <p className="mt-2 text-sm font-medium text-accent">Link copied.</p>}

        <div className="mt-8 space-y-8">
          {article.sections.map((s, i) => (
            <section key={i}>
              {s.heading && <h2 className="mb-2 text-lg font-semibold">{s.heading}</h2>}
              {s.body && <p className="text-[16px] leading-relaxed">{s.body}</p>}
              {s.passage && <Quote reading={s.passage} />}
            </section>
          ))}
        </div>

        {plan && (
          <a href={link(planPath(plan.id))} className="mt-10 flex items-center gap-4 overflow-hidden rounded-[28px] bg-tonal p-3 pr-5 text-on-tonal transition hover:brightness-95">
            <PlanPicture name={plan.illustration} className="h-20 w-28 shrink-0 rounded-2xl" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold uppercase tracking-widest opacity-75">Keep going</span>
              <span className="block font-semibold leading-snug">{plan.title}</span>
              <span className="block text-sm opacity-80">{plan.days.length}-day reading plan</span>
            </span>
            <ArrowRight size={18} className="shrink-0" />
          </a>
        )}

        <h2 className="mb-3 mt-12 text-lg font-semibold">More to explore</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {more.map((a) => (
            <li key={a.slug}>
              <ArticleCard article={a} />
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

/** A passage quoted in an article, in the Berean Standard Bible, with a link to read it in its chapter. */
function Quote({ reading }: { reading: Reading }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getPassage('BSB', reading.book, reading.chapter, reading.from ?? 1, reading.to ?? reading.from ?? Infinity).then(
      (p) => live && setText(p.verses.map((v) => v.text).join(' ')),
      () => live && setText(''),
    );
    return () => {
      live = false;
    };
  }, [reading.book, reading.chapter, reading.from, reading.to]);
  return (
    <figure className="mt-4 rounded-3xl bg-card px-6 py-5">
      {text === null ? (
        <div className="h-12 animate-pulse rounded-xl bg-page" />
      ) : (
        text && <blockquote className="font-serif text-[18px] leading-relaxed">{text}</blockquote>
      )}
      <figcaption className="mt-3">
        <a href={link(readPath(reading.book, reading.chapter, reading.from))} className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline">
          {readingLabel(reading)} · BSB · Read the chapter
        </a>
      </figcaption>
    </figure>
  );
}

export function ArticleCard({ article, wide = false }: { article: Article; wide?: boolean }) {
  return (
    <a href={link(articlePath(article.slug))} className={`flex h-full flex-col overflow-hidden rounded-3xl bg-card transition hover:bg-tonal/60 ${wide ? 'w-64 sm:w-72' : ''}`}>
      <PlanPicture name={article.illustration} className="aspect-[16/8]" />
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">{article.kind}</p>
        <p className="mt-1 font-semibold leading-snug">{article.title}</p>
        <p className="mt-auto flex items-center gap-1 pt-2 text-xs text-muted">
          <Clock size={12} /> {article.minutes} min read
        </p>
      </div>
    </a>
  );
}
