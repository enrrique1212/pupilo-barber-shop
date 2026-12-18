import { expect, test as base, type Page } from '@playwright/test';

export const DATOS = 'http://localhost:4952/pupilo-barber-shop/';
export const PRODUCCION = 'http://localhost:4953/';
export const AGENDA = 'http://localhost:4954/';
export const WIDTHS = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920];

/** Ninguna prueba sale a internet: WhatsApp, Google y cualquier otro dominio quedan cortados. */
export const test = base.extend<{ outside: string[]; problems: string[] }>({
  outside: [async ({ context }, use) => {
    const urls: string[] = [];
    await context.route((u) => u.hostname !== 'localhost', (r) => { urls.push(r.request().url()); return r.abort(); });
    await use(urls);
  }, { auto: true }],
  problems: [async ({ page }, use) => {
    const list: string[] = [];
    page.on('pageerror', (e) => list.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) list.push(m.text()); });
    await use(list);
    expect(list, 'errores en la consola').toEqual([]);
  }, { auto: true }],
});
export { expect };

export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Recorre la página para que aparezca todo lo que se revela al bajar. */
export async function walk(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.6) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 70));
    }
  });
}

/** Elige el segundo día con horas y su primera hora. */
export async function pickTime(page: Page) {
  await page.locator('.bk-days button:not([disabled])').nth(1).click();
  const slot = page.locator('.bk [data-time]').first();
  const value = (await slot.getAttribute('data-time'))!;
  await slot.click();
  await page.locator('[data-next]').click();
  return value;
}
export async function fill(page: Page, name = 'Prueba Uno', phone = '809 555 0123', comments = '') {
  await page.locator('#bk-name').fill(name);
  await page.locator('#bk-phone').fill(phone);
  if (comments) await page.locator('#bk-comments').fill(comments);
  await page.locator('[data-next]').click();
}
