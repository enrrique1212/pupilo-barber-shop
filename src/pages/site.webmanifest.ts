import type { APIRoute } from 'astro';
import { business } from '../config/business';
import { theme } from '../config/theme';
import { path } from '../lib/url';
export const GET: APIRoute = () => new Response(JSON.stringify({
  name: business.name, short_name: business.shortName, lang: 'es-DO', start_url: path(), display: 'browser',
  background_color: theme.colors.obsidian, theme_color: theme.colors.obsidian,
  icons: [192, 512].map((s) => ({ src: path(`marca/icon-${s}.png`), sizes: `${s}x${s}`, type: 'image/png' })),
}), { headers: { 'Content-Type': 'application/manifest+json' } });
