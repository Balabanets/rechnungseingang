// Gemeinsam für die Prüfungen im Browser: liefert dist/ aus, öffnet Seiten, merkt sich Auffälliges
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { chromium } from 'playwright-core';

const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', wasm: 'application/wasm' };
/** Aufrufe fremder Adressen. Muss leer bleiben. */
export const outside = [];
export const problems = [];
/** Was an die Zählung ging */
export const counted = [];
const server = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url === '/z') { let s = ''; q.on('data', (d) => (s += d)).on('end', () => { counted.push(JSON.parse(s)); r.writeHead(204).end(); }); return; }
  const f = path.join('dist', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.existsSync(f) ? r.writeHead(200, { 'content-type': TYPES[f.split('.').at(-1)] ?? 'application/octet-stream' }).end(fs.readFileSync(f)) : r.writeHead(404).end();
}).listen(0);
export const base = `http://localhost:${server.address().port}/`;
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
fs.mkdirSync('shots', { recursive: true });
export const browser = await chromium.launch({ channel: 'chrome' });
export async function visit(width, height, o = {}, at = '') {
  const c = await browser.newContext({ viewport: { width, height }, bypassCSP: o.csp !== false, permissions: ['clipboard-read', 'clipboard-write'], reducedMotion: 'reduce', ...o });
  const p = await c.newPage();
  p.on('pageerror', (e) => problems.push(`JS: ${e.message}`));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`Konsole: ${m.text()}`));
  p.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
  await p.goto(base + at);
  return p;
}
/** Bild der ganzen Seite, dazu Breite und Barrierefreiheit */
export async function look(p, name) {
  await p.screenshot({ path: `shots/${name}.png`, fullPage: true });
  if (await p.evaluate(() => document.documentElement.scrollWidth) > p.viewportSize().width) problems.push(`${name}: breiter als der Bildschirm`);
  await p.evaluate(axe);
  problems.push(...(await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3)}`)))).map((x) => `${name}: ${x}`));
}
export async function close() {
  await browser.close();
  server.close();
}
