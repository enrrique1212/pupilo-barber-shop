import type { APIRoute } from 'astro';
import { path } from '../lib/url';
// En demostración la página lleva noindex; no se bloquea aquí porque los buscadores
// necesitan leerla para ver esa etiqueta, y WhatsApp para mostrar la vista previa.
export const GET: APIRoute = ({ site }) =>
  new Response(['User-agent: *', `Disallow: ${path('admin')}`, site ? `Sitemap: ${new URL(path('sitemap.xml'), site)}` : ''].filter(Boolean).join('\n') + '\n');
