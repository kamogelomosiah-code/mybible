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
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.xml', '.webmanifest']);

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
    // Chapters and books have their own pre-built pages. A verse address (/read/JHN/3/16) gets its chapter's page;
    // anything else gets the app with a 404 status, so search engines don't index made-up addresses.
    const urlPath = (req.url || '/').split('?')[0];
    let found = fileFor(urlPath);
    let status = 200;
    if (!found && !extname(urlPath)) {
      const parts = urlPath.split('/').filter(Boolean);
      for (let n = parts.length - 1; n > 0 && !found; n--) found = fileFor(`/${parts.slice(0, n).join('/')}/index.html`);
    }
    if (!found) {
      found = fileFor('/404.html') || fileFor('/index.html');
      status = 404;
    }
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
        : ext === '.json' || ext === '.svg' || ext === '.woff2' || ext === '.png'
          ? 'public, max-age=86400'
          : status !== 200
            ? 'no-cache'
            : // Pages: browsers revalidate, while Cloudflare may keep a copy for 10 minutes and serve it stale
              // while the (free, sleeping) server wakes up or if it is down.
              'public, max-age=0, s-maxage=600, stale-while-revalidate=86400, stale-if-error=604800',
      'Last-Modified': found.st.mtime.toUTCString(),
      // The Bible text is a small public API: any site may read it.
      ...(urlPath.startsWith('/bibles/') ? { 'Access-Control-Allow-Origin': '*' } : {}),
      Vary: 'Accept-Encoding',
    };
    const gzip = COMPRESS.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gzip) headers['Content-Encoding'] = 'gzip';
    else headers['Content-Length'] = found.st.size;
    res.writeHead(status, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = createReadStream(found.full);
    (gzip ? stream.pipe(createGzip()) : stream).pipe(res);
  };
}
