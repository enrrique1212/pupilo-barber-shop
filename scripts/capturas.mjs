// Capturas para revisión visual: node scripts/capturas.mjs <url> <carpeta> <ancho[xalto]>... [--completa]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const [url, out, ...sizes] = args.filter((a) => !a.startsWith('--'));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

await Promise.all(sizes.map(async (size) => {
  const [w, h = w < 800 ? 812 : 900] = size.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: w < 800 });
  const page = await ctx.newPage();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(size, m.type(), m.text()));
  page.on('pageerror', (e) => console.log(size, 'pageerror', e.message));
  page.on('response', (r) => r.status() >= 400 && console.log(size, r.status(), r.url()));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(3800);
  await page.screenshot({ path: `${out}/${w}-hero.png` });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 0) console.log(size, 'DESBORDE', over);
  // Recorre la página para activar las entradas y la carga diferida.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.6) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 130));
    }
  });
  await page.waitForTimeout(900);
  if (flags.includes('--completa')) {
    await page.addStyleTag({ content: '[data-bar],.barra,body>header{visibility:hidden!important}' });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: `${out}/${w}-completa.png`, fullPage: true });
  }
  await ctx.close();
}));
await browser.close();
