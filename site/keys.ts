// Alle deutschen Texte, die die Programme im Browser zeigen. Aufruf aus build.mjs: So fällt beim Bauen auf, wenn eine Übersetzung fehlt.
import fs from 'node:fs';
import { LESS, NEED, TYPES } from '../src/check.ts';
import { RAN, VERDICT } from '../src/entry.ts';
import { KINDS, UNITS } from '../src/make.ts';
import { DUTIES, family, GROUPS, KINDS as TAXES, M } from '../src/meaning.ts';
import { WANTED } from '../src/schema.ts';
import { UNITS as SHOWN } from '../src/show.ts';
import { FIELDS } from './fields.ts';
import { MORE, NAV } from './frame.ts';

const text = (raw: string) => raw.replace(/\\(.)/g, '$1');
const source = (name: string) => fs.readFileSync(`src/${name}`, 'utf8');
const all = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => text(m[1]));
/** Texte, bei denen es nichts zu übersetzen gibt */
const same = (s: string) => !['USt.', 'An', 'l', 't', 'm', 'm²', 'm³', 'kWh', 'Nr. {n}', 'ZUGFeRD und XRechnung in CII'].includes(s) && (!/[a-zäöüß]{2}/.test(s) || /^(IBAN|SHA-256|EN 16931|XRechnung( 3\.0)?|XML|IPSI)$/.test(s) || /^(ZUGFeRD|Peppol|EN 16931)/.test(s));

export function keys(): string[] {
  const files = fs.readdirSync('src').filter((f) => f.endsWith('.ts'));
  const direct = files.flatMap((f) => all(source(f), /\b(?:t|say|translate)\('((?:[^'\\]|\\.)*)'/g));
  // Auswahl mit Fragezeichen: t(a ? 'eins' : 'zwei')
  const chosen = files.flatMap((f) => all(source(f), /\b(?:t|say)\([^'()]*(?:\([^()]*\))?[^'()]*\? '((?:[^'\\]|\\.)*)' : '(?:[^'\\]|\\.)*'/g).concat(all(source(f), /\b(?:t|say)\([^'()]*(?:\([^()]*\))?[^'()]*\? '(?:[^'\\]|\\.)*' : '((?:[^'\\]|\\.)*)'/g)));
  const make = all(source('make.ts'), /\b(?:no|need)\([^\n]*?, '([^'\n]{4,})'\)/g).concat(all(source('make.ts'), /\? '([^']{12,}\.)' : '[^']{12,}\.'\)/g), all(source('make.ts'), /\? '[^']{12,}\.' : '([^']{12,}\.)'\)/g));
  const labels = [source('show.ts'), ...[...source('read.ts').matchAll(/more: filled\(\[([^]*?)\]\),/g)].map((m) => m[1])].flatMap((x) => all(x, /\['([A-ZÄÖÜ][^']+)', /g)).concat(all(source('show.ts'), /\? '(Zuschlag)'/g), ['Nachlass']);
  const rules = ['check.ts', 'memory.ts', 'app.ts'].flatMap((f) => all(source(f), /rule: '([^']+)'/g).concat(all(source(f), /\b(?:hint|error|add)\((?:'(?:hint|error)', )?'([A-ZÄÖÜ][a-zäöüß]+)'/g)));
  const columns = all(source('app.ts'), /'([^'<]+)'(?=[^[\]]*\]\.map\(\(x\) => `<th)/g);
  const pairs = all(source('check.ts'), /\b(?:amount|word)\('([^']+)'/g);
  const answers = ['duty.ts', 'route.ts'].flatMap((f) => all(source(f), /'([^'\n]*[a-zäöü][^'\n]*[.?])'/g));
  const dates = ['Rechnungsdatum', 'Fälligkeit', 'Lieferdatum', 'ohne Angabe'];
  const taxes = Object.keys(TAXES).flatMap((k) => Array.from({ length: 14 }, (_, n) => family(k, n)?.slice(0, 2) as string[] | undefined).flatMap((x) => x ?? []));
  const tables = [Object.values(VERDICT), Object.values(RAN), Object.values(DUTIES), Object.values(TAXES), Object.values(TYPES), Object.values(WANTED), Object.values(SHOWN), UNITS.map(([, n]) => n), Object.values(KINDS).map(([, n]) => n), Object.values(NEED).map(([x]) => x), LESS.map(([, x]) => x), Object.values(M).flatMap(([a, b]) => [a, b]), GROUPS.flatMap(([, a, b]) => [a, b])].flat();
  return [...new Set([...direct, ...chosen, ...make, ...labels, ...rules, ...columns, ...pairs, ...answers, ...dates, ...tables, ...taxes])].filter((s) => s.trim() && !same(s));
}
/** Texte, die der Rahmen und das Fehlerlexikon schon beim Bauen übersetzen */
export function siteKeys(): string[] {
  const direct = ['frame.ts', 'pages.ts', 'translate.ts'].flatMap((f) => all(fs.readFileSync(`site/${f}`, 'utf8'), /\bt\('((?:[^'\\]|\\.)*)'/g));
  return [...new Set([...direct, ...[...NAV, ...MORE].map(([, n]) => n), ...Object.values(FIELDS).map(([n]) => n)])].filter((s) => !same(s));
}
