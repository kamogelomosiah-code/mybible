import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { createGzip } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);

/** Serves the built site from `root` (a folder path ending in a separator), with gzip, caching and a fallback to index.html. */
export function createStatic(root) {
  function fileFor(urlPath) {
    let path;
    try {
      path = decodeURIComponent(urlPath.split('?')[0]);
    } catch {
      return null;
    }
    const full = normalize(join(root, path));
    if (full !== root.slice(0, -1) && !full.startsWith(root)) return null; // no ../ escapes
    try {
      const st = statSync(full);
      if (st.isDirectory()) return fileFor(join(path, 'index.html'));
      return { full, st };
    } catch {
      return null;
    }
  }

  return function serve(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    // Unknown paths get the app itself (the stock app under /stock/); the reader reads its place from the #/... part of the address.
    const url = req.url || '/';
    const found = fileFor(url) || (url.startsWith('/stock/') && fileFor('/stock/index.html')) || fileFor('/index.html');
    if (!found) {
      res.writeHead(500, { 'Content-Type': 'text/plain' }).end('dist/ is missing: run npm run build first.');
      return;
    }
    const ext = extname(found.full);
    const headers = {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      // Built JS/CSS have hashed names and never change; Bible text changes rarely; the page itself always revalidates.
      'Cache-Control': found.full.includes(`${sep}assets${sep}`)
        ? 'public, max-age=31536000, immutable'
        : ext === '.json'
          ? 'public, max-age=86400'
          : 'no-cache',
      'Last-Modified': found.st.mtime.toUTCString(),
      Vary: 'Accept-Encoding',
    };
    const gzip = COMPRESS.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gzip) headers['Content-Encoding'] = 'gzip';
    else headers['Content-Length'] = found.st.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = createReadStream(found.full);
    (gzip ? stream.pipe(createGzip()) : stream).pipe(res);
  };
}
