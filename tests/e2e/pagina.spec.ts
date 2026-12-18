import AxeBuilder from '@axe-core/playwright';
import { expect, fill, overflow, pickTime, test, walk, WIDTHS } from './comun';

for (const width of WIDTHS) {
  test(`sin desbordes a ${width} px, en la página y en la reserva`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 700 ? 780 : 900 });
    await page.goto('/');
    await walk(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.currentSrc).map((i) => i.currentSrc));
    expect(broken).toEqual([]);

    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('#inicio [data-book]').first().click();
    const inner = async () => {
      await page.waitForTimeout(700); // deja terminar la entrada del paso
      return page.locator('.bk').evaluate((d) => Math.max(...[d, ...d.querySelectorAll('.bk-body,.bk-foot')].map((e) => e.scrollWidth - e.clientWidth)));
    };
    await page.locator('.bk-opt').first().click();
    expect(await inner()).toBeLessThanOrEqual(0);
    await page.locator('[data-next]').click();
    await expect(page.locator('.bk [data-time]').first()).toBeVisible();
    expect(await inner()).toBeLessThanOrEqual(0);
    await pickTime(page);
    await fill(page);
    await expect(page.locator('[data-send]')).toBeInViewport();
    expect(await inner()).toBeLessThanOrEqual(0);
  });
}

test('el título y el texto de portada siguen ahí al volver arriba', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await walk(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(500);
  for (const s of ['#inicio h1', '#inicio .sub', '#inicio .cta']) {
    await expect(page.locator(s)).toBeInViewport();
    expect(await page.locator(s).evaluate((e) => { let o = 1; for (let n: Element | null = e; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; }), s).toBeGreaterThan(0.9);
  }
});

test('ningún enlace ni botón está vacío', async ({ page }) => {
  await page.goto('/');
  const bad = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>('a')].filter((a) => {
    const h = a.getAttribute('href');
    if (!h || h === '#') return true;
    return h.startsWith('#') && !document.getElementById(h.slice(1));
  }).map((a) => a.outerHTML.slice(0, 120)));
  expect(bad).toEqual([]);
  const unnamed = await page.evaluate(() => [...document.querySelectorAll('button,a')].filter((b) => !(b.textContent!.trim() || b.getAttribute('aria-label') || b.querySelector('img[alt]:not([alt=""])'))).map((b) => b.outerHTML.slice(0, 120)));
  expect(unnamed).toEqual([]);
});

test('menú móvil: abre, navega, cierra con Escape y devuelve el foco', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('[data-menu-open]').click();
  await expect(page.locator('[data-menu]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-menu]')).toBeHidden();
  await expect(page.locator('[data-menu-open]')).toBeFocused();
  await page.locator('[data-menu-open]').click();
  await page.locator('[data-menu] a[href="#ubicacion"]').click();
  await expect(page.locator('[data-menu]')).toBeHidden();
  await expect(page.locator('#ubicacion h2')).toBeInViewport();
});

test('barra móvil: aparece al bajar y abre la reserva', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('[data-dock]')).not.toHaveAttribute('data-on');
  await page.locator('#servicios').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-dock]')).toHaveAttribute('data-on', '');
  await page.locator('[data-dock] [data-book]').click();
  await expect(page.locator('.bk')).toBeVisible();
});

test('servicios: filtra, suma extras y lleva la selección a la reserva', async ({ page }) => {
  await page.goto('/');
  const rows = page.locator('[data-services]>li');
  const all = await rows.count();
  await page.locator('[data-cat="barba"]').click();
  await expect(rows.filter({ visible: true })).not.toHaveCount(all);
  await page.locator('[data-cat=""]').click();
  await expect(rows.filter({ visible: true })).toHaveCount(all);
  const row = page.locator('[data-services]>li:has([data-add])').first();
  const before = await row.locator('[data-total]').textContent();
  await row.locator('[data-add]').first().click();
  await expect(row.locator('[data-total]')).not.toHaveText(before!);
  const total = await row.locator('[data-total]').textContent();
  await row.locator('[data-book]').click();
  await expect(page.locator('.bk-opt[aria-checked=true]')).toHaveCount(2);
  await expect(page.locator('.bk-go .sr')).toHaveText(total!);
});

