// Runs the site: serves dist/ and the accounts API (/api/*). This is what `npm start` runs, and what Render runs.
// Settings (environment variables), all optional; without MASTERAPI_URL and MASTERAPI_KEY the site is just the reader, with no sign-in:
//   MASTERAPI_URL, MASTERAPI_KEY   your MasterAPI: stores saved places, settings, posts and plans, and emails the PIN reset codes
//   MONGODB_URI                    MongoDB connection string: turns on sign-up and sign-in (email, username, name, PIN). Without it there are no accounts
//   ALLOWED_ORIGINS                other sites allowed to call the API, comma separated (e.g. https://kamogelomosiah-code.github.io)
//   OPENROUTER_API_KEY             OpenRouter key for AI Explain (Responses API). This is the AI the app uses when it is set
//   OPENROUTER_MODEL               optional OpenRouter model id; defaults to openai/gpt-4o-mini (see server/openrouter.mjs)
//   GEMINI_API_KEY, GEMINI_MODEL   Google Gemini instead, used only when OPENROUTER_API_KEY is not set
//   (with neither key, AI Explain uses MasterAPI's own AI)
//   ADMIN_EMAILS                   who reviews the plans readers share (and can remove any post or comment), comma separated
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApi } from './server/api.mjs';
import { createAccounts, createMemoryStore, createMongoStore } from './server/accounts.mjs';
import { createGemini } from './server/gemini.mjs';
import { createOpenRouter } from './server/openrouter.mjs';
import { createMasterApi } from './server/masterapi.mjs';
import { createStatic } from './server/static.mjs';

const env = process.env;
const root = fileURLToPath(new URL('./dist/', import.meta.url));
const dailyVerses = JSON.parse(readFileSync(new URL('./public/verse-of-day.json', import.meta.url), 'utf8'));
const port = Number(env.PORT) || 3000;
const serveSite = createStatic(root);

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
  const master = createMasterApi({ url: env.MASTERAPI_URL, key: env.MASTERAPI_KEY });
  // Accounts live in MongoDB. "memory" (used by npm run dev:local) keeps them in memory instead, until the server stops.
  let accounts = null;
  if (env.MONGODB_URI) {
    try {
      const store = env.MONGODB_URI === 'memory' ? createMemoryStore() : await createMongoStore(env.MONGODB_URI);
      accounts = createAccounts({ store });
      console.log(env.MONGODB_URI === 'memory' ? '[auth] Accounts are kept in memory (dev only).' : '[auth] Accounts are stored in MongoDB.');
    } catch (e) {
      console.error('[auth] Could not connect to MongoDB, so sign-in is off until the next restart:', e?.message);
    }
  } else {
    console.log('[auth] MONGODB_URI not set: sign-up and sign-in are off.');
  }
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
  console.log(ai ? `[ai] AI Explain uses ${ai.name} (${ai.model}).` : '[ai] No OPENROUTER_API_KEY or GEMINI_API_KEY: AI Explain uses MasterAPI’s AI.');
  api = createApi({
    master,
    accounts,
    dailyVerses,
    bibleText,
    admins: (env.ADMIN_EMAILS || '').split(',').map((s) => s.trim()).filter(Boolean),
    ...(ai ? { ai } : {}),
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1',
  });
} else {
  console.log('[auth] MASTERAPI_URL / MASTERAPI_KEY not set: running as a plain reader, without accounts.');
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
