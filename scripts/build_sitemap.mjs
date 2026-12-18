// Writes docs/SITEMAP.md: every page of the site, for people. (sitemap.xml and robots.txt for search engines
// are made at build time by scripts/prerender.mjs, because they need the site's address.)
// Run: node scripts/build_sitemap.mjs [site address]   (default https://mybible.space/)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const site = (process.argv[2] || 'https://mybible.space/').replace(/\/?$/, '/');
const here = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const books = [...readFileSync(here('src/data/books.ts'), 'utf8').matchAll(/b\('(\w+)', '([^']+)', '[^']*', '(OT|NT)'/g)].map(
  ([, code, name, testament]) => ({ code, name, testament, chapters: JSON.parse(readFileSync(here(`public/bibles/BSB/${code}.json`), 'utf8')).length }),
);
if (books.length !== 66) throw new Error(`expected 66 books, found ${books.length}`);
const totalChapters = books.reduce((n, b) => n + b.chapters, 0);
const today = new Date().toISOString().slice(0, 10);

const link = (path) => `[/${path}](${site}${path})`;
const section = (t, title) => {
  const list = books.filter((b) => b.testament === t);
  return [
    `### ${title} (${list.length} books, ${list.reduce((n, b) => n + b.chapters, 0)} chapters)`,
    '',
    '| Book | Chapters | Chapter list | Chapter 1 |',
    '| --- | ---: | --- | --- |',
    ...list.map((b) => `| ${b.name} | ${b.chapters} | ${link(`books/${b.code}/`)} | ${link(`read/${b.code}/1/`)} |`),
    '',
  ];
};

writeFileSync(
  here('docs/SITEMAP.md'),
  [
    '# Site map',
    '',
    `Every page of ${site}. Made by \`node scripts/build_sitemap.mjs\` on ${today}; run it again after adding a page or a book.`,
    '',
    '```',
    '/                                   Home: greeting, verse of the day, Read and Community tabs',
    '├── /community/                     Community: verses readers shared',
    '├── /tools/                         Free everyday tools (pre-built and indexed)',
    '│   └── /tools/{TOOL}/              Word counter, unit converter, percentage, tip, password, age and countdown tools',
    '├── /books/                         Bible: Old and New Testament book list',
    '│   └── /books/{BOOK}/              Chapter grid for one book (66 pages, pre-built)',
    `│       └── /read/{BOOK}/{CH}/      A chapter (${totalChapters} pages, pre-built with the text)`,
    '│           └── /read/{BOOK}/{CH}/{VERSE}   Same chapter, opened at a verse',
    '├── /settings/                      Text size, light/dark, first name, account (not indexed)',
    '├── /signin/                        Sign in (not indexed)',
    '├── /signup/                        Create an account (not indexed)',
    '└── /reset/?email=…                 Forgot password (not indexed)',
    '```',
    '',
    'Old `#/read/JHN/3` links still work: the app moves them to `/read/JHN/3`.',
    '',
    '## Search engines',
    '',
    `\`npm run build\` pre-builds a real HTML page for every book and chapter, with its own title, description, canonical address,`,
    'link-preview tags and the Bible text, then writes `sitemap.xml` (every indexable page) and `robots.txt`. The canonical',
    'address is `SITE_URL` (default https://mybible.space/), so copies on other hosts (such as GitHub Pages) are not counted twice.',
    '',
    '## Bible',
    '',
    ...section('OT', 'Old Testament'),
    ...section('NT', 'New Testament'),
  ].join('\n'),
);
console.log(`SITEMAP.md: ${books.length} books, ${totalChapters} chapters`);
