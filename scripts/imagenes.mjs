// Prepara los masters que usa la web a partir de assets/originales.
//   node scripts/imagenes.mjs
// - Fotos del local: color contenido, luces LED blancas intactas.
// - Fotos de stock:  blanco y negro cálido, para que se distingan de las reales.
// - Logo: se recorta de la publicación de horario y se le quita el fondo.
// Astro genera después las versiones AVIF/WebP en cada tamaño.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'assets/originales';
const OUT = 'src/assets/fotos';
await mkdir(OUT, { recursive: true });
await mkdir('src/assets/marca', { recursive: true });
await mkdir('public/marca', { recursive: true });

const local = (n, out, crop, width = 2000) => {
  let img = sharp(`${SRC}/local/local-${n}.jpg`).rotate();
  if (crop) img = img.extract(crop);
  return img
    .resize({ width, withoutEnlargement: true })
    .modulate({ saturation: 0.62 })
    .linear(1.24, -44)
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(`${OUT}/${out}.jpg`);
};
const c = (left, top, width, height) => ({ left, top, width, height });

const stock = (n, out, crop, opts = {}) => {
  let img = sharp(`${SRC}/stock/${n}.jpg`).rotate();
  if (crop) img = img.extract(crop);
  return img
    .resize({ width: 1400, withoutEnlargement: true })
    .greyscale()
    .linear(opts.gain ?? 1.12, opts.lift ?? -16)
    .tint({ r: 255, g: 247, b: 236 })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(`${OUT}/${out}.jpg`);
};

await Promise.all([
  local('05', 'hero-vertical', null, 1600),
  local('05', 'hero-horizontal', c(0, 0, 3024, 1890), 2560),
  local('01', 'local-techo', c(0, 180, 3024, 2500), 2200),
  local('04', 'local-estaciones', null, 1800),
  local('08', 'local-sillon', c(300, 1700, 2500, 2300), 1800),
  local('10', 'local-aro', null, 1800),
  local('09', 'local-noche', c(0, 0, 3024, 2300), 2200),
  local('02', 'local-sala', null, 1800),
  local('03', 'local-silla', null, 1600),
  local('06', 'local-balon', null, 1600),

  stock('linea-maquina', 'ref-linea-maquina'),
  stock('high-fade', 'ref-high-fade'),
  stock('skin-fade', 'ref-skin-fade'),
  stock('navaja', 'ref-navaja'),
  stock('rizos', 'ref-rizos'),
  stock('barba-tijera', 'ref-barba-tijera'),
  stock('diseno', 'ref-diseno'),
  stock('maquina', 'ref-maquina', null, { gain: 1.2, lift: -8 }),
  stock('perfilado', 'ref-perfilado'),
  stock('taper-rizado', 'ref-taper-rizado'),
  stock('ondas', 'ref-ondas'),
  stock('barba-llena', 'ref-barba-llena'),
  stock('clasico', 'ref-clasico'),
  stock('taper-maquina', 'ref-taper-maquina'),
  stock('herramientas', 'ref-herramientas'),
]);

// ── Logo ────────────────────────────────────────────────────────────────
// El fondo de la publicación es gris neutro y el logo es dorado: la diferencia
// entre el canal rojo y el azul separa uno del otro sin tocar el dibujo.
const box = c(326, 46, 584, 666);
const { data, info } = await sharp(`${SRC}/marca/publicacion-horario.jpg`)
  .extract(box).resize({ width: box.width * 2, kernel: 'lanczos3' })
  .removeAlpha().raw().toBuffer({ resolveWithObject: true });
const px = Buffer.alloc(info.width * info.height * 4);
for (let i = 0, o = 0; i < data.length; i += 3, o += 4) {
  const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  const croma = r - b;
  let a = (croma - 16) / 46;
  a = Math.max(0, Math.min(1, a));
  a = a * a * (3 - 2 * a);
  px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = Math.round(a * 255);
}
const logo = await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } })
  .png().toBuffer();
const limpio = await sharp(logo).trim({ threshold: 1 }).png().toBuffer();
await sharp(limpio).toFile('src/assets/marca/logo.png');
await sharp(limpio).resize({ width: 400, height: 453, fit: 'fill' }).webp({ quality: 58, alphaQuality: 70, effort: 6 }).toFile('public/marca/logo.webp');
await sharp(limpio).resize({ height: 198 }).webp({ quality: 62, alphaQuality: 75, effort: 6 }).toFile('public/marca/logo-mini.webp');

const icono = async (size, pad, file) => {
  const inner = Math.round(size * (1 - pad * 2));
  const l = await sharp(limpio).resize({ width: inner, height: inner, fit: 'contain', background: '#0000' }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: '#090909' } })
    .composite([{ input: l, gravity: 'center' }]).png().toFile(`public/marca/${file}`);
};
await icono(180, 0.07, 'apple-touch-icon.png');
await icono(192, 0.07, 'icon-192.png');
await icono(512, 0.07, 'icon-512.png');
// A 32 px el logo completo no se lee: se usa solo su poste de barbería, sin redibujarlo.
const m = await sharp(limpio).metadata();
const poste = await sharp(limpio)
  .extract({ left: Math.round(m.width * 0.335), top: 0, width: Math.round(m.width * 0.41), height: Math.round(m.height * 0.335) })
  .resize({ width: 58, height: 58, fit: 'inside' }).toBuffer();
await sharp({ create: { width: 64, height: 64, channels: 4, background: '#090909' } })
  .composite([{ input: poste, gravity: 'center' }]).png().toFile('public/marca/favicon.png');


// Vista previa al compartir (1200×630): el local encendido con el logo encima.
const fondo = await sharp(`${OUT}/hero-horizontal.jpg`).resize(1200, 630, { position: 'top' }).toBuffer();
const velo = Buffer.from('<svg width="1200" height="630"><defs><linearGradient id="g"><stop offset="0" stop-color="#090909" stop-opacity=".94"/><stop offset=".5" stop-color="#090909" stop-opacity=".62"/><stop offset="1" stop-color="#090909" stop-opacity=".12"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/></svg>');
await sharp(fondo)
  .composite([{ input: velo }, { input: await sharp(limpio).resize({ height: 500 }).toBuffer(), left: 80, top: 65 }])
  .jpeg({ quality: 84, mozjpeg: true }).toFile('public/marca/compartir.jpg');

console.log('Imágenes listas.');
