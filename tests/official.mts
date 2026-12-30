// Amtliche Prüfung ohne Browser: node tests/official.mts [Ordner mit den Testrechnungen der KoSIT]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compile, levels, schemas } from '../rules/compile.ts';
import { cii, iban, ubl, vatId, type Data } from '../samples.ts';
import { inspect } from '../src/inspect.ts';

const data: Record<string, unknown> = { levels: levels(), 'schema-cii': schemas(['cii']), 'schema-ubl': schemas(['common', 'maindoc']) };
const load = async <T,>(name: string) => (data[name] ??= compile(`${name}.sch`)) as T;
const run = async (xml: string) => { const r = await inspect(xml, load); return { format: r.format, fatal: [...new Set(r.violations.filter((v) => v.flag === 'fatal').map((v) => v.id))], ran: r.ran }; };

const good: Data = { number: 'A-1', date: '2027-01-05', due: '2027-01-19', delivery: '2027-01-04', profile: 'urn:cen.eu:en16931:2017', iban: iban('4711001234'), vatId: vatId('99887766'), seller: 'Müller & Söhne', street: 'Weg 1', city: '12345 Musterstadt', mail: 'a@b.example', rate: 19, items: [{ name: 'Teil', qty: 3, unit: 'H87', price: 19.99 }, { name: 'Öl', qty: 2.5, unit: 'LTR', price: 4.2 }] };
const xr = { ...good, profile: 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0' };
for (const xml of [cii(good), ubl(good), ubl(xr)]) { const r = await run(xml); assert.deepEqual([r.format, r.fatal], [[], []]); }
assert.deepEqual((await run(ubl(xr))).ran, ['Schema', 'EN 16931', 'XRechnung']);
assert.deepEqual((await run(ubl({ ...xr, ref: '' }))).fatal, ['BR-DE-15']);
assert.deepEqual((await run(cii({ ...good, number: '' }))).fatal, ['BR-02']);
assert.deepEqual((await run(cii({ ...good, gross: 90 }))).fatal, ['BR-CO-15']);
assert.deepEqual((await run(cii({ ...good, profile: 'urn:factur-x.eu:1p0:minimum' }))).ran, ['Schema']);
// Die Rechnung aus dem Testpaket, an der Gleitkommazahlen scheitern: 336.9 + 0.01 = 336.91
const rounding = cii({ ...good, items: [{ name: 'Heft', qty: 1, unit: 'H87', price: 314.86 }], rate: 7 }).replace('<ram:TaxTotalAmount', '<ram:TaxTotalAmount').replace('<ram:GrandTotalAmount>336.90', '<ram:RoundingAmount>0.01</ram:RoundingAmount><ram:GrandTotalAmount>336.9').replace('<ram:DuePayableAmount>336.90', '<ram:DuePayableAmount>336.91');
assert.deepEqual(await run(rounding), { format: [], fatal: [], ran: ['Schema', 'EN 16931'] });
const broken = await run(cii(good).replace('<ram:ID>A-1', '<ram:Quatsch/><ram:ID>A-1').replace('>19.99<', '>neunzehn<'));
assert.match(broken.format[0].de, /^Das Feld Quatsch steht an der falschen Stelle/);
assert.match(broken.format[1].de, /„neunzehn“, das ist keine Zahl/);
console.log('✓ Amtliche Regeln: eigene Fälle');

const folder = process.argv[2];
if (folder) {
  const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.xml$/i.test(e.name) ? [`${d}/${e.name}`] : []));
  const list = files(folder).filter((f) => /<([\w-]+:)?(CrossIndustryInvoice|Invoice|CreditNote)[\s>]/.test(fs.readFileSync(f, 'utf8')));
  const bad: string[] = [];
  for (const f of list) { const r = await run(fs.readFileSync(f, 'utf8')); if (r.format.length || r.fatal.length) bad.push(`${f}: ${r.format.map((x) => x.de)} ${r.fatal}`); }
  assert.deepEqual(bad, []);
  console.log(`✓ ${list.length} amtliche Testrechnungen ohne Befund`);
}
