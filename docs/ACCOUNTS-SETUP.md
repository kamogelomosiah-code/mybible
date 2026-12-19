# Turning on accounts

The app works without an account: readers can read the Bible and keep their place on their device. Accounts sync a reader's place, name and settings across devices.

## How it fits together

```
phone / computer  ──►  this site's server (npm start, on Render)  ──►  MasterAPI
   the app               holds server keys                              stores accounts, saved place/settings, posts and plans
                              │
                              └──► EmailJS sends one-time password-reset codes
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
| `ALLOWED_ORIGINS` | Only if you also use GitHub Pages: `https://kamogelomosiah-code.github.io` |
| `OPENROUTER_API_KEY` | Optional key for AI Explain; keep it secret |
| `OPENROUTER_MODEL` | Optional model id, e.g. `openai/gpt-4o-mini` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional Gemini setup; ignored when `OPENROUTER_API_KEY` is set |

The provided EmailJS service and template IDs and public key are defaults in `server.mjs`; set environment overrides if needed. The reset email template should address the recipient using `{{email}}` (or `{{to_email}}`) and show the one-time code using `{{passcode}}`.

Without `MASTERAPI_URL` and `MASTERAPI_KEY` the site is a plain reader. Password reset is enabled only when EmailJS is configured.

## 2. Password recovery

1. The reader enters their email address and requests a one-time code.
2. The server sends a six-digit code through EmailJS. The code expires after 10 minutes, reset requests and guesses are rate-limited, and only a keyed hash of the code is stored.
3. After the code is verified, the reader chooses a new password. Existing sessions are ended. Passwords are never sent by email.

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
| MasterAPI `bible-reset-code-<hash>` | Keyed hash and expiry for a temporary reset code |
| MasterAPI `bible-sess-<hash>` | Session hash and expiry |
| MasterAPI `bible-profile-<user id>` | Name, last read place, text size, theme and preferences |

The newest place and settings win when the reader signs in on another device.

## Good to know

- Sign-in lasts 90 days on a device. Signing out ends the session on the server; resetting a password ends the account's other sessions.
- Five wrong passwords lock the account for 15 minutes; later locks increase up to a day. Reset requests are limited to three per hour per address and ten per hour per IP. Code guesses are limited to five per 15 minutes.
- Existing PIN accounts can use email recovery to choose a password. They should not share or retain any old PIN hint.
- Deleting an account is not supported in this version. Remove its account keys in MasterAPI to delete it.
- Run one server instance: account creation and reset-code consumption rely on the app's single-server deployment.
