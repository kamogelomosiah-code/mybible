# Turning on accounts (MongoDB + MasterAPI)

The app works without any of this: everyone can read, and the place they stopped is kept on their own device.
Doing these steps adds **sign up / sign in**, and makes **Continue reading, your name and your settings follow you to other devices**.

## How it fits together

```
phone / computer  ──►  this site's server (npm start, on Render)  ──►  MongoDB     accounts: email, username, name, PIN hash, PIN hint, sessions
   the app               holds the keys, nothing else               ──►  MasterAPI   saved place and settings, posts, plans, email codes
```

People sign up with **their first and last name, a username, their email and a PIN** (4 to 6 numbers), plus an optional PIN hint. They sign in with their email
or username and the PIN. Sign-up is still only asked for when someone shares something; reading never needs an account.

## 1. Set the environment variables on Render

Open the Render service → **Environment** → add these, then **Save** (Render redeploys). Build command `npm install && npm run build`, start command `npm start`.

| Variable | Value |
| --- | --- |
| `MASTERAPI_URL` | `https://masterapi-main-h89a.onrender.com` |
| `MASTERAPI_KEY` | your MasterAPI app key (`mk_live_…`). Keep it secret: only here, never in the code or the browser |
| `MONGODB_URI` | your MongoDB connection string, e.g. from MongoDB Atlas (free tier is fine): `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/bible?retryWrites=true&w=majority`. The part after `.net/` is the database name (`bible` if you leave it out). Keep it secret. In Atlas, under **Network Access**, allow Render to connect (`0.0.0.0/0`, or Render's outbound addresses) |
| `ALLOWED_ORIGINS` | only if you also use GitHub Pages: `https://kamogelomosiah-code.github.io` (several can be separated by commas) |
| `OPENROUTER_API_KEY` | your OpenRouter key (`sk-or-…`), for **Explain (AI)**. Keep it secret like the MasterAPI key |
| `OPENROUTER_MODEL` | optional: any OpenRouter model id, e.g. `openai/gpt-4o-mini` (the default) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | only if you'd rather use Google Gemini directly; ignored when `OPENROUTER_API_KEY` is set |

When these are set, Settings shows an **Account** section, and sharing (a verse or a reading plan) asks people to create an account with their name. Without `MASTERAPI_URL` and `MASTERAPI_KEY` the site is a plain reader; without `MONGODB_URI` people can read and browse, but nobody can sign up or sign in.

## What the server also does

With `MASTERAPI_URL` and `MASTERAPI_KEY` set, these switch on too:

- **Explain (AI)** uses OpenRouter when `OPENROUTER_API_KEY` is set (its Responses API, `POST https://openrouter.ai/api/v1/responses`, streamed; the
  key stays on the server), else Gemini when `GEMINI_API_KEY` is set, else MasterAPI's `POST /ai/chat`. Anyone can use it, limited to 30 questions an hour per visitor.
- **Reading plans** that readers share are stored in the MasterAPI collection `bible_plans` (10 an hour each; people can remove their own). Progress on
  plans is saved in each reader's profile. The starter plans are built into the app.
- **Community** posts are stored in the MasterAPI collection `bible_posts`. Anyone can read them; posting needs an account (10 posts an hour each), and people
  can remove their own posts. There is no moderation screen yet: to take a post down, delete it from `bible_posts` in the MasterAPI console.

## 2. Forgot your PIN

1. The person types their email or username and sees **the hint they wrote at sign-up**, and can try their PIN again (wrong tries still count towards the lock).
2. If that doesn't help, **Email me a code** sends a 6-digit code (MasterAPI `otp.send`) to their email, shown masked (`du•••@gmail.com`). With the code they
   choose a new PIN and hint. That unlocks the account and signs out every other device.

The PIN itself is never stored, so nobody (not even the admin) can see it or show part of it: only a salted scrypt hash is kept.

## 3. GitHub Pages copy (optional)

The Pages site is static, so it needs to be told where the accounts server is: in the repository, **Settings → Secrets and variables → Actions → Variables
→ New repository variable** `VITE_API_URL` = your Render address (no trailing slash), then **Actions → Deploy to GitHub Pages → Run workflow**.
Also set `ALLOWED_ORIGINS` on Render (step 1). Render's free plan sleeps when idle, so the first sign-in after a quiet spell can take up to a minute.

## 4. Try it

Open the site, tap **Sign in → New here? Create an account**, and sign up. Read a chapter, then sign in on a second device or browser:
**Continue reading** should open at the same verse, and your name and text size should be there. Try **Forgot your PIN?** too.

## Try it on your computer first

```bash
npm run dev:local     # http://localhost:3000
```

This starts a pretend MasterAPI in memory, the accounts server (accounts kept in memory instead of MongoDB), and the website together. Emails are printed in
the terminal instead of sent.
Nothing is saved when you stop it.

## What is stored where

| Where | Holds |
| --- | --- |
| MongoDB `bible_users` | `id`, `email`, `username`, `name`, `pinHash` (salted scrypt, never the PIN), `hint`, wrong-PIN count and lock time, `createdAt` |
| MongoDB `bible_sessions` | the SHA-256 of each sign-in token (not the token), whose account it is, when it expires; MongoDB deletes expired ones itself |
| MasterAPI `bible-profile-<user id>` | `name`, `lastBook` / `lastChapter` / `lastVerse` (the book is a short code such as `JHN`), `updatedAt`, `textSize`, `theme`, `prefsUpdatedAt` |

The newest place and the newest settings win when you sign in on a second device.

## Good to know

- Sign-in lasts 90 days on a device. Signing out ends that session on the server too. Choosing a new PIN signs out every other device.
- A PIN has few possible values, so wrong PINs are limited per account, in the database (a restart doesn't clear it): 5 wrong in a row lock the account
  for 15 minutes, the next lock 30, then 60, up to a day. Each IP address is also limited, and so are email codes (5 wrong codes per 15 minutes, 3 emails an hour).
- Easy PINs (1111, 1234, 9876 …) are refused, and a hint can't contain the PIN or long numbers.
- Accounts made before the move to MongoDB (in MasterAPI) don't carry over: those people sign up again. Their old saved data stays in MasterAPI.
- Deleting an account is not in this version. To remove one, delete it from `bible_users` (and its sessions) in MongoDB.
