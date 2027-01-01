# Turning on accounts

The app works without an account: readers can read the Bible and keep their place on their device. Accounts sync a reader's place, name and settings across devices.

## How it fits together

```
phone / computer  ──►  this site's server (npm start, on Render)  ──►  MasterAPI
   the app               holds server keys                              stores accounts, saved place/settings, posts and plans
                              │
                              └──► EmailJS sends one-time password-reset links
```

People sign up with their name, email and password. They can then create a passkey on their device using its fingerprint reader, Face ID, Touch ID or screen lock. Biometric data stays on the device. A password remains available for signing in from another device.

## 1. Set environment variables on Render

Open the Render service → **Environment** → add these, then **Save** (Render redeploys). Build command `npm install && npm run build`, start command `npm start`.

| Variable | Value |
| --- | --- |
| `MASTERAPI_URL` | `https://masterapi-main-h89a.onrender.com` |
| `MASTERAPI_KEY` | Your MasterAPI app key. Keep it secret: only on the server, never in the code or browser |
| `EMAILJS_SERVICE_ID` | `service_nby5o9g` |
| `EMAILJS_TEMPLATE_ID` | `template_f5wk353` |
| `EMAILJS_PUBLIC_KEY` | Your EmailJS public key. EmailJS IDs and public key are used server-side |
| `SITE_URL` | The site origin used when building reset links, e.g. `https://mybible.space` |
| `ALLOWED_ORIGINS` | Only if you also use GitHub Pages: `https://kamogelomosiah-code.github.io` |
| `OPENROUTER_API_KEY` | Optional key for AI Explain and the daily Explore story; keep it secret |
| `OPENROUTER_MODEL` | Optional model id, e.g. `openai/gpt-4o-mini` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional Gemini setup; ignored when `OPENROUTER_API_KEY` is set |

The provided EmailJS service and template IDs and public key are defaults in `server.mjs`; set environment overrides if needed. Update the EmailJS template to address the recipient using `{{email}}` (or `{{to_email}}`) and make its reset button link to `{{reset_url}}`. The link contains a random one-time token, expires after 10 minutes, and is invalidated when a newer link is requested.

Without `MASTERAPI_URL` and `MASTERAPI_KEY` the site is a plain reader. Password reset is enabled only when EmailJS is configured.

## First admin and book library

1. In the deployment's protected environment settings (for example, Render), set `ADMIN_EMAILS` to the exact email address you control. Separate multiple addresses with commas. Do not put this value in a `VITE_*` variable, browser code, or a public repository file.
2. Deploy/restart the server, then create an account with that email through the ordinary sign-up form. Sign-up only accepts a name, email and password; it cannot assign admin roles.
3. Sign in and open `/admin`. The server checks the signed-in email against `ADMIN_EMAILS` for every privileged action. A normal account receives HTTP 403 even if it opens the URL directly.
4. Use **Book library** to import a TXT, EPUB or PDF book (up to 25 MB), review/edit its metadata and chapters, then save it as a draft or publish it. PDF import loads PDF.js from cdnjs; it needs an internet connection and selectable text (scanned PDFs need OCR first). Uploaded content is parsed in the browser and the cleaned chapters and cover are stored in MasterAPI.
5. The admin dashboard shows aggregate page views and API request/transfer counts. It stores no visitor addresses and keeps metrics in memory only; counts reset when the server restarts.

The daily Explore story is generated through the configured AI provider on its first request each UTC day, then saved in MasterAPI so all readers see the same story. OpenRouter is preferred when `OPENROUTER_API_KEY` is configured.

Keep the deployment account and `ADMIN_EMAILS` restricted to trusted administrators. Removing an address from that server setting revokes its admin access on the next request.

## 2. Password recovery

1. The reader enters their email address and requests a reset link. The app always shows the same confirmation whether or not an account exists.
2. The server sends a random one-time link through EmailJS. It expires after 10 minutes, requests are rate-limited, and only a hash of the token is stored.
3. After the link is verified, the reader chooses and confirms a new password. Existing sessions are ended. Passwords are never sent by email.

Passwords are stored as salted scrypt hashes. Legacy PIN hints are never exposed by the recovery API.

## 3. GitHub Pages copy (optional)

The Pages site is static, so it needs the accounts server address: in the repository, **Settings → Secrets and variables → Actions → Variables → New repository variable** `VITE_API_URL` = your Render address (no trailing slash), then run **Actions → Deploy to GitHub Pages**. Also set `ALLOWED_ORIGINS` on Render. The first sign-in after the free Render service has slept may take up to a minute.

## 4. Try it

Open the site, tap **Sign in → New here? Create an account**, and sign up. Set up a passkey, then try password sign-in on another device. Test password recovery with an email address you control.

## Try it on your computer

```bash
npm run dev:local
```

This starts a pretend MasterAPI, an accounts server and the website. Reset codes are printed to the terminal instead of sent through EmailJS.

## What is stored

| Key/data | Holds |
| --- | --- |
| MasterAPI `bible-acct-<id>` | Account email/name, salted password hash, legacy PIN hash/hint when present, lock state |
| MasterAPI `bible-acct-email-<hash>`, `bible-acct-user-<hash>` | Account lookup entries |
| MasterAPI `bible-passkey-<hash>` | Passkey public key and authenticator counter; never biometric data |
| MasterAPI `bible-reset-link-<hash>` | Account email and expiry for a hashed, temporary reset token |
| MasterAPI `bible-sess-<hash>` | Session hash and expiry |
| MasterAPI `bible-profile-<user id>` | Name, last read place, text size, theme and preferences |

The newest place and settings win when the reader signs in on another device.

## Good to know

- Sign-in lasts 90 days on a device. Signing out ends the session on the server; resetting a password ends the account's other sessions.
- Five wrong passwords lock the account for 15 minutes; later locks increase up to a day. Reset requests are limited to three per hour per address and ten per hour per IP. Token guesses are limited to five per 15 minutes.
- Existing PIN accounts can use email recovery to choose a password. They should not share or retain any old PIN hint.
- Deleting an account is not supported in this version. Remove its account keys in MasterAPI to delete it.
- Run one server instance: account creation and reset-code consumption rely on the app's single-server deployment.
