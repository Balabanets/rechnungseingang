// Selbst geschriebene Rechnungen müssen vor der amtlichen Prüfung bestehen: node tests/make.mts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compile, levels, schemas } from '../rules/compile.ts';
import { iban, vatId } from '../samples.ts';
import { inspect } from '../src/inspect.ts';
import { cii, code, euro, next, num, problems, remarks, routingOk, totals, two, type Draft } from '../src/make.ts';
import { paper, unknown } from '../src/paper.ts';

const data: Record<string, unknown> = { levels: levels(), 'schema-cii': schemas(['cii']) };
const load = async <T,>(name: string) => (data[name] ??= compile(`${name}.sch`)) as T;
export const draft: Draft = {
  format: 'zugferd', mode: 'normal', kind: 'invoice', ist: false, works: false, order: '', contract: '', paid: [], files: [], number: '2026-041', date: '2026-12-22', from: '2026-12-18', to: '', due: '2027-01-05', note: 'Vielen Dank für Ihren Auftrag.\nEs gelten unsere Bedingungen <AGB> & „Anlage“.', discount: '', prepaid: '', fixes: '', fixesDate: '',
  seller: { name: 'Werkstatt Kolbe & Tochter', street: 'Beispielweg 27', zip: '12345', city: 'Musterstadt', taxNo: '123/4567/8901', vatId: vatId('99554433'), person: 'Jana Kolbe', phone: '+49 1234 000000', mail: 'rechnung@werkstatt-kolbe.example', iban: iban('4711001234').replace(/(.{4})/g, '$1 '), holder: '' },
  buyer: { name: 'Teilehandel Brandt GmbH', street: 'Musterring 8', zip: '12345', city: 'Musterstadt', vatId: '', mail: 'einkauf@teilehandel-brandt.example', ref: 'B-7781' },
  items: [{ name: 'Inspektion mit Ölwechsel', qty: '1', unit: 'LS', price: '199,00', rate: '19' }, { name: 'Motoröl 5W-30', qty: '4,5', unit: 'LTR', price: '12,955', rate: '19' }, { name: 'Bordbuch, gedruckt', qty: '3', unit: 'H87', price: '8,33', rate: '7' }],
};
const gate = (o: Partial<Draft>): Draft => ({ ...draft, items: [{ name: 'Rohbau: Hoftor mit Fundament', qty: '1', unit: 'LS', price: '8.400,00', rate: '19' }, { name: 'Elektro: Torantrieb', qty: '1', unit: 'LS', price: '2.150,00', rate: '19' }], ...o });
const plan = { name: 'Leistungsverzeichnis Los 1.pdf', bytes: new TextEncoder().encode('%PDF-1.4 Attrappe') };
const paid = [{ number: '2026-031', date: '2026-10-05', net: '3.000,00', tax: '570,00' }, { number: '2026-036', date: '2026-11-09', net: '4.000,00', tax: '760,00' }];
const cases: Record<string, Draft> = {
  Abschlag: gate({ kind: 'part', from: '', ist: true, items: [{ name: 'Erster Abschlag für Hoftor mit Fundament und Torantrieb nach Angebot 2026-17', qty: '1', unit: 'LS', price: '3000', rate: '19' }] }),
  Schlussrechnung: gate({ kind: 'final', from: '2026-09-28', to: '2026-12-18', paid, files: [plan, { name: 'Aufmaß.csv', bytes: new Uint8Array([49, 59, 50]) }], ist: true }),
  'Schlussrechnung als XRechnung': gate({ kind: 'final', format: 'xrechnung', from: '2026-09-28', to: '2026-12-18', paid, files: [plan], works: true, order: '4500017', contract: 'RV-88', buyer: { ...draft.buyer, ref: '04011000-12345-03' } }),
  'Schlussrechnung § 13b': gate({ kind: 'final', mode: 'reverse', paid, buyer: { ...draft.buyer, vatId: vatId('99776655') } }),
  'Zeitraum als XRechnung': { ...draft, format: 'xrechnung', to: '2026-12-21' },

  gewöhnlich: draft, 'anderer Kontoinhaber': { ...draft, seller: { ...draft.seller, holder: 'Jana Kolbe' } }, XRechnung: { ...draft, format: 'xrechnung', buyer: { ...draft.buyer, ref: '04011000-12345-03', mail: '' } }, 'mit Rabatt und Anzahlung': { ...draft, discount: '7,5', prepaid: '100' },
  Zeitraum: { ...draft, to: '2026-12-21' }, Kleinunternehmer: { ...draft, mode: 'small', seller: { ...draft.seller, vatId: '', person: '', phone: '', mail: '' } }, 'nur Umsatzsteuer-ID': { ...draft, seller: { ...draft.seller, taxNo: '' } },
  '§ 13b': { ...draft, mode: 'reverse', buyer: { ...draft.buyer, vatId: vatId('99776655') } }, '§ 13b als XRechnung': { ...draft, format: 'xrechnung', mode: 'reverse', discount: '10', buyer: { ...draft.buyer, vatId: vatId('99776655') } }, Photovoltaik: { ...draft, items: [{ name: 'Solarmodul', qty: '12', unit: 'H87', price: '1.149,00', rate: '0' }] },
  'drei Steuersätze': { ...draft, discount: '3,33', items: [...draft.items, { name: 'Balkonkraftwerk', qty: '1', unit: 'SET', price: '399', rate: '0' }] }, Berichtigung: { ...draft, kind: 'fix', fixes: '2026-040', fixesDate: '2026-12-20', items: [{ ...draft.items[0], qty: '-1' }, { ...draft.items[0], price: '189' }] },
  'nur Name und Adresse': { ...draft, note: '', buyer: { ...draft.buyer, mail: '', ref: '' }, seller: { ...draft.seller, person: '', phone: '', mail: '' } }, 'krumme Beträge': { ...draft, items: Array.from({ length: 60 }, (_, i) => ({ name: `Teil ${i} ${'lang '.repeat(i % 25)}`, qty: `${i + 1},${(i * 37) % 1000}`.replace(/,0$/, ''), unit: 'KGM', price: `${(i * 7919) % 97},${String((i * 104729) % 10000).padStart(4, '0')}`, rate: i % 3 ? '19' : '7' })) },
};
const fonts = { regular: new Uint8Array(fs.readFileSync('dist/fonts/sans-400.ttf')), bold: new Uint8Array(fs.readFileSync('dist/fonts/sans-600.ttf')) };
fs.mkdirSync('shots/pdf', { recursive: true });
for (const [name, d] of Object.entries(cases)) {
  assert.deepEqual(problems(d), [], name);
  const xml = cii(d);
  const r = await inspect(xml, load);
  assert.deepEqual([r.format, r.violations.map((v) => `${v.flag} ${v.id} ${v.text}`)], [[], []], name);
  assert.deepEqual(r.ran, d.format === 'xrechnung' ? ['Schema', 'EN 16931', 'XRechnung'] : ['Schema', 'EN 16931']);
  fs.writeFileSync(`shots/pdf/${name}.pdf`, await paper(d, xml, fonts, new Date('2026-12-22T12:00:00Z')));
}
// Zahlen
for (const [text, want] of [['1.234,56', 12345600n], ['1234.56', 12345600n], ['1.234', 12340000n], ['0.500', 5000n], ['12,5 €', 125000n], ['-2', -20000n], ['1,23456', null], ['zwei', null], ['', null], ['1,234.56', null]] as const) assert.equal(num(text), want, text);
assert.deepEqual([euro(123456789n), euro(-5n), euro(100000n), two(-1234n)], ['1.234.567,89 €', '-0,05 €', '1.000,00 €', '-12.34']);
const t = totals({ ...draft, discount: '7,5' });
assert.deepEqual([t.lines, t.rates.map((r) => [r.rate, r.lines, r.discount, r.base, r.tax]), t.gross], [[19900n, 5830n, 2499n], [['19', 25730n, 1930n, 23800n, 4522n], ['7', 2499n, 187n, 2312n, 162n]], 30796n]);
assert.deepEqual(['2026-041', 'R-0999', 'A', '7/2026-9-x'].map(next), ['2026-042', 'R-1000', 'A', '7/2026-10-x']);
assert.ok(routingOk('04011000-1234512345-06') && routingOk('90000000-03083-72') && !routingOk('04011000-12345-04') && !routingOk('04011000-12354-03'));
// Fehlende Angaben
const fields = (d: Draft) => problems(d).map(([f]) => f);
assert.deepEqual(fields({ ...draft, number: '', from: '', seller: { ...draft.seller, taxNo: '', vatId: '', iban: 'DE12' }, buyer: { ...draft.buyer, zip: '1234' }, items: [{ name: '', qty: '0', unit: 'H87', price: '-3', rate: '19' }] }), ['buyer.zip', 'seller.taxNo', 'seller.iban', 'number', 'from', 'items.0.name', 'items.0.qty', 'items.0.price']);
assert.deepEqual(fields({ ...draft, format: 'xrechnung', seller: { ...draft.seller, person: '', phone: '', mail: '' }, buyer: { ...draft.buyer, ref: '', mail: '' } }), ['seller.person', 'seller.phone', 'seller.mail', 'buyer.ref']);
assert.deepEqual(fields({ ...draft, mode: 'reverse' }), ['buyer.vatId']);
assert.deepEqual(fields({ ...draft, kind: 'part', from: '' }), []);
assert.deepEqual(fields({ ...draft, kind: 'fix' }), ['fixes']);
assert.deepEqual(fields({ ...draft, kind: 'final' }), ['paid']);
assert.deepEqual(fields({ ...draft, kind: 'final', paid: [{ number: '', date: '', net: '0', tax: '' }] }), ['paid.0.number', 'paid.0.date', 'paid.0.net', 'paid.0.tax']);
assert.deepEqual(fields({ ...draft, files: [{ name: 'plan.dwg', bytes: new Uint8Array(1) }] }), ['files']);
assert.deepEqual(fields({ ...draft, files: [{ name: 'plan.pdf', bytes: new Uint8Array(5_000_001) }] }), ['files']);
// Schlussrechnung: 10.550 € netto, davon 7.000 € schon berechnet
const last = cases.Schlussrechnung;
const l = totals(last);
assert.deepEqual([l.gross, l.prepaid, l.due, l.rest], [1255450n, 833000n, 422450n, { net: 355000n, tax: 67450n }]);
assert.equal(remarks(last).paid, 'Abgezogene Abschläge:\nRechnung 2026-031 vom 05.10.2026: netto 3.000,00 €, Umsatzsteuer 570,00 €\nRechnung 2026-036 vom 09.11.2026: netto 4.000,00 €, Umsatzsteuer 760,00 €\nVerbleibender Betrag: netto 3.550,00 €, Umsatzsteuer 674,50 €');
assert.deepEqual(['100', '1190', ''].map((prepaid) => remarks({ ...draft, discount: '', prepaid, items: [{ ...draft.items[0], qty: '1', price: '1000', rate: '19' }] }).prepaid), ['Schon gezahlt sind 100,00 €. Über diese Anzahlung gibt es keine eigene Rechnung.', '', '']);
assert.equal(remarks(last).files, 'Einzelheiten zur Leistung stehen in den eingebetteten Anlagen „Leistungsverzeichnis Los 1.pdf“ und „Aufmaß.csv“.');
assert.match(cii(last), /<ram:TypeCode>916<\/ram:TypeCode><ram:Name>Aufmaß\.csv<\/ram:Name><ram:AttachmentBinaryObject mimeCode="text\/csv" filename="Aufmaß\.csv">MTsy</);
assert.equal(totals(cases['Schlussrechnung § 13b']).due, 355000n);
assert.deepEqual([draft, cases['anderer Kontoinhaber']].map((d) => cii(d).match(/<ram:AccountName>(.*?)</)![1]), ['Werkstatt Kolbe &amp; Tochter', 'Jana Kolbe']);
assert.deepEqual([['part', 'zugferd'], ['part', 'xrechnung'], ['final', 'xrechnung'], ['invoice', 'xrechnung']].map(([kind, format]) => code({ ...draft, works: true, kind, format } as Draft)), ['326', '875', '877', '380']);
assert.deepEqual(unknown({ ...draft, note: 'Grüße aus Łódź, Київ, İzmir 👍 漢' }, fonts.regular), ['👍', '漢']);
console.log(`✓ Schreiben: ${Object.keys(cases).length} Rechnungen bestehen Schema, EN 16931 und XRechnung ohne jeden Hinweis`);