test('galería: filtros, flechas, deslizar, Escape y "Quiero este corte"', async ({ page }) => {
  await page.goto('/');
  const items = page.locator('[data-gallery]>li');
  const all = await items.count();
  await page.locator('[data-style-filter="barbas"]').click();
  await expect.poll(() => items.filter({ visible: true }).count()).toBeLessThan(all);
  await page.locator('[data-style-filter=""]').click();
  await expect(items.filter({ visible: true })).toHaveCount(all);

  await items.first().locator('[data-open]').click();
  const title = page.locator('[data-box-title]');
  const first = await title.textContent();
  await page.keyboard.press('ArrowRight');
  await expect(title).not.toHaveText(first!);
  await page.keyboard.press('ArrowLeft');
  await expect(title).toHaveText(first!);
  const s = (await page.locator('[data-stage]').boundingBox())!;
  await page.mouse.move(s.x + s.width * 0.6, s.y + s.height / 2);
  await page.mouse.down();
  await page.mouse.move(s.x + s.width * 0.3, s.y + s.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(title).not.toHaveText(first!);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-lightbox]')).toBeHidden();

  await items.first().locator('[data-open]').click();
  await page.locator('[data-box-book]').click();
  await expect(page.locator('.bk-ref b')).toHaveText(first!);
  await expect(page.locator('.bk-opt[aria-checked=true]')).toHaveCount(1);
});

test('preguntas, copiar dirección y mapa bajo petición', async ({ page, context, outside }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const q = page.locator('#preguntas details');
  await q.nth(0).locator('summary').click();
  await expect(q.nth(0).locator('.a')).toBeVisible();
  await q.nth(1).locator('summary').click();
  await expect(q.nth(0)).not.toHaveAttribute('open');
  await page.locator('[data-copy]').click();
  await expect(page.locator('[data-copy]')).toHaveText(/copiada/);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Cabrera');
  expect(outside.filter((u) => u.includes('google')), 'el mapa de Google no carga solo').toEqual([]);
  await page.locator('[data-map-load]').click();
  await expect(page.locator('[data-map] iframe')).toHaveAttribute('src', /google\.com\/maps/);
});

test('sin terceros ni cookies mientras nadie los pida', async ({ page, context, outside }) => {
  await page.goto('/');
  await walk(page);
  expect(outside).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test('accesibilidad (WCAG 2.2 AA) en escritorio y móvil', async ({ browser }) => {
  for (const width of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const url of ['/', '/privacidad/', '/404.html']) {
      await page.goto(`http://localhost:4951${url}`);
      await walk(page);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3)}`), `${width}px`).toEqual([]);
    }
    await ctx.close();
  }
});

test('con movimiento reducido todo el contenido es visible', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4951/');
  await walk(page);
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && Number(a.effect?.getTiming().duration) > 50).length);
  expect(running).toBe(0);
  await ctx.close();
});

test('sin JavaScript se puede leer todo y contactar', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4951/');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('[data-services]>li').first()).toBeVisible();
  expect(await page.locator('#inicio [data-book]').first().getAttribute('href')).toContain('wa.me/18293555784');
  await ctx.close();
});

test('SEO: título, descripción, canónica, datos estructurados y robots', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveCount(1);
  expect((await page.title()).length).toBeLessThan(70);
  expect(await page.locator('meta[name=description]').getAttribute('content')).toBeTruthy();
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join();
  expect(ld).toContain('Pupilo');
  expect(ld).not.toContain('aggregateRating');
  expect((await request.get('/robots.txt')).ok()).toBe(true);
  // La demostración no debe aparecer en buscadores.
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});
