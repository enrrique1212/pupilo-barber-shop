// Compila las cuatro variantes que usan las pruebas de navegador.
import { spawnSync } from 'node:child_process';

const run = (OUT_DIR, env) => {
  const r = spawnSync('npx astro build', { shell: true, encoding: 'utf8', env: { ...process.env, OUT_DIR, ...env } });
  if (r.status) { console.error(r.stdout + r.stderr); process.exit(1); }
  console.log('Compilado', OUT_DIR);
};
run('./dist', {});
run('./dist-datos', { PUBLIC_FIXTURES: '1', PUBLIC_GA4_ID: 'G-PRUEBA0000', BASE_PATH: '/pupilo-barber-shop', SITE_URL: 'https://ejemplo.github.io' });
run('./dist-produccion', { PUBLIC_DEMO_MODE: 'false', SITE_URL: 'https://ejemplo.com' });
run('./dist-agenda', { PUBLIC_FIXTURES: '1', PUBLIC_SUPABASE_URL: 'http://localhost:4399', PUBLIC_SUPABASE_ANON_KEY: 'clave-publica-de-prueba', PUBLIC_BACKEND_BOOKING: 'true' });
