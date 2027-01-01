# Daily Bible · V1.40

**Live: [mybible.space](https://mybible.space/)**

A calm, fast reading app for everyday readers: 61 free Bible translations alongside an admin-managed library for books of every kind, a verse of the day, reading plans, AI help that explains every chapter, and a small community. Reading never needs an account.

**Built with** React 19 · TypeScript · Vite · Tailwind CSS v4 · a small Node.js server · MasterAPI (accounts, storage, AI) ·
OpenRouter or Gemini for AI · hosted on Render behind Cloudflare.

## Features

| | |
| --- | --- |
| **Read** | Full chapters in 61 translations and 34 languages, highlights, and your place saved and synced |
| **General library** | Browse published books by category, search, choose chapters, resume reading and save bookmarks |
| **Book management** | Admin-only book catalog with drafts, publishing, featured books and editable chapters |
| **Handy tools** | Reader and creator utilities available from the bottom navigation |
| **Site administration** | Server-protected book and icon management plus anonymous page-view and API traffic summaries |
| **Chapter overview** | A short AI overview before each chapter (what's happening and the big idea), with more folded away |
| **Chapter summary** | A button at the end of every chapter: the AI summarises it and speaks its message to you |
| **Explain and translate** | Select verses and ask what they mean, their background or how to live them out |
| **7 South African languages** | Summaries, sermons and Seasons of life in English, Afrikaans, isiZulu, isiXhosa, Sesotho, Setswana and Sepedi |
| **Explore** | Reading plans (the entire Bible in a year or 6 months), Seasons of life (what the word says in grief, anxiety, money trouble and more), short AI sermons on any chapter, and short articles |
| **Plans** | Each day has a drawn scene, the key verse, how to read it and a short guide |
| **Community** | Share verses with what they meant to you; like, comment, follow and save |
| **Make it yours** | Text size, light or dark, 8 accent colours or any colour you pick (kept readable) |
| **Fast and findable** | Every page is prerendered with its own title, description and share image; sitemap, robots.txt and ads.txt |

## Public Bible API

The Bible text is open for other sites and apps to read (CORS allowed), as plain JSON:

| Request | Returns |
| --- | --- |
| `GET /bibles/{translation}/books.json` | Chapters per book, e.g. `{"GEN":50,…}` |
| `GET /bibles/{translation}/{BOOK}.json` | The whole book: `chapters[c][v]` is the text of chapter c+1, verse v+1 |
| `GET /verse-of-day.json` | The verse-of-the-day list |

Example: `https://mybible.space/bibles/BSB/JHN.json` (Berean Standard Bible, John). Translation ids are the folder names under `public/bibles/`.

## Google tags and hosting

- AdSense code and the `google-adsense-account` tag are on every page; `public/ads.txt` lists the publisher.
- Set `GA_MEASUREMENT_ID` (e.g. `G-XXXX`) and/or `GOOGLE_SITE_VERIFICATION` on Render to add Google Analytics and the Search Console tag at build time.
- Behind Cloudflare, pages may be kept at the edge for 10 minutes and served stale while the free Render server wakes
  (add a Cloudflare Cache Rule: path not starting with `/api/` → eligible for cache). The bare `*.onrender.com` address redirects to the domain.

## Run it

Needs Node.js 20 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
npm run dev:local    # everything on your computer: pretend MasterAPI + accounts server + website, emails printed in the terminal
npm run dev:demo     # website only, with pretend accounts kept in the browser
npm test             # unit tests
npm run build        # static site in dist/
npm start            # serves dist/ on $PORT (what Render runs)
```

## Turning on real accounts

Without settings the site is a plain reader. Accounts need the small server in `server.mjs`. People sign up with their name, email and password, then can
add a device passkey. Password recovery sends a single-use, expiring link through EmailJS; passwords are never emailed or stored in plain text. Your **MasterAPI**
keeps account hashes, saved data, posts and plans. Follow
**[docs/ACCOUNTS-SETUP.md](docs/ACCOUNTS-SETUP.md)**.

Set `ADMIN_EMAILS` on the server to comma-separated administrator email addresses. Create the first account with one of those addresses through the normal sign-up page; sign-up cannot grant a role. The `/admin` route and all book-management and traffic-stat API operations check the server-side allowlist. The admin page includes a traffic dashboard (page views and API request/transfer counts, held in server memory until restart) and the existing editable book library and site icon controls. Admins can import TXT, EPUB and PDF files up to 25 MB; PDF extraction loads PDF.js from cdnjs, and scanned PDFs need OCR before import.

## Hosting

This repository is set up for:

- **Render (web service):** build `npm install && npm run build`, start `npm start`. `server.mjs` serves `dist/` and the accounts API.
- **GitHub Pages:** `.github/workflows/deploy.yml` builds and publishes to the `gh-pages` branch on every push to `main`
  (https://kamogelomosiah-code.github.io/mybible/). It has no server, so set the `VITE_API_URL` variable to your Render address if you want accounts there.

Pages have real addresses (`/read/JHN/3/16`), and `npm run build` pre-builds an HTML page for every book and chapter, plus `sitemap.xml`,
`robots.txt`, the app manifest and `404.html` (see [docs/SITEMAP.md](docs/SITEMAP.md)). Settings for the build:

| Variable | What | Default |
| --- | --- | --- |
| `SITE_URL` | The site's main address, used in canonical links, the sitemap and link previews | `https://mybible.space/` |
| `VITE_BASE` | The folder the site is served from | `/` (the Pages workflow sets `/mybible/`) |

Set `SITE_URL` to the same address on Render and in the repository variables, so search engines see one site, not two.
Icons live in `public/icons/` (`icon.svg` is the source; `node scripts/build_icons.cjs` redraws the PNGs and `public/og-image.png`).

## Bible text and licences

The text is stored with the app (no API, so it is fast and works offline) and loaded one book at a time from `public/bibles/<translation>/<BOOK>.json`.
The reader starts with the **Berean Standard Bible (BSB)**, a modern translation dedicated to the public domain in 2023. It remains the standard fallback when a saved translation is unavailable.
**61 translations in 34 languages** are bundled, every one public domain or under an open licence (CC0, CC BY, CC BY-SA); the full list,
with each one's licence line, is `src/data/translations.ts`. They include 16 English Bibles (BSB, KJV, NHEB, OEB, ASV, BBE, UKJV, ACV,
CPDV, Douay-Rheims, YLT, Darby, Rotherham, Webster, Geneva, Wycliffe), the Hebrew Old Testament (Westminster Leningrad Codex) and a Greek
New Testament, and whole Bibles in Albanian, Burmese, Cebuano, Chinese, Church Slavonic, Croatian, Czech, Danish, Dutch, Esperanto, Finnish,
French, German, Greek, Haitian Creole, Hungarian, Japanese, Korean, Latin, Latvian, Malagasy, Malayalam, Norwegian, Polish, Portuguese,
Russian, Serbian, Spanish, Swedish, Tagalog, Ukrainian and Vietnamese.

The source is [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases) (CrossWire SWORD modules), converted by
`python3 scripts/build_bible_data.py <folder of downloaded JSON> [ID ...]`, which also tidies leftovers of the source markup (footnote
markers, alternative verse numbers, spacing). Licences are taken from each module's notes; those marked "as listed by the CrossWire Bible
Society" (Albanian, Cebuano, Croatian Šarić, Ukrainian Ohienko) are worth a second check before any commercial use. Only the 66 books are
kept: the Catholic and Orthodox deuterocanonical books are skipped for now. A translation that is not a whole Bible (OEB, Hebrew, Greek)
says so in the picker, greys out the books it lacks, and the reader offers to switch.

Popular modern translations (NIV, ESV, NKJV, NLT, NASB, CSB, AMP) and the South African language Bibles from the Bible Society of South
Africa (Afrikaans, isiZulu, isiXhosa, Sesotho, Setswana and others) are copyrighted and need a licence from their publishers. Left out on
purpose: texts with non-commercial or no-derivatives terms (e.g. Bovet-Bonnet French, Schlachter German, Leonberger NA28), and texts with
large gaps (the Japanese Kougo-yaku is missing 18 chapters in this source).

## Verses and site map

- The fallback set of **365 daily verses** is chosen in `scripts/build_verse_of_day.py` (edit the lists, run it, and it writes `src/data/verseOfDay.ts` and `public/verse-of-day.json` from the bundled BSB text). With the server configured, AI selects one of 24 candidates and stores the same daily choice globally in MasterAPI; the fallback is used if AI is unavailable.
- The **site map** (`docs/SITEMAP.md`, `public/sitemap.xml`, `public/robots.txt`) is written by `node scripts/build_sitemap.mjs [site address]`.

## How the code is laid out

```
src/
  App.tsx, main.tsx          page chrome, theme, which screen is showing
  config.ts                  app name, translation, accounts API address (from VITE_* variables)
  screens/                   Home, Books (list + chapter grid), Reader, Settings, Auth
  state/account.tsx          signed-in user; starts syncing while signed in
  cloud/                     api.ts (talks to the accounts server), memory.ts (demo only), errors.ts
  lib/
    bible.ts                 loads Bible text; getPassage() is the one way to read it
    place.ts, prefs.ts       saved place and settings (localStorage)
    sync.ts, syncRunner.ts   which copy wins, and when changes are sent to the account
    daily.ts                 greeting, day of year, picking the verse of the day
    router.ts                #/… pages
  data/                      books, translations, verse of the day
public/bibles/               Bible text, one JSON file per book per translation
server.mjs, server/            site + accounts API (passes sign-in and saved data to MasterAPI)
```

## AI and hosting

AI explanations, selected-verse translations, the shared daily verse selection, and Explore's daily motivational story run through the server; provider keys stay on the server. Configure `MASTERAPI_URL` and `MASTERAPI_KEY`, and optionally `OPENROUTER_API_KEY` or `GEMINI_API_KEY`, as described above. OpenRouter is used when its key is configured; Gemini or MasterAPI AI are the fallbacks. The daily story is generated on first request each UTC day and stored in MasterAPI so everyone sees the same story. The static reader still works without the AI service and uses the bundled daily-verse fallback.

The NET Bible is not included: the bundled catalog is restricted to public-domain or openly licensed texts. Add another translation only after confirming that its licence permits distributing the full text with this app.

## Community and shared plans

The community works like a simple photo feed for verses: readers like, comment on, save and share posts, follow each other, and have a profile page (`/u/<id>`) with everything they shared. Liking, saving and following need no account (they belong to the browser until someone signs in); posting, commenting and sharing a plan need an account with a real name.

Plans readers share wait for review before anyone else can see them. Set `ADMIN_EMAILS` on the server (comma separated) to the accounts that review them; those people see **Review shared plans** on the Plans tab (`/admin`), can approve or decline with a note to the author, and can remove any post, comment or plan. Plans shared before reviews existed stay up.

Readers can also start a **community** (`/groups`), like a church or study group: anyone can join, members post news, prayer requests and verses inside it, and its founder (or an admin) can remove posts or close it.

The **Explore** tab (`/explore`, formerly Plans) has short articles (`src/data/explore.ts`) and the reading plans, including creative ones such as promise and fulfilment, the story behind a psalm, and word journeys.
