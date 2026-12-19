// Makes the PNG icons and the social preview picture from public/icons/icon.svg.
// Run once after changing the icon: node scripts/build_icons.cjs   (needs Playwright with Chromium installed)
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const svg = readFileSync(join(root, 'public/icons/icon.svg'), 'utf8')
  .replace(/\sclass="icon"/, '')
  .replace(/\sstyle="[^"]*"/, '');
const titledSvg = svg.replace(/(<svg\b[^>]*>)/, '$1<title>Daily Bible</title>');
const font = (w) => `data:font/woff2;base64,${readFileSync(join(root, `node_modules/@fontsource/poppins/files/poppins-latin-${w}-normal.woff2`)).toString('base64')}`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const shot = async (html, w, h, out, transparent = true) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(root, out), omitBackground: transparent });
  };
  const icon = (size) => titledSvg.replace(/<svg(?=\s|>)/, `<svg width="${size}" height="${size}" style="display:block"`);
  for (const size of [32, 180, 192, 512]) await shot(icon(size), size, size, `public/icons/icon-${size}.png`, size !== 180);
  // Maskable (Android): full-bleed colour, book kept inside the middle 80%.
  const maskable = titledSvg.replace('rx="112"', 'rx="0"').replace(/<path|<g/, (m) => `<g transform="translate(51.2 51.2) scale(.8)">${m}`).replace('</svg>', '</g></svg>');
  await shot(maskable.replace('<svg ', '<svg width="512" height="512" style="display:block" '), 512, 512, 'public/icons/icon-maskable-512.png', false);
  // Social preview (Open Graph): 1200 x 630.
  await shot(
    `<style>@font-face{font-family:P;font-weight:600;src:url(${font(600)})}@font-face{font-family:P;font-weight:400;src:url(${font(400)})}</style>
     <div style="width:1200px;height:630px;background:#faf8f5;display:flex;align-items:center;gap:64px;padding:0 110px;box-sizing:border-box;font-family:P">
       ${icon(300)}
       <div><div style="font-size:84px;font-weight:600;color:#1f1f1f;line-height:1.1">Daily Bible</div>
       <div style="margin-top:22px;font-size:36px;color:#6b6b6b;line-height:1.35">Read the Bible online.<br>Simple, free, no ads.</div>
       <div style="margin-top:36px;width:96px;height:8px;border-radius:4px;background:#829525"></div></div>
     </div>`,
    1200,
    630,
    'public/og-image.png',
    false,
  );
  await browser.close();
})();
