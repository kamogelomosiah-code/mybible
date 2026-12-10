// Builds the stock app (stock-app/) into dist/stock (its pages) and build/stock-api.cjs (its API), which server.mjs serves at /stock.
// Part of `npm run build`. Set SKIP_STOCK=1 to leave it out (the GitHub Pages build does, as Pages has no server).
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

if (process.env.SKIP_STOCK === '1') {
  console.log('[stock] SKIP_STOCK=1: not building the stock app.');
  process.exit(0);
}
const dir = fileURLToPath(new URL('../stock-app/', import.meta.url));
const run = (cmd) => execSync(cmd, { cwd: dir, stdio: 'inherit' });
if (!existsSync(`${dir}node_modules`)) run('npm ci --include=dev --no-audit --no-fund');
run('npm run build:embedded');
