// Lista los datos que faltan por confirmar antes de publicar: npm run revisar
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (p) => vite.ssrLoadModule(p);
const { business } = await load('/src/config/business.ts');
const { allServices } = await load('/src/data/services.ts');
const { weekHours } = await load('/src/data/hours.ts');
const { allGallery } = await load('/src/data/gallery.ts');
const { barbers } = await load('/src/data/barbers.ts');

const pending = [];
const walk = (o, path) => {
  if (!o || typeof o !== 'object') return;
  if ('confirmed' in o) {
    if (!o.confirmed) pending.push([path, typeof o.value === 'string' ? o.value : JSON.stringify(o.value), o.source]);
    return;
  }
  for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k);
};
walk(business, '');
if (!weekHours.confirmed) pending.push(['horario', 'L-S 8:30 a. m. a 8:30 p. m., D hasta 1:30 p. m.', weekHours.source]);
for (const s of allServices) if (!s.confirmed) pending.push([`servicio ${s.id}`, `RD$${s.price}, ${s.minutes} min`, 'Ejemplo']);
const stock = allGallery.filter((g) => g.source !== 'propia').length;
if (stock) pending.push(['galería', `${stock} fotos de referencia`, 'No se publican: hacen falta trabajos propios']);
if (!barbers.length) pending.push(['equipo', 'sin barberos', 'La sección queda oculta']);

if (pending.length) {
  console.log(`\nFaltan ${pending.length} datos por confirmar. En producción no aparecen en la página:\n`);
  for (const [a, b, c] of pending) console.log(`  - ${a}: ${b}\n      ${c ?? ''}`);
} else console.log('Todo está confirmado.');
await vite.close();
