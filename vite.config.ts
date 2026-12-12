import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
// @ts-expect-error plain JavaScript module shared with scripts/prerender.mjs
import { homeTags, siteUrl } from './scripts/seo.mjs';

// Pages have real addresses (/read/JHN/3), so the site needs to know the folder it is served from:
// '/' on Render (the default), '/mybible/' on GitHub Pages (the deploy workflow sets VITE_BASE).
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const appName = env.VITE_APP_NAME || 'Daily Bible';
  // Optional Google tags, switched on by setting these on the host (e.g. Render's Environment page) before a build.
  const gaId = /^G-[A-Z0-9]+$/.test(env.GA_MEASUREMENT_ID || '') ? env.GA_MEASUREMENT_ID : '';
  const verify = (env.GOOGLE_SITE_VERIFICATION || '').replace(/[^\w-]/g, '');
  const googleTags = [
    verify && `<meta name="google-site-verification" content="${verify}" />`,
    gaId &&
      `<script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>\n    <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaId}');</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');
  return {
    base: (env.VITE_BASE || '/').replace(/\/?$/, '/'),
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'app-name-and-seo',
        transformIndexHtml: (html: string) =>
          html.replace('%APP_NAME%', appName.replace(/[<&>"]/g, '')).replace('<!--google-->', googleTags).replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, `<!--seo-->\n    ${homeTags(env)}\n    <!--/seo-->`),
      },
    ],
    define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify('V1.40'), 'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl(env)) },
    server: {
      port: 3000,
      host: '0.0.0.0',
      // `npm run dev:local` starts the accounts server too; forward /api to it.
      proxy: process.env.VITE_DEV_API ? { '/api': process.env.VITE_DEV_API } : undefined,
    },
  };
});
