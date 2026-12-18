// Lighthouse sobre las versiones compiladas: node scripts/medir.mjs  (compila antes con npm run compilar:pruebas)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from 'chrome-launcher';
import lighthouse, { desktopConfig } from 'lighthouse';
import { chromium } from 'playwright';

mkdirSync('docs/informes', { recursive: true });
const servers = [['dist', 4951], ['dist-produccion', 4953]].map((a) => spawn(process.execPath, ['scripts/servir.mjs', ...a.map(String)]));
await new Promise((r) => setTimeout(r, 900));
const chrome = await launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new', '--no-sandbox'] });
const rows = [];
for (const [name, url] of [['Demostración', 'http://localhost:4951/'], ['Producción', 'http://localhost:4953/'], ['Panel (demo)', 'http://localhost:4951/admin/']]) {
  for (const mode of ['móvil', 'escritorio']) {
    const runs = [];
    for (let i = 0; i < 3; i++) runs.push((await lighthouse(url, { port: chrome.port, logLevel: 'error' }, mode === 'escritorio' ? desktopConfig : undefined)).lhr);
    runs.sort((a, b) => a.categories.performance.score - b.categories.performance.score);
    const r = runs[1]; // mediana de tres
    const c = (k) => Math.round(r.categories[k].score * 100);
    const row = { página: name, modo: mode, rendimiento: c('performance'), accesibilidad: c('accessibility'), prácticas: c('best-practices'), seo: c('seo'),
      LCP: r.audits['largest-contentful-paint'].displayValue, CLS: r.audits['cumulative-layout-shift'].displayValue, TBT: r.audits['total-blocking-time'].displayValue, peso: r.audits['total-byte-weight'].displayValue };
    rows.push(row);
    console.log(Object.values(row).join(' | '));
    const bad = Object.values(r.audits).filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative').map((a) => `${a.id}${a.displayValue ? ` (${a.displayValue})` : ''}`);
    console.log('   ', bad.join(', '));
  }
}
writeFileSync('docs/informes/lighthouse.json', JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), version: 'mediana de 3', rows }, null, 2));
try { chrome.kill(); } catch { /* carpeta temporal en uso en Windows */ }
servers.forEach((s) => s.kill());
process.exit(0);
