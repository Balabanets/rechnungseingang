import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { compile, levels, schemas } from './rules/compile.ts';
import { buildEngine } from './rules/engine.mjs';
import { samples } from './samples.ts';
import crypto from 'node:crypto';
import { folder, HOST, LANGS, localise, render } from './site/frame.ts';
import { keys, siteKeys } from './site/keys.ts';
import { pages, sitemap, spoken } from './site/pages.ts';
import { home, write } from './site/tools.ts';
import { missing } from './site/translate.ts';

buildEngine();
fs.rmSync('dist', { recursive: true, force: true });
fs.cpSync('public', 'dist', { recursive: true });
// Was mehrere Seiten brauchen, landet in gemeinsamen Teilen. PDF-Erzeugung und Prüfbericht werden so erst bei Bedarf geladen.
const files = (d) => fs.readdirSync(d, { withFileTypes: true, recursive: true }).filter((e) => e.isFile() && !e.name.startsWith('.') && e.name !== 'fehlt.json').map((e) => path.join(e.parentPath, e.name)).sort();
const version = crypto.createHash('sha256').update(['src', 'site', 'public', 'texts', 'rules'].flatMap(files).concat('build.mjs', 'samples.ts', 'package-lock.json').map((f) => fs.readFileSync(f)).reduce((h, b) => h.update(b), crypto.createHash('sha256')).digest()).digest('hex').slice(0, 10);
await build({ entryPoints: Object.fromEntries(['app', 'worker', 'write', 'find', 'duty', 'route', 'embed', 'rahmen', 'besuch'].map((n) => [n, `src/${n}.ts`])), outdir: 'dist', bundle: true, splitting: true, chunkNames: 'teil-[hash]', format: 'esm', minify: true, define: { VERSION: JSON.stringify(version) }, target: 'es2023', charset: 'utf8', legalComments: 'linked', external: ['module', 'node:*', 'fs', 'path', 'url'] });
const pdfjs = 'node_modules/pdfjs-dist';
fs.copyFileSync(`${pdfjs}/build/pdf.worker.min.mjs`, 'dist/pdf.worker.min.mjs');
for (const x of ['standard_fonts', 'wasm', 'iccs', 'cmaps']) fs.cpSync(`${pdfjs}/${x}`, `dist/${x}`, { recursive: true });
fs.mkdirSync('dist/fonts');
for (const [name, file] of [['sans-400', 'sans/files/ibm-plex-sans-latin-400-normal'], ['sans-600', 'sans/files/ibm-plex-sans-latin-600-normal'], ['mono-400', 'mono/files/ibm-plex-mono-latin-400-normal'], ['mono-600', 'mono/files/ibm-plex-mono-latin-600-normal']])
  fs.copyFileSync(`node_modules/@fontsource/ibm-plex-${file}.woff2`, `dist/fonts/${name}.woff2`);
