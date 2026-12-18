import AxeBuilder from '@axe-core/playwright';
import { AGENDA, DATOS, expect, fill, pickTime, test } from './comun';

const start = async (page: import('@playwright/test').Page, url = '/') => {
  await page.goto(url);
  await page.locator('#inicio [data-book]').first().click();
  await expect(page.locator('.bk')).toBeVisible();
};

test('recorrido completo: el mensaje llega bien escrito y nunca dice confirmada', async ({ page, outside }) => {
  await start(page);
  await expect(page.locator('#bk-title')).toBeFocused();
  await page.locator('.bk-opt', { hasText: 'Corte y barba' }).click();
  await page.locator('[data-next]').click();
  await pickTime(page);
  await fill(page, 'José Ñáñez & Co.', '829-555-0147', 'Línea 1 #2 + 50%? ¿Sí?');
  const send = page.locator('[data-send]');
  const url = new URL((await send.getAttribute('href'))!);
  expect(url.origin + url.pathname).toBe('https://wa.me/18293555784');
  const text = url.searchParams.get('text')!;
  for (const part of ['José Ñáñez & Co.', '829-555-0147', 'Corte y barba', 'RD$800', 'Línea 1 #2 + 50%? ¿Sí?']) expect(text).toContain(part);
  const [popup] = await Promise.all([page.waitForEvent('popup'), send.click()]);
  await popup.close();
  await expect(page.locator('#bk-title')).toHaveText('Falta un paso');
  await expect(page.locator('.bk')).not.toContainText(/cita confirmada|quedó confirmada/i);
  await expect(page.locator('#bk-msg')).toHaveValue(text);
  expect(outside.every((u) => u.startsWith('https://wa.me/'))).toBe(true);
});

test('avisa con claridad cuando falta algo', async ({ page }) => {
  await start(page);
  await page.locator('[data-next]').click();
  await expect(page.locator('.bk-msg')).toHaveText(/al menos un servicio/);
  await page.locator('.bk-opt').first().click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await expect(page.locator('.bk-msg')).toHaveText(/Elige una hora/);
  await pickTime(page);
  await page.locator('[data-next]').click();
  await expect(page.locator('#e-name')).toBeVisible();
  await expect(page.locator('#bk-name')).toBeFocused();
  await fill(page, 'Ana', '123');
  await expect(page.locator('#e-phone')).toBeVisible();
  await expect(page.locator('#bk-phone')).toBeFocused();
});

test('evita duplicar servicios que se cruzan', async ({ page }) => {
  await start(page);
  await page.locator('.bk-opt', { hasText: 'Corte degradado' }).click();
  await page.locator('.bk-opt', { hasText: 'Corte y barba' }).click();
  await expect(page.locator('.bk-opt[aria-checked=true]')).toHaveCount(1);
  await expect(page.locator('.bk-msg')).toContainText('reemplaza');
});

test('modificar desde el resumen y conservar los datos al cerrar', async ({ page }) => {
  await start(page);
  await page.locator('.bk-opt').first().click();
  await page.locator('[data-next]').click();
  await pickTime(page);
  await fill(page, 'Ana Prueba');
  await page.getByRole('button', { name: 'Modificar datos' }).click();
  await expect(page.locator('#bk-name')).toHaveValue('Ana Prueba');
  await page.keyboard.press('Escape');
  await expect(page.locator('.bk')).toBeHidden();
  await page.locator('#inicio [data-book]').first().click();
  await page.locator('[data-next]').click();
  await pickTime(page);
  await expect(page.locator('#bk-name')).toHaveValue('Ana Prueba');
});

test('se puede reservar solo con el teclado', async ({ page }) => {
  await page.goto('/');
  await page.locator('#inicio [data-book]').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.bk')).toBeVisible();
  await page.locator('.bk-opt').first().focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.bk-opt').first()).toHaveAttribute('aria-checked', 'true');
  // El foco no se escapa de la ventana abierta.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement!.closest('.bk'))).toBe(true);
  }
});

test('accesibilidad de cada paso', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  const check = async (step: string) => {
    const r = await new AxeBuilder({ page }).include('.bk').analyze();
    expect(r.violations.map((v) => `${step} ${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3)}`)).toEqual([]);
  };
  await page.locator('.bk-opt').first().click();
  await check('servicios');
  await page.locator('[data-next]').click();
  await check('fecha');
  await pickTime(page);
  await check('datos');
  await fill(page);
  await check('resumen');
});

test('con equipo: se elige barbero y sale en el mensaje', async ({ page }) => {
  await start(page, DATOS);
  await page.locator('.bk-opt').first().click();
  await page.locator('[data-next]').click();
  await expect(page.locator('#bk-title')).toHaveText('¿Con quién?');
  const b = page.locator('.bk-opt').nth(1);
  const name = (await b.locator('b').textContent())!;
  await b.click();
  await page.locator('[data-next]').click();
  await pickTime(page);
  await fill(page);
  const text = new URL((await page.locator('[data-send]').getAttribute('href'))!).searchParams.get('text');
  expect(text).toContain(name);
});

test.describe('agenda con base de datos (respuestas simuladas)', () => {
  const open = async (page: import('@playwright/test').Page, reply: (n: number) => { status: number; json: unknown }) => {
    const sent: Record<string, unknown>[] = [];
    await page.route('**/rpc/get_available_slots', (r) => r.fulfill({ json: ['10:00:00', '10:30:00'] }));
    await page.route('**/rpc/request_booking', (r) => { sent.push(r.request().postDataJSON()); return r.fulfill(reply(sent.length)); });
    await start(page, AGENDA);
    await page.locator('.bk-opt').first().click();
    await page.locator('[data-next]').click();
    await page.locator('[data-next]').click();
    await expect(page.locator('.bk [data-time]')).toHaveCount(2);
    await pickTime(page);
    await fill(page);
    await page.locator('[data-send]').click();
    return sent;
  };
  test('registra la solicitud y muestra el código', async ({ page }) => {
    const sent = await open(page, () => ({ status: 200, json: { code: 'P-ABC234' } }));
    await expect(page.locator('#bk-title')).toHaveText('Solicitud registrada');
    await expect(page.locator('.bk')).toContainText('P-ABC234');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ p_time: '10:00', p_website: '' });
  });
  test('si otro tomó la hora, vuelve a elegirla', async ({ page, problems }) => {
    await open(page, () => ({ status: 400, json: { message: 'hora_no_disponible' } }));
    await expect(page.locator('.bk-msg')).toContainText('se acaba de ocupar');
    await expect(page.locator('#bk-title')).toHaveText('¿Cuándo te queda bien?');
    problems.length = 0; // el 400 simulado aparece en la consola
  });
});
