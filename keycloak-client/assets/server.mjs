import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/vendor/keycloak.js', ['node_modules/keycloak-js/lib/keycloak.js', 'text/javascript; charset=utf-8']]
]);

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  // The learner supplies a dynamic HTTPS IdP; allow adapter fetches/frames over HTTPS.
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' https:; frame-src https:; img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https:");
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, {Allow: 'GET, HEAD'}); return res.end(); }
  let path;
  try { path = new URL(req.url, 'http://localhost').pathname; }
  catch { res.writeHead(400); return res.end('Invalid request'); }
  if (path === '/health') { res.writeHead(200, {'Content-Type':'text/plain'}); return res.end(req.method === 'HEAD' ? undefined : 'ok'); }
  const asset = assets.get(path);
  if (!asset) { res.writeHead(404); return res.end('Not found'); }
  try {
    const bytes = await readFile(fileURLToPath(new URL(asset[0], import.meta.url)));
    res.writeHead(200, {'Content-Type': asset[1], 'Content-Length': bytes.length});
    return res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch {
    res.writeHead(503); return res.end('Asset unavailable. Complete npm install and retry.');
  }
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Client website is listening.'));
