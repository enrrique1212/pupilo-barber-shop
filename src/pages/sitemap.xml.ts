import type { APIRoute } from 'astro';
import { path } from '../lib/url';
export const GET: APIRoute = ({ site }) => {
  const urls = site ? ['', 'privacidad/'].map((p) => `<url><loc>${new URL(path(p), site)}</loc></url>`).join('') : '';
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
