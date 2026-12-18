import { defineConfig } from '@playwright/test';

const serve = (dir: string, port: number, base = '') => ({ command: `node scripts/servir.mjs ${dir} ${port} ${base}`, url: `http://localhost:${port}${base}/`, reuseExistingServer: true });

// Compila antes con: npm run compilar:pruebas
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 5,
  timeout: 45000,
  reporter: [['list'], ['json', { outputFile: 'test-results/resumen.json' }]],
  use: { baseURL: 'http://localhost:4951', locale: 'es-DO', timezoneId: 'America/Santo_Domingo', screenshot: 'only-on-failure', actionTimeout: 8000 },
  webServer: [serve('dist', 4951), serve('dist-datos', 4952, '/pupilo-barber-shop'), serve('dist-produccion', 4953), serve('dist-agenda', 4954)],
});
