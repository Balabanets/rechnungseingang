import { build } from 'esbuild';
import fs from 'node:fs';
import { compile, levels, schemas } from './rules/compile.ts';
import { buildEngine } from './rules/engine.mjs';
import { samples } from './samples.ts';

buildEngine();
fs.rmSync('dist', { recursive: true, force: true });
fs.cpSync('public', 'dist', { recursive: true });
await build({ entryPoints: { app: 'src/app.ts', worker: 'src/worker.ts' }, outdir: 'dist', bundle: true, format: 'esm', minify: true, target: 'es2023', charset: 'utf8', legalComments: 'linked', external: ['module', 'node:*', 'fs', 'path', 'url'] });
const pdfjs = 'node_modules/pdfjs-dist';
fs.copyFileSync(`${pdfjs}/build/pdf.worker.min.mjs`, 'dist/pdf.worker.min.mjs');
for (const x of ['standard_fonts', 'wasm', 'iccs', 'cmaps']) fs.cpSync(`${pdfjs}/${x}`, `dist/${x}`, { recursive: true });
fs.mkdirSync('dist/fonts');
for (const [name, file] of [['sans-400', 'sans/files/ibm-plex-sans-latin-400-normal'], ['sans-600', 'sans/files/ibm-plex-sans-latin-600-normal'], ['mono-400', 'mono/files/ibm-plex-mono-latin-400-normal'], ['mono-600', 'mono/files/ibm-plex-mono-latin-600-normal']])
  fs.copyFileSync(`node_modules/@fontsource/ibm-plex-${file}.woff2`, `dist/fonts/${name}.woff2`);
fs.mkdirSync('dist/regeln');
const rules = { levels: levels(), 'schema-cii': schemas(['cii']), 'schema-ubl': schemas(['common', 'maindoc']) };
for (const name of ['en16931-cii', 'en16931-ubl', 'xrechnung-cii', 'xrechnung-ubl']) rules[name] = compile(`${name}.sch`);
for (const [name, content] of Object.entries(rules)) fs.writeFileSync(`dist/regeln/${name}.json`, JSON.stringify(content));
fs.mkdirSync('dist/beispiele');
for (const [name, content] of Object.entries(await samples())) fs.writeFileSync(`dist/beispiele/${name}`, content);
console.log('dist fertig');
