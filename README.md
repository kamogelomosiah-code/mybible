# Daily Bible

A simple, clean Bible reader. Open it, see a greeting and a verse of the day, then go straight into the Bible and carry on where you left off.
No ads, no clutter. (The name is a placeholder: set `VITE_APP_NAME` to change it.)

The **Stock & Sell** stock manager lives in [`stock-app/`](stock-app/) and is served by the same server at **`/stock`** (for example `https://<your-render-site>.onrender.com/stock`).

## What it does (version 1)

| | |
| --- | --- |
| **Home** | Greeting by time of day and first name, the verse of the day (one of 365, picked by day of the year) over a calm picture that changes daily, **Continue reading** and **Open Bible** |
| **Bible reader** | Old / New Testament book list, chapter grid, the full chapter with small verse numbers, Previous / Next (carries on across books), tap the title to go back to the books |
| **Save my place** | Remembers book, chapter and the verse at the top of the screen. Saved on the device at once (works offline and without an account); synced to the account at most every 4 seconds when signed in |
| **Accounts** | Sign up, sign in, sign out and "Forgot password?" with email and password (stored in MasterAPI through this site's server; verification email on sign-up when email is set up). Optional: reading never needs one |
| **Reading plans** | Every chapter (all 1,189) has a plan built from its own text: a "how to read this chapter" guide for its kind of writing (story, law, poetry, wisdom, prophecy, gospel, letter, vision), the chapter split into short lessons at the end of a sentence, and for each lesson the passage, three questions, a note box and a prayer. **Start plan** walks through the lessons; progress and notes are kept on the device. Open any chapter and tap the checklist icon, or go to `#/plan/JHN/3` |
| **Community** | `#/community`: everyone reads the same chapter each day (worked out from the date, so no server is needed), a share link to invite someone, this week's chapters with what you have read, your streak, and a simple guide for reading with a group |
| **Settings** | Text size (small / medium / large), light or dark, first name. Synced when signed in |

Not in version 1 (the spec's "later" list): bookmarks, highlights, search, more translations in the app, reminders, sharing as an image. AI features come after that.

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

## Stock manager at /stock

`npm run build` also builds `stock-app/` into `dist/stock/` (its pages) and `build/stock-api.cjs` (its API), and `npm start` serves them at
`/stock` and `/stock/api/*`. On Render, add these environment variables:

| Variable | |
| --- | --- |
| `ADMIN_PASSCODE` | Owner passcode. **Required**: nobody can sign in to the stock manager without it (the demo passcodes never work on the live site) |
| `OWNER_PASSCODE` | Staff passcode (optional) |
| `SESSION_SECRET` | A long random value, so people stay signed in when Render restarts |
| `GEMINI_API_KEY` | Optional fallback AI |

It shares `MASTERAPI_URL` / `MASTERAPI_KEY` with the reader: with them set, every phone sees the same shop. GitHub Pages has no server, so it
leaves the stock manager out (`SKIP_STOCK=1` in the workflow). To work on the stock app alone: `cd stock-app && npm install && npm run dev`.

## Hosting

The site is static files, so any host works. This repository is set up for:

- **GitHub Pages:** `.github/workflows/deploy.yml` builds and publishes to the `gh-pages` branch on every push to `main`
  (https://kamogelomosiah-code.github.io/UJStockManager/). It has no server, so set the `VITE_API_URL` variable to your Render address if you want accounts there.
- **Render (web service):** build `npm install && npm run build`, start `npm start`. `server.mjs` serves `dist/`, the accounts API and the stock manager at `/stock`.

All pages use `#/…` addresses (for example `#/read/JHN/3/16`), so no server rules are needed anywhere.

## Bible text and licences

The text is stored with the app (no API, so it is fast and works offline) and loaded one book at a time from `public/bibles/<translation>/<BOOK>.json`.
The reader uses the **Berean Standard Bible (BSB)**, a modern translation dedicated to the public domain in 2023. Ten more public-domain
translations are already bundled and ready for a later translation picker: KJV, NHEB (a World English Bible edition), ASV, BBE, YLT, Webster,
Geneva 1599, Reina-Valera 1909 (Spanish), Bovet-Bonnet 1900 (French) and Elberfelder 1905 (German); see `src/data/translations.ts`.
The source is [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases), converted by `scripts/build_bible_data.py`.
Popular modern translations (NIV, ESV, NLT, NKJV) and most South African language Bibles are copyrighted and need a licence.

## Pictures and verses

- The **365 verses of the day** are chosen in `scripts/build_verse_of_day.py` (edit the lists, run it, it writes `src/data/verseOfDay.ts` from the bundled BSB text and skips anything that is not in it).
- The **24 daily pictures** in `public/backgrounds/` are calm landscapes drawn by `scripts/build_backgrounds.py` (sky, hills, fields, water, mountains; dawn to dusk). To use photos instead, add the files and list them in `src/data/backgrounds.ts`.

## How the code is laid out

```
src/
  App.tsx, main.tsx          page chrome, theme, which screen is showing
  config.ts                  app name, translation, accounts API address (from VITE_* variables)
  screens/                   Home, Books (list + chapter grid), Reader, Plan, Community, Settings, Auth
  state/account.tsx          signed-in user; starts syncing while signed in
  cloud/                     api.ts (talks to the accounts server), memory.ts (demo only), errors.ts
  lib/
    bible.ts                 loads Bible text; getPassage() is the one way to read it
    place.ts, prefs.ts       saved place and settings (localStorage)
    sync.ts, syncRunner.ts   which copy wins, and when changes are sent to the account
    daily.ts                 greeting, day of year, picking the verse and picture
    plans.ts                 builds a chapter's reading plan (lessons, time, prompts); genres in data/genres.ts
    planProgress.ts          plan progress, notes and reading days (localStorage)
    together.ts              the shared "chapter of the day" schedule
    router.ts                #/… pages
  data/                      books, translations, verse of the day, backgrounds
public/bibles/               Bible text, one JSON file per book per translation
public/backgrounds/          daily pictures
server.mjs, server/            site + accounts API (MasterAPI storage, passwords, tokens, email)
archive/stock-app/           the previous project
```

## Getting ready for AI

Nothing AI-related is built. `getPassage(translation, book, chapter, from, to)` returns any passage as plain verses for a model to read, and the saved
place is one function call away. AI calls need an API key that must never be in the browser, so they will go through a small server or cloud function
that checks the signed-in user; the static reader keeps working on its own.
