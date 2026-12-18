// Runs after `vite build`. Writes a real HTML page for every book and chapter (with the Bible text in it), so search engines
// can index each one and people see text before the app starts. Also writes sitemap.xml, robots.txt, the app manifest and 404.html.
//   node scripts/prerender.mjs        (npm run build does this)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appName, basePath, homeTags, seoTags, siteUrl } from './seo.mjs';

const here = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const site = siteUrl();
const base = basePath();
const app = appName();
const toolPages = JSON.parse(readFileSync(here('src/data/tools.json'), 'utf8'));
const TRANSLATION = { id: 'BSB', abbr: 'BSB', name: 'Berean Standard Bible', licence: 'Dedicated to the public domain (April 2023).' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const books = [...readFileSync(here('src/data/books.ts'), 'utf8').matchAll(/b\('(\w+)', '([^']+)', '[^']*', '(OT|NT)'/g)].map(([, code, name, testament]) => ({
  code,
  name,
  testament,
  text: JSON.parse(readFileSync(here(`public/bibles/${TRANSLATION.id}/${code}.json`), 'utf8')),
}));
if (books.length !== 66) throw new Error(`expected 66 books, found ${books.length}`);

// The manifest is written below, after Vite has run, so Vite can't add the site folder to its address: do it here.
const template = readFileSync(here('dist/index.html'), 'utf8').replace('href="/manifest.webmanifest"', `href="${base}manifest.webmanifest"`);
if (!template.includes('<!--seo-->')) throw new Error('dist/index.html has no <!--seo--> block; run vite build first');

/** One page: the app's index.html with this page's head tags and a readable version of the page inside #root. */
function page(path, tags, body) {
  const html = template
    .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, `<!--seo-->\n    ${tags}\n    <!--/seo-->`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
  const file = here(`dist/${path}index.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const a = (path, text, cls = '') => `<a href="${base}${path}"${cls ? ` class="${cls}"` : ''}>${esc(text)}</a>`;
const clip = (s, n) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(' ', n - 1))}…`);
const urls = [{ path: '', priority: '1.0' }];

// Chapters
let chapters = 0;
books.forEach((book, bi) => {
  book.text.forEach((verses, ci) => {
    const ch = ci + 1;
    const path = `read/${book.code}/${ch}/`;
    const prev = ch > 1 ? { b: book, c: ch - 1 } : bi > 0 ? { b: books[bi - 1], c: books[bi - 1].text.length } : null;
    const next = ch < book.text.length ? { b: book, c: ch + 1 } : bi < 65 ? { b: books[bi + 1], c: 1 } : null;
    const plain = verses.filter(Boolean).join(' ');
    const title = `${book.name} ${ch} (${TRANSLATION.abbr}) – ${app}`;
    const description = `${book.name} ${ch}: ${clip(plain, 130)} Read ${book.name} chapter ${ch} online, free.`;
    const body = `<main class="mx-auto max-w-3xl px-6 pt-8 pb-16">
<nav class="mb-4 text-center text-sm text-subtle">${a('', app)} › ${a(`books/${book.code}/`, book.name)}</nav>
<h1 class="mb-6 text-center text-2xl font-semibold">${esc(book.name)} ${ch}</h1>
<div class="scripture" lang="en">${verses
      .map((t, i) => (t ? `<span data-verse="${i + 1}"><sup class="verse-number">${i + 1}</sup>${esc(t)} </span>` : ''))
      .join('')}</div>
<nav class="mx-auto mt-10 flex max-w-[65ch] justify-between text-accent">${prev ? a(`read/${prev.b.code}/${prev.c}/`, `‹ ${prev.b.name} ${prev.c}`) : '<span></span>'}${
      next ? a(`read/${next.b.code}/${next.c}/`, `${next.b.name} ${next.c} ›`) : ''
    }</nav>
<p class="mt-10 text-center text-xs text-muted">${esc(TRANSLATION.name)} · ${esc(TRANSLATION.licence)}</p>
</main>`;
    const jsonld = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: app, item: site },
        { '@type': 'ListItem', position: 2, name: book.name, item: `${site}books/${book.code}/` },
        { '@type': 'ListItem', position: 3, name: `${book.name} ${ch}`, item: `${site}${path}` },
      ],
    };
    page(path, seoTags({ site, app, title, description, path, type: 'article', jsonld }), body);
    urls.push({ path, priority: '0.8' });
    chapters++;
  });
});

// Books (chapter lists)
for (const book of books) {
  const path = `books/${book.code}/`;
  const n = book.text.length;
  const title = `${book.name}: all ${n} chapter${n > 1 ? 's' : ''} – ${app}`;
  const description = `Read the book of ${book.name} online, free. Choose any of its ${n} chapter${n > 1 ? 's' : ''}: ${clip(book.text[0].filter(Boolean).join(' '), 90)}`;
  const body = `<main class="mx-auto max-w-2xl px-5 py-6">
<nav class="mb-4 text-sm text-subtle">${a('', app)}</nav>
<h1 class="mb-4 text-2xl font-semibold">${esc(book.name)}</h1>
<ul class="grid grid-cols-5 gap-2.5 sm:grid-cols-7">${book.text.map((_, i) => `<li>${a(`read/${book.code}/${i + 1}/`, String(i + 1))}</li>`).join('')}</ul>
</main>`;
  page(path, seoTags({ site, app, title, description, path }), body);
  urls.push({ path, priority: '0.6' });
}

