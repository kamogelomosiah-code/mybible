# Daily Bible

A simple, clean Bible reader. Open it, see a greeting and a verse of the day, then go straight into the Bible and carry on where you left off.
No ads, no clutter. (The name is a placeholder: set `VITE_APP_NAME` to change it.)

## What it does

| | |
| --- | --- |
| **Home** | A plain, calm page: greeting and the verse of the day (on a wide screen they stay on the left while the books fill the right). Two tabs: **Read** (Continue reading, the translation picker, a "find a book" box and the books; tap a book to open it) and **Community** |
| **Chapter overview** | Before a chapter, a short page: what is happening, the key verses and what they mean together, then **Start reading**. Written once per chapter by the AI and saved for everyone (`/api/guide`). Turn it off in Settings. Shows how many people are reading the same book right now |
| **Bible reader** | The full chapter with small verse numbers, Previous / Next across books, the chapter picker in the title and the translation chip in the top bar. 61 free translations in 34 languages, searchable by name or language |
| **Highlights** | Tap verses, pick a colour. Saved on the device at once; synced when signed in |
| **Explain and translate (AI)** | Select verses → **Explain** to ask about their meaning, context or application. AI receives the full chapter so the answer can make sense of the selected verses. **Translate** translates selected verses into one of the catalogued languages. |
| **Community** | Tap verses → **Share**: post them with what you understood. Vulgar language is rejected; posts remain in the community until their author removes them. Posting needs an account. Or **Send to a friend** |
| **Save my place** | Book, chapter and the verse at the top of the screen, on the device at once and synced when signed in |
| **Accounts** | Optional. Sign up / in / out with MasterAPI's own accounts. Reading, highlighting and Explain never need one |
| **Settings and sharing** | Text size, light or dark, first name (shown on home and on your community posts). Share images have ten background and text themes with readable contrast. |

The look follows Material 3 with Poppins for the interface and Lora for Bible text.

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

Without settings the site is a plain reader. Accounts need the small server in `server.mjs`, which keeps the MasterAPI key private; MasterAPI itself does the
sign-up, sign-in, saved data and email codes. Follow **[docs/ACCOUNTS-SETUP.md](docs/ACCOUNTS-SETUP.md)**: set `MASTERAPI_URL` and `MASTERAPI_KEY` on Render
(and `MASTERAPI_RESET_PATH` to turn on Forgot password).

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

AI explanations, selected-verse translations and the shared daily verse selection run through the server (`/api/ai/explain` and `/api/verse-of-day`); provider keys stay on the server. Configure `MASTERAPI_URL` and `MASTERAPI_KEY`, and optionally `OPENROUTER_API_KEY` or `GEMINI_API_KEY`, as described above. The static reader still works without the AI service and uses the bundled daily-verse fallback. AI-selected daily verses are stored in the shared MasterAPI key/value store so readers on that server see the same choice.

The NET Bible is not included: the bundled catalog is restricted to public-domain or openly licensed texts. Add another translation only after confirming that its licence permits distributing the full text with this app.

## Community and shared plans

The community works like a simple photo feed for verses: readers like, comment on, save and share posts, follow each other, and have a profile page (`/u/<id>`) with everything they shared. Liking, saving and following need no account (they belong to the browser until someone signs in); posting, commenting and sharing a plan need an account with a real name.

Plans readers share wait for review before anyone else can see them. Set `ADMIN_EMAILS` on the server (comma separated) to the accounts that review them; those people see **Review shared plans** on the Plans tab (`/admin`), can approve or decline with a note to the author, and can remove any post, comment or plan. Plans shared before reviews existed stay up.

Readers can also start a **community** (`/groups`), like a church or study group: anyone can join, members post news, prayer requests and verses inside it, and its founder (or an admin) can remove posts or close it.

The **Explore** tab (`/explore`, formerly Plans) has short articles (`src/data/explore.ts`) and the reading plans, including creative ones such as promise and fulfilment, the story behind a psalm, and word journeys.
