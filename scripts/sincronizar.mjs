// Trae lo publicado en el panel (Supabase) y lo guarda para la próxima compilación.
//   npm run sincronizar && npm run build
// Solo lee con la clave pública: servicios activos, equipo, horario, días especiales, promociones y galería.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

for (const line of existsSync('.env') ? readFileSync('.env', 'utf8').split(/\r?\n/) : []) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}
const url = process.env.PUBLIC_SUPABASE_URL;
const key = process.env.PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Faltan PUBLIC_SUPABASE_URL y PUBLIC_SUPABASE_ANON_KEY en .env. No se cambió nada.');
  process.exit(1);
}
const get = async (q) => {
  const r = await fetch(`${url}/rest/v1/${q}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`${q}: ${r.status} ${await r.text()}`);
  return r.json();
};
const [services, barbers, hours, special, promotions, gallery] = await Promise.all([
  get('services?select=*&order=sort'), get('barbers?select=*&order=sort'), get('business_hours?select=*'),
  get('special_days?select=*&order=day'), get('promotions?select=*&order=starts_on'), get('gallery_items?select=*&order=sort'),
]);

const dir = 'src/assets/fotos';
mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) if (f.startsWith('pub-')) rmSync(`${dir}/${f}`);
async function download(from, name) {
  const r = await fetch(from);
  if (!r.ok) throw new Error(`No se pudo descargar ${from}`);
  await sharp(Buffer.from(await r.arrayBuffer())).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 88 }).toFile(`${dir}/${name}.jpg`);
  return name;
}
const h = (r) => (r?.opens && r.closes ? { open: r.opens.slice(0, 5), close: r.closes.slice(0, 5) } : null);

const out = {
  services: services.map(({ active: _, sort: __, ...s }) => ({ ...s, confirmed: true })),
  // Sin foto no se publica la ficha de un barbero.
  barbers: await Promise.all(barbers.filter((b) => b.photo_url).map(async (b) => ({
    id: b.id, name: b.name, specialty: b.specialty, instagram: b.instagram || undefined, photo: await download(b.photo_url, `pub-${b.id}`), confirmed: true,
  }))),
  hours: hours.length ? Array.from({ length: 7 }, (_, i) => h(hours.find((r) => r.weekday === i))) : null,
  specialDays: special.map((d) => ({ date: d.day, label: d.label, hours: h(d) })),
  promotions: promotions.map((p) => ({ title: p.title, detail: p.detail, from: p.starts_on ?? '2000-01-01', to: p.ends_on ?? '2999-12-31' })),
  gallery: await Promise.all(gallery.filter((g) => g.authentic).map(async (g, i) => ({
    id: g.id, title: g.title, styles: [g.category], image: await download(g.image_url, `pub-${g.id}`), alt: g.alt || g.title,
    serviceId: g.service_id ?? '', source: 'propia', size: i % 5 === 0 ? 'alta' : 'normal',
  }))),
};
writeFileSync('src/data/publicado.json', JSON.stringify(out, null, 2) + '\n');
console.log(`Listo: ${out.services.length} servicios, ${out.barbers.length} barberos, ${out.gallery.length} fotos, ${out.promotions.length} promociones.`);
