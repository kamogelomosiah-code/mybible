// Head tags for search engines and link previews. Used by vite.config.ts (the home page) and scripts/prerender.mjs (every other page).
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The address search engines should treat as the real one. Set SITE_URL on Render and in the GitHub variables to change it. */
export const siteUrl = (env = process.env) => (env.SITE_URL || env.VITE_SITE_URL || 'https://mybible.space/').replace(/\/?$/, '/');
export const basePath = (env = process.env) => (env.VITE_BASE || '/').replace(/\/?$/, '/');
export const appName = (env = process.env) => (env.VITE_APP_NAME || 'Daily Bible').replace(/[<&>"]/g, '');

/** Everything between <!--seo--> and <!--/seo--> in index.html. path is the page's address without the site, e.g. 'read/JHN/3/'. */
export function seoTags({ site, app, title, description, path = '', noindex = false, type = 'website', jsonld }) {
  const url = site + path;
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    noindex
      ? '<meta name="robots" content="noindex, follow" />'
      : `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />\n    <link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:site_name" content="${esc(app)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(site)}og-image.png" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(site)}og-image.png" />`,
    ...(jsonld ? [`<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>`] : []),
  ].join('\n    ');
}

export const HOME_DESCRIPTION =
  'Read the Bible online, free, with no account needed. Verse of the day, 66 books in many translations, highlights, and simple explanations of any passage.';

export function homeTags(env = process.env) {
  const site = siteUrl(env);
  const app = appName(env);
  return seoTags({
    site,
    app,
    title: `${app}: read the Bible online`,
    description: HOME_DESCRIPTION,
    jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: app, url: site, description: HOME_DESCRIPTION },
  });
}
