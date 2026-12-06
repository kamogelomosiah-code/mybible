// Runs the site: serves dist/ and the accounts API (/api/*). This is what `npm start` runs, and what Render runs.
// Settings (environment variables), all optional; without MASTERAPI_URL and MASTERAPI_KEY the site is just the reader, with no sign-in:
//   MASTERAPI_URL, MASTERAPI_KEY   your MasterAPI: it signs people up and in and stores their saved place and settings
//   GOOGLE_CLIENT_ID               Google Identity Services web client id (also set VITE_GOOGLE_CLIENT_ID at build time)
//   ALLOWED_ORIGINS                other sites allowed to call the API, comma separated (e.g. https://kamogelomosiah-code.github.io)
//   MASTERAPI_RESET_PATH           only if MasterAPI has a "set new password" call; turns on "Forgot password?" (see docs/ACCOUNTS-SETUP.md)
//   OPENROUTER_API_KEY             OpenRouter key for AI Explain (Responses API). This is the AI the app uses when it is set
//   OPENROUTER_MODEL               optional OpenRouter model id; defaults to openai/gpt-4o-mini (see server/openrouter.mjs)
//   GEMINI_API_KEY, GEMINI_MODEL   Google Gemini instead, used only when OPENROUTER_API_KEY is not set
//   DEEPL_AUTH_KEY                 DeepL API key for on-demand translation of the open Bible chapter
//   (with neither key, AI Explain uses MasterAPI's own AI)
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { OAuth2Client } from 'google-auth-library';
import { DeepLClient } from 'deepl-node';
import { createApi } from './server/api.mjs';
import { createGemini } from './server/gemini.mjs';
import { createOpenRouter } from './server/openrouter.mjs';
import { createMasterApi } from './server/masterapi.mjs';
import { createStatic } from './server/static.mjs';

const env = process.env;
const root = fileURLToPath(new URL('./dist/', import.meta.url));
const dailyVerses = JSON.parse(readFileSync(new URL('./public/verse-of-day.json', import.meta.url), 'utf8'));
const port = Number(env.PORT) || 3000;
const serveSite = createStatic(root);
const translator = env.DEEPL_AUTH_KEY ? new DeepLClient(env.DEEPL_AUTH_KEY) : null;
console.log(translator ? '[translation] DeepL page translation is configured.' : '[translation] Page translation is off: set DEEPL_AUTH_KEY.');

/** The Berean Standard Bible text of one chapter, from the built site (dist/bibles/BSB), for writing chapter overviews. */
const bookCache = new Map();
function bibleText(book, chapter) {
  if (!/^[0-9A-Z]{3}$/.test(book)) return null;
  if (!bookCache.has(book)) {
    try {
      bookCache.set(book, JSON.parse(readFileSync(new URL(`./dist/bibles/BSB/${book}.json`, import.meta.url), 'utf8')));
    } catch {
      return null;
    }
    if (bookCache.size > 12) bookCache.delete(bookCache.keys().next().value);
  }
  return bookCache.get(book)?.[chapter - 1] ?? null;
}

let api = null;
if (env.MASTERAPI_URL && env.MASTERAPI_KEY) {
  const master = createMasterApi({ url: env.MASTERAPI_URL, key: env.MASTERAPI_KEY, resetPath: env.MASTERAPI_RESET_PATH || '' });
  // The AI behind Explain: OpenRouter if its key is set, else Gemini, else MasterAPI's own.
  const ai = env.OPENROUTER_API_KEY
    ? createOpenRouter({
        apiKey: env.OPENROUTER_API_KEY,
        ...(env.OPENROUTER_MODEL ? { model: env.OPENROUTER_MODEL } : {}),
        siteUrl: env.SITE_URL || '',
        appName: env.VITE_APP_NAME || 'Daily Bible',
      })
    : env.GEMINI_API_KEY
      ? createGemini({ apiKey: env.GEMINI_API_KEY, ...(env.GEMINI_MODEL ? { model: env.GEMINI_MODEL } : {}) })
      : null;
  const googleClient = env.GOOGLE_CLIENT_ID ? new OAuth2Client(env.GOOGLE_CLIENT_ID) : null;
  const verifyGoogleToken = googleClient
    ? async (idToken) => {
        try {
          const ticket = await googleClient.verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
          return ticket.getPayload();
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (/^(Wrong number of segments in token|Invalid token signature:|No issue time in token:|No expiration time in token:|Token used too early,|Token used too late,|Wrong recipient,|Wrong issuer,|No pem found for envelope:)/.test(message)) {
            throw Object.assign(new Error('Google ID token is invalid'), { code: 'google/invalid-token' });
          }
          throw error;
        }
      }
    : null;
  console.log(googleClient ? '[auth] Google sign-in token verification is configured.' : '[auth] Google sign-in is off: set GOOGLE_CLIENT_ID.');
  console.log(ai ? `[ai] AI Explain uses ${ai.name} (${ai.model}).` : '[ai] No OPENROUTER_API_KEY or GEMINI_API_KEY: AI Explain uses MasterAPI’s AI.');
  api = createApi({
    master,
    dailyVerses,
    ...(ai ? { ai } : {}),
    ...(verifyGoogleToken ? { verifyGoogleToken } : {}),
    ...(translator ? { translator } : {}),
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1',
  });
} else {
  console.log('[auth] MASTERAPI_URL / MASTERAPI_KEY not set: running as a plain reader, without accounts.');
  if (translator) {
    api = createApi({
      translator,
      allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
      trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1',
    });
  }
}

createServer(async (req, res) => {
  if ((req.url || '').startsWith('/api/')) {
    if (api && (await api(req, res))) return;
    // No accounts here: say so plainly, so the app hides sign-in.
    const health = req.url === '/api/health';
    res.writeHead(health ? 200 : 503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(health ? { ok: true, accounts: false } : { error: { code: 'accounts/off', message: 'Accounts are not set up on this site' } }));
    return;
  }
  serveSite(req, res);
}).listen(port, () => console.log(`Listening on http://localhost:${port}`));
