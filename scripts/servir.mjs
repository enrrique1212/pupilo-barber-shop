// Servidor local de la versión compilada: node scripts/servir.mjs <carpeta> <puerto> [base]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const [dir = 'dist', port = '4330', base = ''] = process.argv.slice(2);
const root = resolve(dir);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (base && !p.startsWith(base)) { res.writeHead(404).end('Fuera de la base'); return; }
  let file = resolve(root, `.${p.slice(base.length) || '/'}`);
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html');
  const found = existsSync(file);
  if (!found) file = resolve(root, '404.html');
  const ext = extname(file);
  const head = { 'Content-Type': types[ext] ?? 'application/octet-stream', 'Cache-Control': p.includes('/_astro/') ? 'public, max-age=31536000, immutable' : 'no-cache' };
  if (/html|js|css|svg|json|xml|txt/.test(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
    res.writeHead(found ? 200 : 404, { ...head, 'Content-Encoding': 'gzip' }).end(gzipSync(readFileSync(file)));
  } else {
    res.writeHead(found ? 200 : 404, head);
    createReadStream(file).pipe(res);
  }
}).listen(Number(port), () => console.log(`http://localhost:${port}${base}/`));
