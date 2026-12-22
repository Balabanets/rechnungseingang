// Prüft Regeln und Oberfläche im echten Browser: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { cii, iban, pdf, sums, ubl, vatId } from '../samples.ts';

const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', wasm: 'application/wasm' };
const outside = [];
const server = http.createServer((q, r) => {
  const f = path.join('dist', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.existsSync(f) ? r.writeHead(200, { 'content-type': TYPES[f.split('.').at(-1)] ?? 'application/octet-stream' }).end(fs.readFileSync(f)) : r.writeHead(404).end();
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const { outputFiles } = await build({ stdin: { contents: "export * from './src/read.ts'; export * from './src/check.ts';", resolveDir: '.' }, bundle: true, format: 'iife', globalName: 'lib', write: false });
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
fs.mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const problems = [];
async function visit(width, height, o = {}, at = '') {
  const c = await browser.newContext({ viewport: { width, height }, bypassCSP: o.csp !== false, permissions: ['clipboard-read', 'clipboard-write'], reducedMotion: 'reduce', ...o });
  const p = await c.newPage();
  p.on('pageerror', (e) => problems.push(`JS: ${e.message}`));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`Konsole: ${m.text()}`));
  p.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
  await p.goto(base + at);
  return p;
}
async function look(p, name) {
  await p.screenshot({ path: `shots/${name}.png`, fullPage: true });
  if (await p.evaluate(() => document.documentElement.scrollWidth) > p.viewportSize().width) problems.push(`${name}: breiter als der Bildschirm`);
  await p.evaluate(axe);
  problems.push(...(await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).slice(0, 3)}`)))).map((x) => `${name}: ${x}`));
}
const good = {
  number: 'A-1', date: '2027-01-05', due: '2027-01-19', delivery: '2027-01-04', profile: 'urn:cen.eu:en16931:2017', iban: iban('4711001234'), vatId: vatId('99887766'), seller: 'Müller & Söhne', street: 'Weg 1', city: '12345 Musterstadt', mail: 'a@b.example', rate: 19,
  items: [{ name: 'Teil <b>', qty: 3, unit: 'H87', price: 19.99 }, { name: 'Öl', qty: 2.5, unit: 'LTR', price: 4.2 }],
};
try {
  // ---------- Regeln ----------
  const t = await visit(800, 600);
  await t.evaluate(outputFiles[0].text + ';globalThis.lib = lib;');
  const run = (xml, text) => t.evaluate(([x, y]) => { try { const v = lib.readXml(x); return { v, f: lib.check(v, '2027-01-10'), p: y ? lib.compare(v, y) : [] }; } catch (e) { return { error: e.message }; } }, [xml, text]);
  const rules = async (xml) => (await run(xml)).f.map((x) => `${{ error: '!', format: '#', hint: '?' }[x.level]}${x.rule}`);
  const [a, b] = [await run(cii(good)), await run(ubl(good))];
  assert.deepEqual(a.f, [], 'richtige CII');
  assert.deepEqual(b.f, [], 'richtige UBL');
  for (const k of ['number', 'date', 'due', 'delivery', 'currency', 'lines', 'vat', 'pay']) if (k !== 'pay') assert.deepEqual(a.v[k].map?.((x) => ({ ...x, base: '' })) ?? a.v[k], b.v[k].map?.((x) => ({ ...x, base: '' })) ?? b.v[k], `beide Schreibweisen: ${k}`);
  assert.equal(a.v.seller.name, 'Müller & Söhne');
  assert.equal(a.v.pay.iban, good.iban);
  const s = sums(good);
  assert.equal(s.net, 70.47);
  const cases = [
    [cii({ ...good, tax: 13.3 }), ['!BR-CO-17']], [cii({ ...good, tax: 13.41, gross: 83.88 }), ['?Rundung']], [cii({ ...good, gross: 90 }), ['!BR-CO-15']], [ubl({ ...good, due: '', delivery: '' }), ['?§ 14 Abs. 4 Nr. 6 UStG', '?BR-CO-25']],
    [cii({ ...good, number: '' }), ['!BR-02']], [cii({ ...good, iban: good.iban.replace(/.$/, (c) => String((Number(c) + 1) % 10)) }), ['!IBAN']], [cii({ ...good, vatId: 'DE123456780' }), ['!BR-CO-09']], [cii({ ...good, vatId: '' }), ['!§ 14 Abs. 4 Nr. 2 UStG']],
    [cii({ ...good, date: '2027-02-30', due: '2027-03-30' }), ['!BR-03']], [cii({ ...good, date: '2027-02-01', due: '2027-03-01' }), ['?Datum']], [cii({ ...good, rate: 16 }), ['?Steuersatz']], [cii({ ...good, iban: '' }), ['?BR-61']],
    [cii({ ...good, profile: 'urn:factur-x.eu:1p0:minimum' }), ['#§ 14 Abs. 1 UStG']],
    [cii(good).replace('<ram:LineTotalAmount>70.47', '<ram:LineTotalAmount>71.47'), ['!BR-CO-10', '!BR-CO-13']], [cii(good).replaceAll('70.47', '70,47'), ['!Format']],
    [cii({ ...good, items: [{ name: 'Diverses', qty: 1, unit: 'LS', price: 900 }] }), ['?§ 14 Abs. 4 Nr. 5 UStG']], [ubl({ ...good, items: [{ name: 'Leistungen laut Angebot vom 3.12.2026', qty: 1, unit: 'LS', price: 900 }] }), ['?§ 14 Abs. 4 Nr. 5 UStG']],
    [cii(good).replace('<ram:DuePayableAmount>83.86', '<ram:TotalPrepaidAmount>50.00</ram:TotalPrepaidAmount><ram:DuePayableAmount>33.86'), ['?§ 14 Abs. 5 UStG']],
    [ubl({ ...good, file: { name: 'x.pdf', bytes: new Uint8Array(3) } }).replace(/<cbc:EmbeddedDocumentBinaryObject.*?<\/cbc:EmbeddedDocumentBinaryObject>/, '<cac:ExternalReference><cbc:URI>https://example.org/x.pdf</cbc:URI></cac:ExternalReference>'), ['?Anlage']],
    [cii(good).replaceAll('<ram:CategoryCode>S', '<ram:CategoryCode>AE').replaceAll('Percent>19<', 'Percent>0<').replaceAll('13.39', '0.00').replaceAll('83.86', '70.47'), ['?BR-AE-10', '?§ 13b UStG']],
  ];
  for (const [xml, want] of cases) { const got = await rules(xml); assert.ok(want.every((w) => got.includes(w)), `${want} erwartet, bekommen: ${got}`); if (want.every((w) => w[0] === '?')) assert.ok(!got.some((g) => g[0] === '!'), `kein Fehler erwartet: ${got}`); }
  // Das alles ist in Ordnung
  for (const xml of [ubl({ ...good, items: [{ name: 'Diverses', text: '12 Schrauben M8, 4 Dübel', qty: 1, unit: 'LS', price: 900 }] }), cii({ ...good, items: ['Reparatur Hebebühne', 'Material für Anschluss Hebebühne', 'Leistungen laut Angebot 2026-17: Hoftor montiert', 'Lieferung Kies 0/16'].map((name) => ({ name, qty: 1, unit: 'LS', price: 90 })) }),
    cii({ ...good, delivery: '' }).replace('<ram:TypeCode>380', '<ram:TypeCode>326'), cii(good).replace('</ram:IssueDateTime>', '</ram:IssueDateTime><ram:IncludedNote><ram:Content>Abschlag 2026-7 vom 1.12.2026: netto 42,02 €, Umsatzsteuer 7,98 €</ram:Content></ram:IncludedNote>').replace('<ram:DuePayableAmount>83.86', '<ram:TotalPrepaidAmount>50.00</ram:TotalPrepaidAmount><ram:DuePayableAmount>33.86')]) assert.deepEqual(await rules(xml), []);
  const relaxed = async (xml) => t.evaluate((x) => { const v = lib.readXml(x); return lib.relax(lib.check(v, '2027-01-10'), v).map((f) => `${f.level} ${f.rule} ${f.duty ?? '-'}`); }, xml);
  assert.deepEqual(await relaxed(cii({ ...good, number: '' })), ['hint BR-02 -'], 'bis 250 € ohne Nummer erlaubt');
  assert.deepEqual(await relaxed(cii({ ...good, number: '', items: [{ name: 'Teil', qty: 1, unit: 'H87', price: 900 }] })), ['error BR-02 4']);
  assert.match((await run('<a><b></a>')).error, /kein lesbares XML/);
  assert.match((await run('<html/>')).error, /keine Rechnung/);
  assert.match((await run('<x:CrossIndustryDocument xmlns:x="u"/>')).error, /ZUGFeRD 1\.0/);
  assert.match((await run('<!DOCTYPE a [<!ENTITY e SYSTEM "file:///etc/passwd">]><a>&e;</a>')).error, /./);
  const paper = (o) => `Müller & Söhne Rechnungsnummer ${o.nr ?? 'A-1'} Rechnungsdatum ${o.date ?? '05.01.2027'} Netto ${o.net ?? '70,47'} € Umsatzsteuer 19 % auf 70,47 €: 13,39 € Rechnungsbetrag ${o.gross ?? '83,86'} € IBAN ${(o.iban ?? good.iban).replace(/(.{4})/g, '$1 ')} USt-ID ${good.vatId}`;
  const states = async (o) => Object.fromEntries((await run(cii(good), paper(o))).p.filter((x) => x.state !== 'same').map((x) => [x.label, [x.state, x.pdf]]));
  assert.deepEqual(await states({}), {});
  assert.deepEqual(await states({ date: '5. Januar 2027' }), {});
  assert.deepEqual(await states({ gross: '838,60' }), { Brutto: ['differs', '838,60\u00a0€'] });
  assert.deepEqual(await states({ gross: '1.083,86' }), { Brutto: ['differs', '1.083,86\u00a0€'] });
  assert.equal((await states({ iban: iban('5') })).IBAN[0], 'differs');
  assert.deepEqual(await states({ nr: 'B-77' }), { Rechnungsnummer: ['differs', 'B-77'] });
  console.log(`✓ Regeln: ${cases.length} Fehlerfälle, zwei Schreibweisen, Vergleich mit dem PDF`);

  // ---------- Oberfläche ----------
  const p = await visit(1440, 900, { bypassCSP: false });
  await p.screenshot({ path: 'shots/start.png' });
  await p.getByRole('button', { name: 'eine richtige' }).click();
  await p.getByRole('heading', { name: 'In Ordnung' }).waitFor();
  await p.locator('.sheet canvas').waitFor();
  await p.locator('.qr svg').waitFor();
  await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/gut.png', fullPage: true });
  await p.getByRole('button', { name: 'eine gefälschte' }).click();
  await p.getByRole('heading', { name: 'Erst klären, dann bezahlen' }).waitFor();
  assert.match(await p.locator('.verdict').textContent(), /gefälschte Rechnungen/);
  assert.equal(await p.locator('.qr').count(), 0, 'kein Zahlcode bei Fehlern');
  assert.equal(await p.locator('.reply').count(), 0, 'keine Nachricht an eine vielleicht gefälschte Adresse');
  await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/gefaelscht.png', fullPage: true });
  await p.getByRole('button', { name: 'eine falsch gerechnete' }).click();
  await p.getByText('Aus 596,00').waitFor();
  await p.getByRole('button', { name: 'Nachricht kopieren' }).click();
  assert.match(await p.evaluate(() => navigator.clipboard.readText()), /R-88213 vom 15\.12\.2026.*- Die Umsatzsteuer zu 19 % ist falsch berechnet/s);
  await p.getByRole('button', { name: 'eine mit harmlosem Fehler' }).click();
  await p.getByRole('heading', { name: 'Kurz ansehen, dann buchen' }).waitFor();
  assert.match(await p.locator('.verdict').textContent(), /Käuferreferenz fehlt\..*Keine Pflichtangabe ist betroffen.*XRechnung 3\.0/s);
  assert.equal(await p.locator('.verdict li').count(), 1);
  await p.screenshot({ path: 'shots/harmlos.png', fullPage: true });
  const load = async (page, name) => { const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]); return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) }; };
  fs.mkdirSync('shots/berichte', { recursive: true });
  const one = await load(p, 'Prüfbericht speichern');
  assert.equal(one.name, 'Prüfbericht R-88240.pdf');
  await p.getByRole('button', { name: 'eine mit Anlage und Skonto' }).click();
  await p.getByRole('heading', { name: 'In Ordnung' }).waitFor();
  assert.match(await p.locator('.listing').textContent(), /2 % Skonto bei Zahlung bis 27\.12\.2026: 765,96\u00a0€ statt 781,59\u00a0€.*Prüfung nach DIN VDE/s);
  const note = await load(p, 'Stundenzettel.pdf');
  assert.ok(note.name === 'Stundenzettel.pdf' && note.bytes.subarray(0, 5).toString() === '%PDF-');
  const plainView = await load(p, 'Als lesbares PDF speichern');
  assert.equal(plainView.name, 'mit-anlage lesbar.pdf');
  fs.writeFileSync('shots/berichte/lesbar.pdf', plainView.bytes);
  await p.screenshot({ path: 'shots/anlage.png', fullPage: true });
  await p.getByRole('button', { name: 'eine, die nicht' }).click();
  await p.getByRole('heading', { name: 'Keine E-Rechnung' }).waitFor();
  assert.match(await p.locator('.verdict').textContent(), /zählt nicht als E-Rechnung/);
  // eigene Dateien, darunter Unbrauchbares und eine doppelte
  const plainPdf = Buffer.from(await pdf(good, null));
  await p.locator('#files').setInputFiles([
    { name: 'doppelt.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync('dist/beispiele/in-ordnung.pdf') }, { name: 'ohne-daten.pdf', mimeType: 'application/pdf', buffer: plainPdf },
    { name: 'kaputt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 kaputt') }, { name: 'bild.xml', mimeType: 'text/xml', buffer: Buffer.from([1, 2, 3]) },
    { name: 'latin1.xml', mimeType: 'text/xml', buffer: Buffer.from(ubl({ ...good, number: '=1+1', seller: 'Käse Größe' }).replace('UTF-8', 'ISO-8859-1'), 'latin1') },
  ]);
  await p.getByText('liegt schon vor').waitFor();
  assert.equal(await p.locator('.book tbody tr').count(), 11);
  const all = await load(p, 'Prüfbericht für alle');
  assert.match(all.name, /^Prüfbericht \d+\.\d+\.\d{4}\.pdf$/);
  fs.writeFileSync('shots/berichte/alle.pdf', all.bytes);
  for (const [file, text] of [['ohne-daten.pdf', 'gewöhnliches PDF'], ['kaputt.pdf', 'lässt sich nicht lesen'], ['bild.xml', 'kein lesbares XML']]) {
    await p.locator('.book tr', { hasText: file }).getByRole('button').click();
    await p.locator('.verdict').getByText(text).first().waitFor();
  }
  assert.ok(await p.locator('.book').getByText('Käse Größe').count());
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Als Tabelle speichern' }).click()]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(csv.startsWith('\ufeff"Lieferant";"Rechnungsnummer"') && csv.includes(`"'=1+1"`) && csv.includes('"423,30";"80,43"'), csv);
  assert.equal(csv.trim().split('\r\n').length, 12);
  assert.deepEqual(outside, [], 'nichts verlässt den Rechner');
  console.log('✓ Oberfläche: Beispiele, eigene Dateien, Liste, Tabelle, keine fremde Adresse aufgerufen');

  // ---------- Schreiben ----------
  const w = await visit(1280, 900, { bypassCSP: false }, 'schreiben/');
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  await w.getByText('Angaben fehlen oder stimmen nicht').waitFor();
  assert.equal(await w.evaluate(() => document.activeElement.name), 'seller.name', 'springt zur ersten Lücke');
  await w.screenshot({ path: 'shots/schreiben-leer.png', fullPage: true });
  const fill = async (o) => { for (const [k, v] of Object.entries(o)) await w.locator(`[name="${k}"]`).fill(v); };
  await fill({ 'seller.name': 'Werkstatt Kolbe & Tochter', 'seller.street': 'Beispielweg 27', 'seller.zip': '12345', 'seller.city': 'Musterstadt', 'seller.taxNo': '123/4567/8901', 'seller.vatId': vatId('99554433'), 'seller.iban': iban('4711001234').replace(/(.{4})/g, '$1 '), 'seller.person': 'Jana Kolbe', 'seller.phone': '+49 1234 000000', 'seller.mail': 'rechnung@werkstatt-kolbe.example', 'buyer.name': 'Teilehandel Brandt GmbH', 'buyer.street': 'Musterring 8', 'buyer.zip': '12345', 'buyer.city': 'Musterstadt', number: '2026-041', from: '2026-12-18', note: 'Vielen Dank für Ihren Auftrag.' });
  await w.getByLabel('Meine Firma in diesem Browser merken').check();
  await w.getByLabel('Bezeichnung').fill('Inspektion mit Ölwechsel');
  await w.getByLabel('Einzelpreis netto').fill('199');
  await w.getByRole('button', { name: 'Position hinzufügen' }).click();
  const second = w.locator('#items li').nth(1);
  await second.getByLabel('Bezeichnung').fill('Motoröl 5W-30');
  await second.getByLabel('Menge').fill('4,5');
  await second.getByLabel('Einheit').selectOption('LTR');
  await second.getByLabel('Einzelpreis netto').fill('12,90');
  assert.match(await w.locator('#sums').textContent(), /Netto257,05 €Umsatzsteuer 19 %48,84 €Rechnungsbetrag305,89 €/);
  assert.deepEqual([await w.locator('.f em').count(), await w.locator('#missing').textContent()], [0, ''], 'ausgefüllte Felder sind nicht mehr rot');
  await w.screenshot({ path: 'shots/schreiben-voll.png', fullPage: true });
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  await w.getByRole('heading', { name: 'Rechnung 2026-041 ist fertig' }).waitFor();
  await w.locator('#done canvas').waitFor();
  await w.waitForTimeout(500);
  await w.locator('#done').screenshot({ path: 'shots/schreiben-fertig.png' });
  const take = async (name) => { const [d] = await Promise.all([w.waitForEvent('download'), w.getByRole('button', { name }).click()]); return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) }; };
  const mine = await take('PDF mit Rechnungsdaten speichern');
  assert.equal(mine.name, '2026-041.pdf');
  fs.writeFileSync('shots/pdf/aus-dem-browser.pdf', mine.bytes);
  await w.getByLabel('Eine Behörde').check();
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  assert.match(await w.locator('#e-buyer-ref').textContent(), /Leitweg-ID/);
  await fill({ 'buyer.ref': '04011000-12345-04' });
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  await w.getByText('Die Prüfziffer der Leitweg-ID passt nicht').waitFor();
  await fill({ 'buyer.ref': '04011000-12345-03' });
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  await w.getByText('XRechnung 3.0.').waitFor();
  const xr = await take('XRechnung speichern');
  assert.equal(xr.name, '2026-041.xml');
  // neu laden: Firma bleibt, Vorlage füllt den Rest
  await w.reload();
  assert.equal(await w.locator('[name="seller.name"]').inputValue(), 'Werkstatt Kolbe & Tochter');
  assert.equal(await w.locator('[name="buyer.name"]').inputValue(), '');
  await w.locator('#template').setInputFiles({ name: 'alt.pdf', mimeType: 'application/pdf', buffer: mine.bytes });
  await w.getByText('Übernommen.').waitFor();
  assert.deepEqual(await w.evaluate(() => ['number', 'buyer.name', 'seller.phone', 'from'].map((n) => document.querySelector(`[name="${n}"]`).value)), ['2026-042', 'Teilehandel Brandt GmbH', '+49 1234 000000', '']);
  assert.match(await w.locator('#sums').textContent(), /Rechnungsbetrag305,89 €/);
  // Abschlagsrechnung schreiben, daraus die Schlussrechnung
  await w.locator('[name="kind"]').selectOption('part');
  await fill({ number: '2026-050' });
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  await w.getByRole('heading', { name: 'Abschlagsrechnung 2026-050 ist fertig' }).waitFor();
  const part = await take('PDF mit Rechnungsdaten speichern');
  fs.writeFileSync('shots/pdf/abschlag-aus-dem-browser.pdf', part.bytes);
  await w.goto('about:blank');
  await w.goto(`${base}schreiben/#art=final`);
  assert.equal(await w.locator('#paid li').count(), 1);
  await w.locator('#paid-files').setInputFiles([{ name: 'a.pdf', mimeType: 'application/pdf', buffer: part.bytes }, { name: 'leer.pdf', mimeType: 'application/pdf', buffer: plainPdf }]);
  await w.getByText('Ohne Rechnungsdaten: leer.pdf').waitFor();
  assert.deepEqual(await w.locator('#paid input').evaluateAll((l) => l.map((i) => i.value)), ['2026-050', new Date().toLocaleDateString('sv-SE'), '257,05', '48,84']);
  assert.equal(await w.locator('[name="buyer.name"]').inputValue(), 'Teilehandel Brandt GmbH');
  await w.getByRole('button', { name: 'Abschlag hinzufügen' }).click();
  const hand = w.locator('#paid li').nth(1);
  await hand.getByLabel('Nummer der Abschlagsrechnung').fill('2026-044');
  await hand.getByLabel('vom').fill('2026-11-02');
  await hand.getByLabel('Netto').fill('100');
  assert.equal(await hand.getByLabel('Umsatzsteuer').inputValue(), '19,00');
  await fill({ number: '2026-051', from: '2026-12-18' });
  await w.getByLabel('Bezeichnung').fill('Rohbau: Hoftor mit Fundament');
  await w.getByLabel('Einzelpreis netto').fill('2.000');
  await w.locator('#attach').setInputFiles([{ name: 'Leistungsverzeichnis.pdf', mimeType: 'application/pdf', buffer: plainPdf }, { name: 'Leistungsverzeichnis.pdf', mimeType: 'application/pdf', buffer: plainPdf }]);
  await w.getByText('Leistungsverzeichnis (2).pdf').waitFor();
  assert.match(await w.locator('#sums').textContent(), /Rechnungsbetrag2\.380,00 €Abzüglich Abschläge-424,89 €Noch zu zahlen1\.955,11 €/);
  await w.screenshot({ path: 'shots/schreiben-schluss.png', fullPage: true });
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  await w.getByRole('heading', { name: 'Schlussrechnung 2026-051 ist fertig' }).waitFor();
  fs.writeFileSync('shots/pdf/schluss-aus-dem-browser.pdf', (await take('PDF mit Rechnungsdaten speichern')).bytes);
  await w.locator('#attach').setInputFiles([{ name: 'plan.dwg', mimeType: 'application/octet-stream', buffer: Buffer.from('x') }]);
  await w.getByRole('button', { name: 'Rechnung erstellen' }).click();
  await w.getByText('„plan.dwg“ darf keine Anlage sein').waitFor();
  await w.getByRole('button', { name: 'plan.dwg entfernen' }).click();
  await w.getByLabel('Meine Firma in diesem Browser merken').check();
  await w.getByLabel('Meine Firma in diesem Browser merken').uncheck();
  assert.equal(await w.evaluate(() => localStorage.length), 0);
  await w.locator('#template').setInputFiles({ name: 'leer.pdf', mimeType: 'application/pdf', buffer: plainPdf });
  await w.getByText('keine Rechnungsdaten').waitFor();
  // selbst geschriebene Dateien müssen auch auf der Prüfseite bestehen
  const back = await visit(1200, 800);
  const own = fs.readdirSync('shots/pdf').filter((f) => f.endsWith('.pdf')).map((f) => ({ name: f, mimeType: 'application/pdf', buffer: fs.readFileSync(`shots/pdf/${f}`) }));
  await back.locator('#files').setInputFiles([...own, { name: xr.name, mimeType: 'text/xml', buffer: xr.bytes }]);
  await back.waitForFunction((n) => document.querySelectorAll('.book tbody tr').length === n && !document.body.classList.contains('busy'), own.length + 1);
  for (const [i, { name }] of own.entries()) {
    await back.locator(`[data-show="${i}"]`).click();
    await back.locator('.sheet canvas').first().waitFor();
    await back.waitForTimeout(250);
    // dieselbe Nummer in mehreren Testdateien ist Absicht
    const found = (await back.locator('.verdict li').allTextContents()).filter((x) => !/liegt schon vor|Steuerschuld geht auf Sie über/.test(x));
    assert.deepEqual(found, [], name);
    await back.locator('.sheet').screenshot({ path: `shots/pdf/${name.replace('.pdf', '.png')}` });
  }
  assert.deepEqual(outside, []);
  console.log(`✓ Schreiben: Lücken, Summen, ZUGFeRD, XRechnung, Vorlage; ${own.length} eigene PDFs bestehen die Prüfung`);

  // ---------- Nachschlagen und Fristen ----------
  const l = await visit(1200, 800, { bypassCSP: false }, 'fehler/');
  await l.getByLabel('Nummer oder Stichwort').fill('steuernummer');
  assert.ok((await l.locator('.rules li:visible').count()) < 20);
  await l.getByLabel('Nummer oder Stichwort').fill('br-de-15');
  await l.getByRole('link', { name: 'BR-DE-15', exact: true }).click();
  await l.getByRole('heading', { name: 'BR-DE-15' }).waitFor();
  const q = await visit(1200, 800, { bypassCSP: false }, 'ab-2027/');
  await q.getByLabel('Auch an Firmen').check();
  await q.getByLabel('Nein').check();
  await q.getByLabel('Höchstens 800.000').check();
  await q.getByRole('heading', { name: 'Ab 1. Januar 2028.' }).waitFor();
  await q.getByLabel('Ja', { exact: true }).check();
  await q.getByRole('heading', { name: 'Gar nicht, solange' }).waitFor();
  const r = await visit(1200, 800, { bypassCSP: false }, 'leitweg-id/');
  for (const [id, text] of [['04011000-1234512345-06', 'Empfänger in Bremen.'], ['04011000-1234512345-07', 'Die Prüfziffer passt nicht.'], ['abc', 'So ist keine Leitweg-ID aufgebaut.']]) { await r.getByLabel('Leitweg-ID').fill(id); await r.getByText(text).waitFor(); }
  // Prüfen auf einer Unterseite, danach ohne Internet
  const o = await visit(1200, 800, { bypassCSP: false }, 'xrechnung-oeffnen/');
  await o.getByRole('button', { name: 'eine XRechnung' }).click();
  await o.getByRole('heading', { name: 'Kurz ansehen, dann buchen' }).waitFor();
  assert.equal(await o.getByRole('link', { name: 'BR-DE-15' }).getAttribute('href'), `${base}fehler/br-de-15/`);
  await o.goto(base);
  await o.getByRole('button', { name: 'ohne Internet ablegen' }).click();
  await o.getByText('Fertig. Prüfen und Schreiben gehen jetzt auch ohne Internet.').waitFor();
  await o.context().setOffline(true);
  await o.reload();
  await o.getByRole('button', { name: 'eine richtige' }).click();
  await o.getByRole('heading', { name: 'In Ordnung' }).waitFor();
  assert.match(await o.locator('.verdict').textContent(), /Geprüft nach: amtliches Schema, EN 16931/);
  await load(o, 'Prüfbericht speichern');
  await o.goto(`${base}schreiben/`);
  await o.getByRole('heading', { name: 'E-Rechnung schreiben' }).waitFor();
  await o.context().setOffline(false);
  await o.goto(base);
  await o.getByRole('button', { name: 'Abgelegte Seite wieder löschen' }).click();
  await o.getByText('Gelöscht.').waitFor();
  assert.deepEqual(await o.evaluate(async () => [(await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length]), [0, 0]);
  console.log('✓ Leitweg-ID, Unterseite, Nutzung ohne Internet');
  // jeder interne Verweis muss ankommen
  const dead = new Set();
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.html') ? [`${d}/${e.name}`] : []));
  for (const file of walk('dist')) for (const [, href] of fs.readFileSync(file, 'utf8').matchAll(/(?:href|src)="([^"#]+)"/g)) {
    if (/^(https?|mailto):/.test(href)) continue;
    const to = href.startsWith('/') ? path.join('dist', href) : path.join(path.dirname(file), href);
    if (!fs.existsSync(/[\\/]$/.test(to) || href === '..' ? path.join(to, 'index.html') : to)) dead.add(`${file} → ${href}`);
  }
  assert.deepEqual([...dead], [], 'tote Verweise');
  for (const [at, name] of [['schreiben/', 'schreiben'], ['fehler/', 'lexikon'], ['fehler/br-de-15/', 'fehlerseite'], ['ab-2027/', 'fristen'], ['handwerk/', 'handwerk'], ['xrechnung-oeffnen/', 'oeffnen'], ['leitweg-id/', 'leitweg'], ['datenschutz/', 'datenschutz'], ['lizenzen/', 'lizenzen']])
    for (const [size, o] of [[[1280, 900], {}], [[360, 740], { isMobile: true, hasTouch: true }]]) { const v = await visit(...size, o, at); await look(v, `${name}-${size[0]}`); await v.context().close(); }
  console.log('✓ Fehlerlexikon, Fristen, alle internen Verweise');

  const c = await visit(1200, 800);
  await look(c, 'pruef-start');
  for (const n of ['eine richtige', 'eine falsch gerechnete', 'eine gefälschte']) { await c.getByRole('button', { name: n }).click(); await c.locator('.book tr', { has: c.locator('[aria-current]') }).count(); await c.waitForTimeout(900); await look(c, `pruef-${n.split(' ')[1]}`); }
  const phone = await visit(360, 740, { isMobile: true, hasTouch: true });
  await phone.getByRole('button', { name: 'eine gefälschte' }).tap();
  await phone.waitForTimeout(900);
  await look(phone, 'telefon');
  console.log('✓ Barrierefreiheit und Telefon');
} finally {
  await browser.close();
  server.close();
}
// zwei Meldungen von pdf.js zur absichtlich kaputten Datei zählen nicht
const real = [...new Set(problems)].filter((x) => !/Indexing all PDF objects|^Konsole: \w{1,3}$/.test(x));
console.log(real.length ? `\nAuffällig:\n${real.join('\n')}` : '\nKeine Auffälligkeiten.');
