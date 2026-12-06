# Turning on accounts (Google sign-in + MasterAPI storage)

The app works without any of this: everyone can read, and the place they stopped is kept on their own device.
Doing these steps adds **sign up / sign in**, and makes **Continue reading, your name and your settings follow you to other devices**.

## How it fits together

```
phone / computer  ──►  this site's server (npm start, on Render)  ──►  MasterAPI
   Google Identity      verifies Google tokens; saves app sessions       saved place, settings, and app data
                        and user profiles
```

Google verifies each person's identity. The app server checks the Google ID token, then creates a random, time-limited app session stored in MasterAPI's
key/value store. The browser never receives the MasterAPI key. A static host such as GitHub Pages can still show the app and use the Render server.

## 1. Set the environment variables on Render

Open the Render service → **Environment** → add these, then **Save** (Render redeploys). Build command `npm install && npm run build`, start command `npm start`.

| Variable | Value |
| --- | --- |
| `MASTERAPI_URL` | `https://masterapi-main-h89a.onrender.com` |
| `MASTERAPI_KEY` | your MasterAPI app key (`mk_live_…`). Keep it secret: only here, never in the code or the browser |
| `GOOGLE_CLIENT_ID` | Google OAuth web client ID; used by the server to verify ID tokens |
| `VITE_GOOGLE_CLIENT_ID` | The same client ID; embedded in the frontend build to render Google Identity Services |
| `ALLOWED_ORIGINS` | only if you also use GitHub Pages: `https://kamogelomosiah-code.github.io` (several can be separated by commas) |
| `OPENROUTER_API_KEY` | your OpenRouter key (`sk-or-…`), for **Explain (AI)**. Keep it secret like the MasterAPI key |
| `OPENROUTER_MODEL` | optional: any OpenRouter model id, e.g. `openai/gpt-4o-mini` (the default) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | only if you'd rather use Google Gemini directly; ignored when `OPENROUTER_API_KEY` is set |
| `DEEPL_AUTH_KEY` | optional DeepL API key for translating the open chapter; kept on the server |

Set both Google client ID variables and the MasterAPI variables. Settings then shows an **Account** section, and sign-up/sign-in use the Google button.
Add the website origin to the Google OAuth client's authorized JavaScript origins. Without the MasterAPI settings the site is a plain reader.
DeepL chapter translation is independent of accounts: set only `DEEPL_AUTH_KEY` to enable it. The Reader offers only requested languages DeepL reports as supported; other requested languages are shown as unavailable.

## What the server also does

With `MASTERAPI_URL` and `MASTERAPI_KEY` set, these switch on too:

- **Explain (AI)** uses OpenRouter when `OPENROUTER_API_KEY` is set (its Responses API, `POST https://openrouter.ai/api/v1/responses`, streamed; the
  key stays on the server), else Gemini when `GEMINI_API_KEY` is set, else MasterAPI's `POST /ai/chat`. Anyone can use it, limited to 30 questions an hour per visitor.
- **Reading plans** that readers share are stored in the MasterAPI collection `bible_plans` (10 an hour each; people can remove their own). Progress on
  plans is saved in each reader's profile. The starter plans are built into the app.
- **Community** posts are stored in the MasterAPI collection `bible_posts`. Anyone can read them; posting needs an account (10 posts an hour each), and people
  can remove their own posts. There is no moderation screen yet: to take a post down, delete it from `bible_posts` in the MasterAPI console.

## 2. GitHub Pages copy (optional)

The Pages site is static, so it needs to be told where the accounts server is: in the repository, **Settings → Secrets and variables → Actions → Variables
→ New repository variable** `VITE_API_URL` = your Render address (no trailing slash), then **Actions → Deploy to GitHub Pages → Run workflow**.
Also set `ALLOWED_ORIGINS` on Render (step 1). Render's free plan sleeps when idle, so the first sign-in after a quiet spell can take up to a minute.

## 3. Try it

Open the site and tap **Sign in** or **Create account**, then continue with Google. Read a chapter, then sign in on a second device or browser:
**Continue reading** should open at the same verse, and your name, accent colour and text size should be there. Existing password accounts are not automatically
linked to Google accounts; they need a separate migration before their saved data can be shared.

## Try it on your computer first

```bash
npm run dev:local     # http://localhost:3000
```

This starts a pretend MasterAPI in memory, the accounts server, and the website together. Emails are printed in the terminal instead of sent.
Nothing is saved when you stop it.

## What is stored in MasterAPI

| Key | Holds |
| --- | --- |
| `bible-google-user-<hash>` | stable app ID and verified email/name for a Google subject |
| `bible-google-session-<hash>` | verified user ID and a 30-day expiry for an app session |
| `bible-profile-<user id>` | `name`, `lastBook` / `lastChapter` / `lastVerse` (the book is a short code such as `JHN`), `updatedAt`, `textSize`, `theme`, `accentTheme`, `prefsUpdatedAt` |

The newest place and the newest settings win when you sign in on a second device.

## Good to know

- Sign-in lasts 30 days on a device. Signing out expires that app session.
- Google sign-in requests are rate limited (in memory, so a server restart clears the counts).
- Google subjects produce stable app IDs; the same Google account returns to the same saved profile.
- Deleting an account is not in version 1. To remove one, delete its two keys in MasterAPI.
