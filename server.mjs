// Runs the site: serves dist/ and the accounts API (/api/*). This is what `npm start` runs, and what Render runs.
// Settings (environment variables), all optional; without MASTERAPI_URL and MASTERAPI_KEY the site is just the reader, with no sign-in:
//   MASTERAPI_URL, MASTERAPI_KEY   your MasterAPI: stores accounts (email, username, name, password hash), saved places, settings, posts and plans
//   EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY   send password-reset one-time codes (never passwords) through EmailJS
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
import { createAccounts, createMasterStore } from './server/accounts.mjs';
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
  // Accounts (email, username, name, PIN hash) are saved in MasterAPI too.
  const accounts = createAccounts({ store: createMasterStore(master) });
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
    emailjs: {
      serviceId: env.EMAILJS_SERVICE_ID ?? 'service_nby5o9g',
      templateId: env.EMAILJS_TEMPLATE_ID ?? 'template_f5wk353',
      publicKey: env.EMAILJS_PUBLIC_KEY ?? 'LGuvQ1lcyCwcl1xbZ',
    },
    siteUrl: env.SITE_URL || 'https://mybible.space',
    ...(env.EMAILJS_DEV_LOG_CODES === '1' ? {
      emailjsFetch: async (_url, options) => {
        const { email, reset_url: resetUrl } = JSON.parse(options.body).template_params;
        console.log(`[local email] password reset link for ${email}: ${resetUrl}`);
        return new Response('OK');
      },
    } : {}),
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1',
  });
} else {
  console.log('[auth] MASTERAPI_URL / MASTERAPI_KEY not set: running as a plain reader, without accounts.');
}

// Pages opened on the bare Render address (*.onrender.com) move to the real domain, so search engines index one copy.
const CANONICAL = (env.SITE_URL || 'https://mybible.space/').replace(/\/?$/, '');

createServer(async (req, res) => {
  const host = String(req.headers.host || '');
  if (host.endsWith('.onrender.com') && (req.method === 'GET' || req.method === 'HEAD') && !(req.url || '').startsWith('/api/')) {
    res.writeHead(301, { Location: CANONICAL + (req.url || '/'), 'Cache-Control': 'public, max-age=86400' }).end();
    return;
  }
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
