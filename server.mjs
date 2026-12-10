// Runs the site: serves dist/ and the accounts API (/api/*). This is what `npm start` runs, and what Render runs.
// Settings (environment variables), all optional; without MASTERAPI_URL and MASTERAPI_KEY the site is just the reader, with no sign-in:
//   MASTERAPI_URL, MASTERAPI_KEY   your MasterAPI: it signs people up and in and stores their saved place and settings
//   ALLOWED_ORIGINS                other sites allowed to call the API, comma separated (e.g. https://kamogelomosiah-code.github.io)
//   MASTERAPI_RESET_PATH           only if MasterAPI has a "set new password" call; turns on "Forgot password?" (see docs/ACCOUNTS-SETUP.md)
// The stock manager (stock-app/) is served at /stock, its API at /stock/api. Its settings: OWNER_PASSCODE, ADMIN_PASSCODE (required to sign in),
// SESSION_SECRET, GEMINI_API_KEY; it shares MASTERAPI_URL / MASTERAPI_KEY with the reader. See stock-app/README.md.
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createApi } from './server/api.mjs';
import { createMasterApi } from './server/masterapi.mjs';
import { createStatic } from './server/static.mjs';

const env = process.env;
const root = fileURLToPath(new URL('./dist/', import.meta.url));
const port = Number(env.PORT) || 3000;
const serveSite = createStatic(root);

let api = null;
if (env.MASTERAPI_URL && env.MASTERAPI_KEY) {
  api = createApi({
    master: createMasterApi({ url: env.MASTERAPI_URL, key: env.MASTERAPI_KEY, resetPath: env.MASTERAPI_RESET_PATH || '' }),
    allowedOrigins: (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1',
  });
} else {
  console.log('[auth] MASTERAPI_URL / MASTERAPI_KEY not set: running as a plain reader, without accounts.');
}

// The stock manager's API, built by `npm run build` (scripts/build-stock.mjs).
const stockApiFile = fileURLToPath(new URL('./build/stock-api.cjs', import.meta.url));
let stockApi = null;
if (existsSync(stockApiFile)) {
  const { createStockApi } = createRequire(import.meta.url)(stockApiFile);
  stockApi = createStockApi({ demo: false, trustProxy: Boolean(env.RENDER) || env.TRUST_PROXY === '1' });
} else {
  console.log('[stock] build/stock-api.cjs is missing: /stock is off. Run npm run build.');
}

createServer(async (req, res) => {
  const url = req.url || '/';
  if (url === '/stock' || url.startsWith('/stock?')) {
    // The stock app's files are relative to /stock/, so the address needs the slash.
    res.writeHead(301, { Location: `/stock/${url.slice(6)}` }).end();
    return;
  }
  if (url.startsWith('/stock/api/')) {
    if (!stockApi) {
      res.writeHead(503, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'The stock manager is not set up on this server.' }));
      return;
    }
    req.url = url.slice('/stock'.length); // the stock API's routes start at /api
    stockApi(req, res);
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
