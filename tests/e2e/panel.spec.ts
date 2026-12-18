import AxeBuilder from '@axe-core/playwright';
import { AGENDA, expect, overflow, test, WIDTHS } from './comun';

const views = ['resumen', 'agenda', 'clientes', 'servicios', 'equipo', 'contenido'];
const toast = (page: import('@playwright/test').Page) => page.locator('.ad-toast');

for (const width of WIDTHS) {
  test(`panel sin desbordes a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto('/admin/');
    for (const v of views) {
      await page.evaluate((h) => { location.hash = h; }, v);
      await expect(page.locator('main h1')).toBeVisible();
      await page.waitForTimeout(80);
      expect(await overflow(page), v).toBeLessThanOrEqual(0);
    }
  });
}

test('se identifica como demostración y no se indexa', async ({ page }) => {
  await page.goto('/admin/');
  await expect(page.locator('.ad-demo')).toContainText('Demostración');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});

test('crear, confirmar, cobrar: el ingreso sube solo con el pago', async ({ page }) => {
  await page.goto('/admin/');
  const income = async () => Number((await page.locator('.ad-hero strong').textContent())!.replace(/\D/g, ''));
  const before = await income();
  await page.goto('/admin/#agenda');
  await page.getByRole('button', { name: 'Nueva cita' }).click();
  await page.getByLabel('Nombre').fill('Cliente de prueba');
  await page.getByLabel('Teléfono').fill('8095550999');
  await page.locator('.ad-chips button', { hasText: 'Cejas' }).click();
  await page.getByLabel('Hora', { exact: true }).fill('06:00');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(toast(page)).toHaveText('Cita creada.');
  await page.evaluate(() => { location.hash = 'resumen'; });
  expect(await income()).toBe(before);

  await page.evaluate(() => { location.hash = 'agenda'; });
  await page.locator('.ad-ev', { hasText: 'Cliente de prueba' }).click();
  await page.getByRole('button', { name: 'Completar y cobrar' }).click();
  await page.getByLabel('Cobrado').fill('175');
  await page.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(toast(page)).toHaveText('Cita completada.');
  await page.evaluate(() => { location.hash = 'resumen'; });
  await expect.poll(income).toBe(before + 175);
});

test('no deja dos citas a la misma hora con el mismo barbero', async ({ page }) => {
  await page.goto('/admin/#agenda');
  for (const [i, name] of ['Primera', 'Segunda'].entries()) {
    await page.getByRole('button', { name: 'Nueva cita' }).click();
    await page.getByLabel('Nombre').fill(name);
    await page.getByLabel('Teléfono').fill(`809555088${i}`);
    await page.locator('.ad-chips button', { hasText: 'Corte clásico' }).click();
    await page.getByLabel('Hora', { exact: true }).fill(i ? '06:15' : '06:00');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(toast(page)).toHaveText(i ? /ocupad|choca|cita/i : 'Cita creada.');
  }
  await expect(page.locator('.ad-sheet')).toBeVisible();
  await expect(toast(page)).toHaveClass(/bad/);
});

test('reprogramar, no asistió, cancelar y reactivar', async ({ page }) => {
  await page.goto('/admin/#agenda');
  await page.getByRole('button', { name: 'Nueva cita' }).click();
  await page.getByLabel('Nombre').fill('Movible');
  await page.getByLabel('Teléfono').fill('8095550777');
  await page.locator('.ad-chips button', { hasText: 'Cejas' }).click();
  await page.getByLabel('Hora', { exact: true }).fill('06:00');
  await page.getByRole('button', { name: 'Guardar' }).click();
  const ev = page.locator('.ad-ev', { hasText: 'Movible' });
  await ev.click();
  await page.getByRole('button', { name: 'Reprogramar o editar' }).click();
  await page.getByLabel('Hora', { exact: true }).fill('06:40');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(ev).toHaveAttribute('aria-label', /6:40/);
  await ev.click();
  await page.getByRole('button', { name: 'Cancelar cita' }).click();
  await page.getByRole('button', { name: 'Sí, seguir' }).click();
  await expect(ev).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver canceladas' }).click();
  await ev.click();
  await page.getByRole('button', { name: 'Reactivar' }).click();
  await expect(ev).toHaveClass(/s-confirmed/);
  await ev.click();
  await page.getByRole('button', { name: 'No asistió' }).click();
  await expect(ev).toHaveClass(/s-no_show/);
});

test('bloqueos, vistas y hueco libre en la cuadrícula', async ({ page }) => {
  await page.goto('/admin/#agenda');
  await page.getByRole('button', { name: 'Bloquear horas' }).click();
  await page.getByLabel('Desde').fill('06:00');
  await page.getByLabel('Hasta').fill('07:00');
  await page.getByLabel('Motivo').fill('Reunión');
  await page.getByRole('button', { name: 'Bloquear', exact: true }).click();
  await expect(page.locator('.ad-block')).toContainText('Reunión');
  for (const v of ['Mes', 'Día', 'Semana']) {
    await page.locator('.ad-seg button', { hasText: v }).click();
    await expect(page.locator('.ad-seg [aria-pressed=true]')).toHaveText(v);
  }
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.locator('.ad-col').first().click({ position: { x: 20, y: 200 } });
  await expect(page.locator('.ad-sheet h2')).toHaveText('Nueva cita');
});

test('servicios, equipo, horario, promoción, foto y clientes', async ({ page }) => {
  await page.goto('/admin/#servicios');
  await page.getByRole('button', { name: 'Agregar' }).click();
  await page.getByLabel('Nombre').fill('Servicio de prueba');
  await page.getByLabel('Precio').fill('250');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.ad-row', { hasText: 'Servicio de prueba' })).toContainText('RD$250');

  await page.evaluate(() => { location.hash = 'equipo'; });
  await page.getByRole('button', { name: 'Agregar' }).click();
  await page.getByLabel('Nombre').fill('Barbero Prueba');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.ad-row', { hasText: 'Barbero Prueba' })).toBeVisible();

  await page.evaluate(() => { location.hash = 'contenido'; });
  await page.getByLabel('Lunes, cierra').fill('19:00');
  await page.getByRole('button', { name: 'Guardar horario' }).click();
  await expect(toast(page)).toHaveText('Horario guardado.');
  await page.reload();
  await expect(page.getByLabel('Lunes, cierra')).toHaveValue('19:00');

  await page.getByRole('button', { name: 'Agregar foto' }).click();
  await page.locator('.ad-sheet input[type=file]').setInputFiles('public/marca/logo-mini.webp');
  await page.getByLabel('Nombre del corte').fill('Foto de prueba');
  await page.getByText('Publicar en la página').click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.ad-err')).toContainText('con permiso');
  await page.getByText('Es un trabajo de la barbería').click();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.locator('.ad-pics li', { hasText: 'Foto de prueba' })).toContainText('Publicada');

  await page.evaluate(() => { location.hash = 'clientes'; });
  await page.getByRole('searchbox').fill('Cliente 001');
  await page.locator('.ad-list .ad-row').first().click();
  await page.getByLabel('Notas del personal').fill('Prefiere tijera');
  await page.getByRole('button', { name: 'Guardar nota' }).click();
  await expect(toast(page)).toHaveText('Nota guardada.');

  await page.getByRole('button', { name: 'Restablecer demo' }).click();
  await page.evaluate(() => { location.hash = 'servicios'; });
  await expect(page.locator('.ad-row', { hasText: 'Servicio de prueba' })).toHaveCount(0);
});

test('accesibilidad del panel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const v of views) {
      await page.goto(`/admin/#${v}`);
      await page.reload();
      await expect(page.locator('main h1')).toBeVisible();
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(r.violations.map((x) => `${width} ${v} ${x.id}: ${x.nodes.map((n) => n.target).slice(0, 3)}`)).toEqual([]);
    }
  }
});

test('con base de datos exige iniciar sesión y no muestra datos', async ({ page }) => {
  await page.goto(`${AGENDA}admin/`);
  await expect(page.getByLabel('Contraseña')).toBeVisible();
  await expect(page.locator('.ad-shell')).toHaveCount(0);
  await expect(page.locator('.ad-demo')).toHaveCount(0);
});
