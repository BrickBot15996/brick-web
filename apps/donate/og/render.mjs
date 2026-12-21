// Renders og.html into og-en.jpg and og-ro.jpg beside it (1200×630). Run from the repo root: node apps/donate/og/render.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('.', import.meta.url));
const b = await chromium.launch({ args: ['--disable-web-security'] });   // the masks load the logo from the CDN (no CORS for file://)
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ['en', 'ro']) {
  await p.goto(`file://${dir}og.html?lang=${lang}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.locator('.og').screenshot({ path: `${dir}og-${lang}.jpg`, type: 'jpeg', quality: 86 });
}
await b.close();