for (const kind of ['sans', 'mono']) for (const weight of [400, 600]) fs.copyFileSync(`node_modules/@fontsource/ibm-plex-${kind}/files/ibm-plex-${kind}-cyrillic-${weight}-normal.woff2`, `dist/fonts/${kind}-${weight}-cyrillic.woff2`);
// PDF braucht die Schrift mit allen Zeichen und unverpackt
for (const [name, file] of [['sans-400', 'Regular'], ['sans-600', 'SemiBold']]) fs.writeFileSync(`dist/fonts/${name}.ttf`, unpack(fs.readFileSync(`node_modules/@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-${file}.woff`)));
fs.mkdirSync('dist/regeln');
const rules = Object.fromEntries(['en16931-cii', 'en16931-ubl', 'xrechnung-cii', 'xrechnung-ubl'].map((name) => [name, compile(`${name}.sch`)]));
for (const [name, content] of Object.entries({ ...rules, levels: levels(), 'schema-cii': schemas(['cii']), 'schema-ubl': schemas(['common', 'maindoc']) })) fs.writeFileSync(`dist/regeln/${name}.json`, JSON.stringify(content));
fs.mkdirSync('dist/beispiele');
for (const [name, content] of Object.entries(await samples())) fs.writeFileSync(`dist/beispiele/${name}`, content);
const licences = ['pdfjs-dist/LICENSE', 'fontoxpath/LICENSE.md', 'libxml2-wasm/LICENSE', 'libxml2-wasm/LICENSE.libxml2', '@xmldom/xmldom/LICENSE', 'pdf-lib/LICENSE.md', 'postal-mime/LICENSE.txt', 'fflate/LICENSE', 'cfb/LICENSE', '@ibm/plex-sans/LICENSE.txt'].map((f) => `${'='.repeat(80)}\n${f}\n${'='.repeat(80)}\n${fs.readFileSync(`node_modules/${f}`, 'utf8')}`);
fs.writeFileSync('dist/lizenzen.txt', [...licences, `${'='.repeat(80)}\nRegeln der XRechnung (KoSIT)\n${'='.repeat(80)}\n${fs.readFileSync('rules/LICENSE-xrechnung-schematron.txt', 'utf8')}`].join('\n\n'));
const all = [];
const gaps = [];
for (const lang of Object.keys(LANGS)) {
  const texts = lang === 'de' ? undefined : JSON.parse(fs.readFileSync(`texts/${lang}.json`, 'utf8'));
  globalThis.texts = texts;
  missing.clear();
  for (const raw of [home, write, ...pages(rules)]) {
    if (texts && raw.german) continue;
    const p = texts && !spoken(raw) ? localise(raw, lang) : raw;
    const file = p.path === '404/' ? 'dist/404.html' : `dist/${folder(lang)}${p.path}index.html`;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // Die Fehlerseite wird unter jeder Adresse ausgeliefert, ihre Pfade müssen vom Stamm ausgehen
    fs.writeFileSync(file, p.path === '404/' ? render(p, 'de', version).replaceAll('"../', '"/') : render(p, lang, version));
    all.push([p, lang]);
  }
  if (!texts) continue;
  const used = [...keys()];
  fs.writeFileSync(`dist/texte-${lang}.js`, `globalThis.texts=${JSON.stringify(Object.fromEntries(used.filter((k) => k in texts).map((k) => [k, texts[k]])))};\n`);
  gaps.push(...[...new Set([...missing, ...used.filter((k) => !(k in texts)), ...siteKeys().filter((k) => !(k in texts))])].map((k) => [lang, k]));
}
globalThis.texts = undefined;
if (gaps.length) {
  fs.writeFileSync('texts/fehlt.json', JSON.stringify(gaps, null, 1));
  console.error(`${gaps.length} Übersetzungen fehlen, siehe texts/fehlt.json. Zum Beispiel ${gaps[0].join(': ')}`);
  process.exitCode = 1;
} else fs.rmSync('texts/fehlt.json', { force: true });
fs.writeFileSync('dist/sitemap.xml', sitemap(all));
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${HOST}/sitemap.xml\n`);
fs.writeFileSync('dist/app.webmanifest', JSON.stringify({ name: 'E-Rechnung prüfen und schreiben', short_name: 'E-Rechnung', lang: 'de', start_url: './', scope: './', display: 'standalone', background_color: '#d5dde2', theme_color: '#20303d', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] }));
// Dateien für die Nutzung ohne Internet: alles, was die Werkzeuge brauchen, vom Lexikon nur die Übersicht.
// Mit derselben Kennung wie in den Seiten, sonst käme aus einem Zwischenspeicher unterwegs noch die alte Fassung.
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const offline = walk('dist').filter((f) => !/\/fehler\/.+\/|LEGAL\.txt|lizenzen|LICENSE|vorschau|sitemap|robots|404/.test(f)).sort();
const kept = crypto.createHash('sha256').update(offline.map((f) => f + crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')).join()).digest('hex').slice(0, 12);
fs.writeFileSync('dist/sw.js', fs.readFileSync('src/sw.js', 'utf8').replace('VERSION', kept).replace('FILES', JSON.stringify(offline.map((f) => f.replace(/^dist\//, '').replace(/(^|\/)index\.html$/, '$1').replace(/^(?!teil-).+\.(?:m?js|css|ttf)$|^regeln\/.+$/, `$&?v=${version}`) || './'))));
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
