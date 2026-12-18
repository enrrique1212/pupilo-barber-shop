import { DATOS, expect, PRODUCCION, test, walk } from './comun';

test('producción: no se publica ningún dato sin confirmar', async ({ page, request }) => {
  const r = await page.goto(PRODUCCION);
  const html = await r!.text();
  for (const secret of ['809-993-5177', '8099935177', 'J3VV', '19.6431', 'TINTE', 'Corte degradado', 'RD$', 'unsplash.com', 'por confirmar', 'de ejemplo']) {
    expect(html, secret).not.toContain(secret);
  }
  await expect(page.locator('[data-demo]')).toHaveCount(0);
  await expect(page.locator('#servicios')).toHaveCount(0);
  await expect(page.locator('#equipo')).toHaveCount(0);
  // Sin horario confirmado no se ofrecen horas: los botones van directo a WhatsApp.
  const cta = page.locator('#inicio [data-book]').first();
  expect(await cta.getAttribute('href')).toContain('wa.me/18293555784');
  await walk(page);
  const bad = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter((a) => !document.getElementById(a.getAttribute('href')!.slice(1))).length);
  expect(bad).toBe(0);
  expect(await page.locator('meta[name=robots]').getAttribute('content').catch(() => '') ?? '').not.toContain('noindex');
  expect((await request.get(`${PRODUCCION}sitemap-index.xml`)).status() === 200 || (await request.get(`${PRODUCCION}sitemap.xml`)).status() === 200).toBe(true);
});

test('subcarpeta de GitHub Pages: todo carga dentro de la ruta', async ({ page }) => {
  const bad: string[] = [];
  page.on('response', (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await page.goto(DATOS);
  await walk(page);
  await page.locator('#inicio [data-book]').first().click({ force: true });
  await expect(page.locator('.bk')).toBeVisible();
  await page.goto(`${DATOS}privacidad/`);
  await page.goto(`${DATOS}admin/`);
  await expect(page.locator('main h1')).toBeVisible();
  expect(bad).toEqual([]);
});

test('secciones con material: equipo, antes y después, reseñas', async ({ page }) => {
  await page.goto(DATOS);
  await expect(page.locator('[data-barber-card]').first()).toBeAttached();
  await page.locator('[data-barber-card] [data-book]').first().click();
  await page.locator('.bk-opt').first().click();
  await page.locator('[data-next]').click();
  await expect(page.locator('.bk-opt[aria-checked=true]')).not.toContainText('Cualquier');
  await page.keyboard.press('Escape');
  const input = page.locator('[data-compare] input').first();
  await input.scrollIntoViewIfNeeded();
  await input.focus();
  const before = await input.inputValue();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  expect(await input.inputValue()).not.toBe(before);
});

test('analítica: solo tras aceptar y sin datos personales', async ({ page, outside }) => {
  await page.goto(DATOS);
  await walk(page);
  expect(outside.filter((u) => u.includes('google'))).toEqual([]);
  await page.getByRole('button', { name: 'Permitir' }).click();
  await expect.poll(() => outside.some((u) => u.includes('googletagmanager.com'))).toBe(true);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.locator('#inicio [data-book]').first().click();
  await page.locator('.bk-opt').first().click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await page.locator('.bk [data-time]').first().click();
  await page.locator('[data-next]').click();
  await page.locator('#bk-name').fill('Nombre Privado');
  await page.locator('#bk-phone').fill('8095550199');
  await page.locator('[data-next]').click();
  const layer = await page.evaluate(() => JSON.stringify((window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer.map((x) => Array.from(x))));
  expect(layer).toContain('formulario_completado');
  expect(layer).not.toMatch(/Nombre Privado|8095550199/);
});

test('analítica: rechazar no carga nada', async ({ page, outside }) => {
  await page.goto(DATOS);
  await page.getByRole('button', { name: 'No, gracias' }).click();
  await page.reload();
  await walk(page);
  expect(outside.filter((u) => u.includes('google'))).toEqual([]);
});
