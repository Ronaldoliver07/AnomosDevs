import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./dist/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json' };
const port = Number(process.env.PORT || 4173);
http.createServer((req, res) => {
  let page;
  try { page = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); }
  catch { res.writeHead(400).end(); return; }
  if (page !== resolve(root) && !page.startsWith(resolve(root) + sep)) { res.writeHead(403).end(); return; }
  if (existsSync(page) && statSync(page).isDirectory()) page = resolve(page, 'index.html');
  if (!existsSync(page) || !statSync(page).isFile()) { res.writeHead(404).end('Page not found'); return; }
  res.writeHead(200, { 'Content-Type': types[extname(page)] || 'application/octet-stream' });
  if (req.method === 'HEAD') res.end();
  else createReadStream(page).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
