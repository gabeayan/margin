// Minimal static server for ./dist that mimics GitHub Pages under MARGIN_BASE (default '/').
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', 'dist');
const base = (process.env.MARGIN_BASE ?? '/').replace(/\/?$/, '/');
const port = Number(process.env.PORT ?? 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.ico': 'image/x-icon',
};

createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (!url.startsWith(base)) {
    res.writeHead(302, { location: base }).end();
    return;
  }
  let p = normalize(join(root, url.slice(base.length)));
  if (!p.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(p) && statSync(p).isDirectory()) {
    if (!url.endsWith('/')) {
      res.writeHead(301, { location: `${url}/` }).end();
      return;
    }
    p = join(p, 'index.html');
  }
  if (!existsSync(p)) {
    const nf = join(root, '404.html');
    res
      .writeHead(404, { 'content-type': types['.html'] })
      .end(existsSync(nf) ? readFileSync(nf) : 'Not found');
    return;
  }
  res
    .writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' })
    .end(readFileSync(p));
}).listen(port, '127.0.0.1', () =>
  console.log(`Serving ${root} at http://localhost:${port}${base}`),
);