// Home: a plain list of the books for search engines and for the moment before the app starts.
const list = (t) =>
  books
    .filter((b) => b.testament === t)
    .map((b) => `<li>${a(`read/${b.code}/1/`, b.name)}</li>`)
    .join('');
page(
  '',
  homeTags(),
  `<main class="mx-auto max-w-3xl px-5 py-8"><h1 class="text-2xl font-semibold">${esc(app)}</h1><p class="mt-2 text-subtle">Read the Bible online, free and without ads.</p>
<p class="mt-4">${a('tools/', 'Explore free everyday tools')}</p>
<h2 class="mt-6 font-semibold">Old Testament</h2><ul class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">${list('OT')}</ul>
<h2 class="mt-6 font-semibold">New Testament</h2><ul class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">${list('NT')}</ul></main>`,
);
urls.push({ path: 'tools/', priority: '0.7' });
page(
  'tools/',
  seoTags({
    site,
    app,
    title: `Free everyday tools – ${app}`,
    description: 'Free word counter, unit converter, percentage calculator, tip calculator, password generator, age calculator and date countdown.',
    path: 'tools/',
  }),
  `<main class="mx-auto max-w-3xl px-5 py-8"><nav class="mb-4 text-sm text-subtle">${a('', app)}</nav>
<h1 class="text-3xl font-semibold">Everyday tools</h1><p class="mt-2 text-subtle">Simple, free tools for everyday calculations. No account needed.</p>
<ul class="mt-6 grid gap-3 sm:grid-cols-2">${toolPages.map((tool) => `<li>${a(`tools/${tool.id}/`, tool.name)}<p class="mt-1 text-sm text-subtle">${esc(tool.description)}</p></li>`).join('')}</ul></main>`,
);
for (const tool of toolPages) {
  const path = `tools/${tool.id}/`;
  page(
    path,
    seoTags({ site, app, title: `${tool.name} – ${app}`, description: tool.description, path }),
    `<main class="mx-auto max-w-2xl px-5 py-8"><nav class="mb-4 text-sm text-subtle">${a('', app)} › ${a('tools/', 'Tools')}</nav>
<h1 class="text-3xl font-semibold">${esc(tool.name)}</h1><p class="mt-3 text-subtle">${esc(tool.description)}</p>
<p class="mt-6">${a(path, `Use the ${tool.name.toLowerCase()}`)}</p><p class="mt-4">${a('tools/', 'Browse all everyday tools')}</p></main>`,
  );
  urls.push({ path, priority: '0.6' });
}

// The other screens are app-only: they get their own titles, and the private ones are kept out of search results.
const shells = [
  ['community/', `Community – ${app}`, 'Verses readers shared, and what they took from them.', false],
  ['plans/', `Bible reading plans – ${app}`, 'Free Bible reading plans: a Gospel in three weeks, Psalms for hard days, the New Testament in 90 days, the whole Bible in a year, and plans readers share.', false],
  ['plans/new/', `New reading plan – ${app}`, 'Make a Bible reading plan and share it.', true],
  ['books/', `The Bible: all 66 books – ${app}`, 'Every book of the Old and New Testament. Choose one to start reading.', false],
  ['settings/', `Settings – ${app}`, 'Text size, light or dark, and your name.', true],
  ['signin/', `Sign in – ${app}`, 'Sign in to keep your place, highlights and settings on every device.', true],
  ['signup/', `Create an account – ${app}`, 'Keep your place, highlights and settings on every device.', true],
  ['reset/', `Reset password – ${app}`, 'Choose a new password.', true],
];
// Each starter reading plan gets its own page (shared plans are opened by the app from plans/).
const starterPlans = [...readFileSync(here('src/data/plans.ts'), 'utf8').matchAll(/id: '([\w-]+)',\s*title: '([^']+)',\s*description: '([^']+)'/g)];
if (starterPlans.length < 5) throw new Error(`expected the starter reading plans in src/data/plans.ts, found ${starterPlans.length}`);
for (const [, id, title, description] of starterPlans) shells.push([`plans/${id}/`, `${title}: reading plan – ${app}`, description, false]);
for (const [path, title, description, noindex] of shells) {
  page(path, seoTags({ site, app, title, description, path, noindex }), '');
  if (!noindex) urls.push({ path, priority: '0.5' });
}

// GitHub Pages shows 404.html for any other address; it is the app, which then shows the right screen.
writeFileSync(here('dist/404.html'), template.replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, `<!--seo-->\n    ${seoTags({ site, app, title: app, description: 'Read the Bible online.', noindex: true })}\n    <!--/seo-->`));

const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  here('dist/sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${site}${u.path}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`,
);
writeFileSync(here('dist/robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site}sitemap.xml\n`);
writeFileSync(
  here('dist/manifest.webmanifest'),
  JSON.stringify(
    {
      name: app,
      short_name: app,
      description: 'Read the Bible online, free and without ads.',
      start_url: './',
      scope: './',
      display: 'standalone',
      background_color: '#faf8f5',
      theme_color: '#8b6f47',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  ),
);
console.log(`Pre-built ${chapters} chapters, ${books.length} books and the home page; sitemap has ${urls.length} addresses (${site}).`);
