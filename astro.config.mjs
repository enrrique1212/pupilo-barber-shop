import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { loadEnv } from 'vite';

// SITE_URL  dominio final, p. ej. https://pupilobarbershop.com
// BASE_PATH subdirectorio en GitHub Pages, p. ej. /pupilo-barber-shop
// Se leen del entorno o del archivo .env.
const env = { ...loadEnv('production', process.cwd(), ''), ...process.env };

export default defineConfig({
  site: env.SITE_URL || undefined,
  base: env.BASE_PATH || '/',
  outDir: env.OUT_DIR || './dist',
  trailingSlash: 'ignore',
  integrations: [react()],
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  vite: { build: { chunkSizeWarningLimit: 600 } },
});
