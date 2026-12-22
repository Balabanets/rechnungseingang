import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { compile, levels, schemas } from './rules/compile.ts';
import { buildEngine } from './rules/engine.mjs';
import { samples } from './samples.ts';
import { HOST, pages, render, sitemap } from './site/pages.ts';
import { home, write } from './site/tools.ts';

buildEngine();
fs.rmSync('dist', { recursive: true, force: true });
fs.cpSync('public', 'dist', { recursive: true });
await build({ entryPoints: { app: 'src/app.ts', worker: 'src/worker.ts', write: 'src/write.ts', paper: 'src/print.ts', find: 'src/find.ts', duty: 'src/duty.ts' }, outdir: 'dist', bundle: true, format: 'esm', minify: true, target: 'es2023', charset: 'utf8', legalComments: 'linked', external: ['module', 'node:*', 'fs', 'path', 'url'] });
const pdfjs = 'node_modules/pdfjs-dist';
fs.copyFileSync(`${pdfjs}/build/pdf.worker.min.mjs`, 'dist/pdf.worker.min.mjs');
for (const x of ['standard_fonts', 'wasm', 'iccs', 'cmaps']) fs.cpSync(`${pdfjs}/${x}`, `dist/${x}`, { recursive: true });
fs.mkdirSync('dist/fonts');
for (const [name, file] of [['sans-400', 'sans/files/ibm-plex-sans-latin-400-normal'], ['sans-600', 'sans/files/ibm-plex-sans-latin-600-normal'], ['mono-400', 'mono/files/ibm-plex-mono-latin-400-normal'], ['mono-600', 'mono/files/ibm-plex-mono-latin-600-normal']])
  fs.copyFileSync(`node_modules/@fontsource/ibm-plex-${file}.woff2`, `dist/fonts/${name}.woff2`);
// PDF braucht die Schrift mit allen Zeichen und unverpackt
for (const [name, file] of [['sans-400', 'Regular'], ['sans-600', 'SemiBold']]) fs.writeFileSync(`dist/fonts/${name}.ttf`, unpack(fs.readFileSync(`node_modules/@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-${file}.woff`)));
fs.mkdirSync('dist/regeln');
const rules = Object.fromEntries(['en16931-cii', 'en16931-ubl', 'xrechnung-cii', 'xrechnung-ubl'].map((name) => [name, compile(`${name}.sch`)]));
for (const [name, content] of Object.entries({ ...rules, levels: levels(), 'schema-cii': schemas(['cii']), 'schema-ubl': schemas(['common', 'maindoc']) })) fs.writeFileSync(`dist/regeln/${name}.json`, JSON.stringify(content));
fs.mkdirSync('dist/beispiele');
for (const [name, content] of Object.entries(await samples())) fs.writeFileSync(`dist/beispiele/${name}`, content);
const licences = ['pdfjs-dist/LICENSE', 'fontoxpath/LICENSE.md', 'libxml2-wasm/LICENSE', 'libxml2-wasm/LICENSE.libxml2', '@xmldom/xmldom/LICENSE', 'pdf-lib/LICENSE.md', '@ibm/plex-sans/LICENSE.txt'].map((f) => `${'='.repeat(80)}\n${f}\n${'='.repeat(80)}\n${fs.readFileSync(`node_modules/${f}`, 'utf8')}`);
fs.writeFileSync('dist/lizenzen.txt', [...licences, `${'='.repeat(80)}\nRegeln der XRechnung (KoSIT)\n${'='.repeat(80)}\n${fs.readFileSync('rules/LICENSE-xrechnung-schematron.txt', 'utf8')}`].join('\n\n'));
const all = [home, write, ...pages(rules)];
for (const p of all) {
  const file = p.path === '404/' ? 'dist/404.html' : `dist/${p.path}index.html`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Die Fehlerseite wird unter jeder Adresse ausgeliefert, ihre Pfade müssen vom Stamm ausgehen
  fs.writeFileSync(file, p.path === '404/' ? render(p).replaceAll('"../', '"/') : render(p));
}
fs.writeFileSync('dist/sitemap.xml', sitemap(all));
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${HOST}/sitemap.xml\n`);
console.log(`dist fertig, ${all.length} Seiten`);

/** WOFF 1 ist TrueType mit einzeln gepackten Tabellen */
function unpack(woff) {
  const count = woff.readUInt16BE(12);
  const tables = Array.from({ length: count }, (_, i) => {
    const at = 44 + i * 20;
    const [offset, packed, length] = [4, 8, 12].map((n) => woff.readUInt32BE(at + n));
    const raw = woff.subarray(offset, offset + packed);
    return { head: woff.subarray(at, at + 4), sum: woff.readUInt32BE(at + 16), data: packed < length ? zlib.inflateSync(raw) : raw };
  });
  const power = 2 ** Math.floor(Math.log2(count));
  const top = Buffer.alloc(12 + count * 16);
  woff.copy(top, 0, 4, 8);
  [count, power * 16, Math.log2(power), (count - power) * 16].forEach((n, i) => top.writeUInt16BE(n, 4 + i * 2));
  let offset = top.length;
  const body = tables.map(({ head, sum, data }, i) => {
    head.copy(top, 12 + i * 16);
    [sum, offset, data.length].forEach((n, k) => top.writeUInt32BE(n, 16 + i * 16 + k * 4));
    const padded = Buffer.concat([data, Buffer.alloc(-data.length & 3)]);
    offset += padded.length;
    return padded;
  });
  return Buffer.concat([top, ...body]);
}
