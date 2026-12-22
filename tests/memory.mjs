// Merkbuch, E-Mails, Archive und das Paket für den Steuerberater im echten Browser: node tests/memory.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as CFB from 'cfb';
import { strFromU8, unzipSync, zipSync } from 'fflate';
import { cii, iban, mail, pdf, ubl, vatId } from '../samples.ts';
import { base, browser, close, look, outside, problems, visit } from './browser.mjs';

const EN = 'urn:cen.eu:en16931:2017';
const shop = {
  number: 'M-1', date: '2026-12-01', due: '2026-12-31', delivery: '2026-11-30', profile: EN, iban: iban('4711001234'), vatId: vatId('99887766'), seller: 'Müller & Söhne GmbH', street: 'Weg 1', city: '12345 Musterstadt', mail: 'rechnung@mueller-soehne.example', rate: 19,
  items: [{ name: 'Flachdichtung DN 50', qty: 40, unit: 'H87', price: 3.75 }],
};
const other = iban('99000111');
const file = (name, content) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) });
const send = (from, files, head = '') => mail({ from, subject: 'Rechnung für Müller', date: 'Tue, 01 Dec 2026 08:00:00 +0100', text: 'Guten Tag', head, files });
/** Öffnet Dateien und wartet, bis alle geprüft sind */
async function add(p, ...files) {
  await p.locator('#files').setInputFiles(files);
  await p.waitForFunction(() => document.querySelector('#files').value === '' && !document.body.classList.contains('busy') && document.querySelector('#verdict'));
}
const verdict = (p) => p.locator('#verdict').textContent();
const findings = (p) => p.locator('.verdict li p:first-child').allTextContents();
const bank = async (p) => (await p.locator('.bank').count() ? p.locator('.bank').textContent() : '');
const download = async (p, name) => { const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name }).click()]); return { name: d.suggestedFilename(), bytes: fs.readFileSync(await d.path()) }; };

try {
  // ---------- Beispiele zeigen das Merkbuch, ohne etwas zu speichern ----------
  const p = await visit(1440, 900);
  await p.getByRole('button', { name: 'eine richtige' }).click();
  await p.locator('.bank').waitFor();
  assert.equal(await bank(p), 'Bekannte Bankverbindung, dieselbe wie in 3 früheren Rechnungen seit 02.09.2026.');
  await p.getByRole('button', { name: 'eine abgefangene E-Mail' }).click();
  await p.getByText('TB-2026-0127').first().waitFor();
  assert.equal(await verdict(p), 'Erst klären, dann bezahlen');
  assert.deepEqual((await findings(p)).map((x) => x.slice(0, 32)), ['Andere Bankverbindung als bisher', 'Die E-Mail kam von rechnung@teil']);
  assert.equal(await p.locator('.qr, .reply').count(), 0, 'kein Zahlcode, keine Nachricht an den Fälscher');
  assert.ok(await p.locator('#memory').isHidden(), 'Beispiele bieten kein Merkbuch an');
  await p.waitForTimeout(500);
  await look(p, 'abgefangen');
  await p.locator('[data-sure=iban]').click();
  assert.deepEqual((await findings(p)).map((x) => x.slice(0, 32)), ['Die E-Mail kam von rechnung@teil']);
  await p.locator('[data-sure=sender]').click();
  assert.equal(await verdict(p), 'In Ordnung');
  assert.match(await bank(p), /^Bankverbindung am \d\d\.\d\d\.\d{4} nach einem Rückruf bestätigt\.$/);
  assert.equal(await p.evaluate(() => localStorage.length), 0, 'nichts gespeichert');

  // ---------- Ohne Merkbuch: Vergleich innerhalb der offenen Liste ----------
  await add(p, file('a.xml', cii(shop)), file('b.xml', ubl({ ...shop, number: 'M-2', date: '2026-12-02', seller: 'Mueller und Soehne', vatId: '', iban: other })));
  assert.equal(await p.locator('.book tbody tr').count(), 2, 'Beispiele sind weg, sobald echte Rechnungen da sind');
  for (const i of [0, 1]) {
    await p.locator(`[data-show="${i}"]`).click();
    assert.ok((await findings(p)).some((x) => x.startsWith('Zwei Bankverbindungen für denselben Lieferanten')), `beide markiert: ${i}`);
  }

  // ---------- Einschalten, neu laden, wiedererkennen ----------
  const c = await visit(1440, 900);
  await add(c, file('m1.xml', cii(shop)));
  assert.equal(await verdict(c), 'In Ordnung');
  await c.getByRole('button', { name: 'Merkbuch einschalten' }).click();
  await c.getByText('Lieferanten: 1, Rechnungen: 1').waitFor();
  assert.match(await bank(c), /noch keine andere Rechnung im Merkbuch/);
  await c.reload();
  await c.getByText('Lieferanten: 1, Rechnungen: 1').waitFor();
  await add(c, file('m2.xml', ubl({ ...shop, number: 'M-2', date: '2026-12-08' })));
  assert.equal(await verdict(c), 'In Ordnung');
  assert.equal(await bank(c), 'Bekannte Bankverbindung, dieselbe wie in der Rechnung vom 01.12.2026.');
  // dieselbe Datei an einem anderen Tag: nur ein Hinweis, der Zahlcode bleibt
  await c.reload();
  await add(c, file('kopie.xml', cii(shop)));
  assert.match((await findings(c))[0], /^Diese Datei haben Sie am \d\d\.\d\d\.\d{4} schon einmal geprüft/);
  assert.equal(await c.locator('.qr').count(), 1);
  // gleiche Nummer, anderer Inhalt
  await add(c, file('anders.xml', cii({ ...shop, date: '2026-12-03' })));
  assert.equal(await verdict(c), 'Erst klären, dann bezahlen');
  assert.match((await findings(c))[0], /^Rechnung M-1 liegt schon vor \(kopie\.xml\)/);
  await c.reload();
  await add(c, file('anders.xml', cii({ ...shop, date: '2026-12-04' })));
  assert.match((await findings(c))[0], /^Rechnung M-1 war am \d\d\.\d\d\.\d{4} schon hier/);
  // gleiche Summe, gleicher Tag, andere Nummer
  await add(c, file('m3.xml', cii({ ...shop, number: 'M-3', date: '2026-12-08' })));
  assert.match((await findings(c))[0], /^Rechnung M-2 hat dasselbe Datum und denselben Betrag/);
  // fehlerhaft, dann berichtigt
  await add(c, file('m4.xml', cii({ ...shop, number: 'M-4', date: '2026-12-09', tax: 1 })), file('m4-neu.xml', cii({ ...shop, number: 'M-4', date: '2026-12-09' })));
  await c.locator('[data-show]').last().click();
  assert.match((await findings(c))[0], /^Rechnung M-4 liegt schon vor \(m4\.xml\), dort mit Fehlern/);
  assert.equal(await verdict(c), 'Kurz ansehen, dann buchen');

  // ---------- Neue IBAN: Alarm, bis jemand angerufen hat ----------
  await c.reload();
  const changed = { ...shop, number: 'M-10', date: '2026-12-10', iban: other };
  await add(c, file('m10.xml', cii(changed)));
  assert.match((await findings(c))[0], /^Andere Bankverbindung als bisher: In früheren Rechnungen stand DE.* hier steht DE.*Rufen Sie den Lieferanten an/);
  await c.reload();
  await add(c, file('m11.xml', cii({ ...changed, number: 'M-11', date: '2026-12-11' })));
  assert.match((await findings(c))[0], /^Andere Bankverbindung/, 'die zweite Fälschung macht die IBAN nicht bekannt');
  await c.getByRole('button', { name: 'Ich habe angerufen, das stimmt' }).click();
  assert.equal(await verdict(c), 'In Ordnung');
  const report = await download(c, 'Prüfbericht speichern');
  fs.mkdirSync('shots/berichte', { recursive: true });
  fs.writeFileSync('shots/berichte/bestaetigt.pdf', report.bytes);
  await c.reload();
  await add(c, file('m12.xml', cii({ ...changed, number: 'M-12', date: '2026-12-12' })));
  assert.match(await bank(c), /^Bekannte Bankverbindung/);
  // gewöhnliches PDF ohne Rechnungsdaten: die IBAN fällt trotzdem auf, auch eine ausländische
  const LT = 'LT121000011101001000';
  await add(c, file('papier.pdf', await pdf({ ...shop, number: 'M-20', iban: LT }, null)));
  assert.equal(await verdict(c), 'Erst klären, dann bezahlen');
  assert.match((await findings(c))[0], /hier steht LT12 1000 0111 0100 1000/);
  await add(c, file('papier2.pdf', await pdf({ ...shop, number: 'M-21' }, null)));
  assert.equal(await verdict(c), 'Keine E-Rechnung');
  assert.match(await bank(c), /^Bekannte Bankverbindung/);
  // mehrere Konten im Fuß: nur ein Hinweis, und keins davon gilt danach von allein als bekannt
  await add(c, file('papier3.pdf', await pdf({ ...shop, number: 'M-22', items: [{ name: `Konto ${iban('7788')}`, qty: 1, unit: 'H87', price: 12 }] }, null)));
  assert.match((await findings(c)).join(), /neben der bekannten Bankverbindung auch andere: DE\d\d 0000 0000 0000 0077 88/);
  // neuer Lieferant mit Konto im Ausland
  await add(c, file('neu.xml', cii({ ...shop, seller: 'Glaserei Weiß', vatId: vatId('99112233'), number: 'G-1', iban: LT })));
  assert.match((await findings(c))[0], /anderen Land als der Lieferant: Litauen, Lieferant Deutschland/);

  // ---------- E-Mails: Absender ----------
  const inside = (o) => [{ name: 'Rechnung Müller.xml', mime: 'text/xml', bytes: Buffer.from(cii({ ...shop, ...o })) }];
  await add(c, file('gut.eml', send('Müller <rechnung@mueller-soehne.example>', inside({ number: 'M-30', date: '2026-12-13' }))));
  assert.equal(await verdict(c), 'In Ordnung');
  assert.match(await c.locator('.verdict').textContent(), /Aus der E-Mail von rechnung@mueller-soehne\.example/);
  await add(c, file('fast.eml', send('rechnung@mueller-soehnne.example', inside({ number: 'M-31', date: '2026-12-14' }))));
  assert.match((await findings(c))[0], /sieht fast so aus wie mueller-soehne\.example/);
  await add(c, file('fremd.eml', send('billing@rechnungsdienst.example', inside({ number: 'M-32', date: '2026-12-15' }), 'Authentication-Results: mx.kolbe.example; spf=pass; dmarc=fail header.from=x\r\nReply-To: chef@ganz-woanders.example\r\n')));
  assert.deepEqual((await findings(c)).map((x) => x.slice(0, 30)), ['Bisher kamen Rechnungen dieses', 'Antworten auf die E-Mail gehen', 'Ihr Mailserver konnte nicht be']);
  await add(c, file('intern.eml', send('jana@werkstatt-kolbe.example', [{ name: 'r.xml', mime: 'text/xml', bytes: Buffer.from(ubl({ ...shop, number: 'M-33', date: '2026-12-16', profile: 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0' }).replace('</cac:AccountingCustomerParty>', '</cac:AccountingCustomerParty>').replace('</cac:Party></cac:AccountingCustomerParty>', '<cac:Contact><cbc:ElectronicMail>rechnung@werkstatt-kolbe.example</cbc:ElectronicMail></cac:Contact></cac:Party></cac:AccountingCustomerParty>')) }])));
  assert.ok(!(await findings(c)).some((x) => /Bisher kamen|sieht fast/.test(x)), 'weitergeleitet aus dem eigenen Haus');
  await add(c, file('ohne.eml', send('x@y.example', [{ name: 'logo.png', mime: 'image/png', bytes: Buffer.from('89504e47', 'hex') }])));
  assert.match((await findings(c))[0], /^An dieser E-Mail hängt keine PDF- oder XML-Datei/);

  // Outlook: .msg mit einem fremden Programm geschrieben, damit sich nicht zwei eigene Irrtümer aufheben
  const wide = (s) => Buffer.from(s, 'utf16le');
  const box = CFB.utils.cfb_new();
  const put = (name, content) => CFB.utils.cfb_add(box, `/${name}`, content);
  put('__properties_version1.0', Buffer.alloc(32));
  put('__substg1.0_0C1F001F', wide('/O=EXCHANGE/CN=X'));
  put('__substg1.0_007D001F', wide('From: rechnung@mueller-soehnne.example\r\nReply-To: a@b.example\r\n'));
  put('__attach_version1.0_#00000000/__properties_version1.0', Buffer.alloc(8));
  put('__attach_version1.0_#00000000/__substg1.0_3707001F', wide('Größe M-40.xml'));
  put('__attach_version1.0_#00000000/__substg1.0_37010102', Buffer.from(cii({ ...shop, number: 'M-40', date: '2026-12-17' })));
  put('__attach_version1.0_#00000001/__substg1.0_3704001F', wide('bild.png'));
  put('__attach_version1.0_#00000001/__substg1.0_37010102', Buffer.from('89504e470000', 'hex'));
  await add(c, file('outlook.msg', CFB.write(box, { type: 'buffer' })));
  assert.match(await c.locator('.verdict').textContent(), /M-40.*sieht fast so aus wie mueller-soehne\.example.*Aus der E-Mail von rechnung@mueller-soehnne\.example/s);
  const old = CFB.utils.cfb_new();
  CFB.utils.cfb_add(old, '/WordDocument', Buffer.from('alt'));
  await add(c, file('brief.doc', CFB.write(old, { type: 'buffer' })));
  assert.match((await findings(c))[0], /alten Office-Programm/);

  // ---------- Archive, zusammengehörende Dateien, Einfügen ----------
  const z = await visit(1440, 900);
  const xr = 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0';
  const pair = { ...shop, profile: xr, number: 'P-77', date: '2026-12-05' };
  const zip = zipSync({
    'Rechnungen/2026/M-50.xml': Buffer.from(cii({ ...shop, number: 'M-50' })), '__MACOSX/._M-50.xml': Buffer.from('x'), 'liesmich.txt': Buffer.from('Text'),
    'mail.eml': Buffer.from(send('rechnung@mueller-soehne.example', [{ name: 'xrechnung.xml', mime: 'application/xml', bytes: Buffer.from(ubl(pair)) }, { name: 'Ansicht.pdf', mime: 'application/pdf', bytes: await pdf({ ...pair, tax: 30 }, null) }])),
    'innen.zip': zipSync({ 'a.dat': Buffer.from(cii({ ...shop, number: 'M-51', date: '2026-12-06' })) }),
  });
  await add(z, file('dezember.zip', zip));
  assert.deepEqual((await z.locator('.book tbody td:nth-child(3)').allTextContents()).sort(), ['M-50', 'M-51', 'P-77']);
  await z.locator('.book tr', { hasText: 'P-77' }).getByRole('button').click();
  assert.match(await z.locator('.verdict').textContent(), /Im PDF steht 30,00.*in den Daten 28,50.*Das PDF lag als eigene Datei dabei: Ansicht\.pdf/s);
  await z.locator('.sheet canvas').waitFor();
  await add(z, file('kaputt.zip', Buffer.from('PK\x03\x04kaputt')));
  assert.match((await findings(z))[0], /^Das Archiv lässt sich nicht öffnen/);
  await add(z, file('foto.jpg', Buffer.from('ffd8ffe000', 'hex')));
  assert.match((await findings(z))[0], /^Diese Dateiart enthält keine Rechnungsdaten/);
  const paste = (text) => z.evaluate((s) => { const d = new DataTransfer(); d.setData('text/plain', s); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d })); }, text);
  await paste(cii({ ...shop, number: 'M-60', date: '2026-12-07' }).replace('UTF-8', 'ISO-8859-1'));
  await z.locator('.book tr', { hasText: 'M-60' }).waitFor();
  assert.match(await z.locator('.book tr', { hasText: 'M-60' }).textContent(), /Müller & Söhne/);

  // ---------- Paket für den Steuerberater ----------
  const packed = await download(z, 'Paket für den Steuerberater');
  assert.match(packed.name, /^Rechnungen \d{4}-\d\d-\d\d\.zip$/);
  const files = unzipSync(packed.bytes);
  assert.deepEqual(Object.keys(files).sort(), ['Eingangsliste.csv', 'Keine E-Rechnung/foto.jpg', 'Keine E-Rechnung/kaputt.zip', 'Prüfbericht.pdf', 'Rechnungen/2026-12-01 Müller - Söhne GmbH M-50.xml', 'Rechnungen/2026-12-06 Müller - Söhne GmbH M-51.dat', 'Rechnungen/2026-12-07 Müller - Söhne GmbH M-60.xml', 'Zu klären/2026-12-05 Müller - Söhne GmbH P-77.pdf', 'Zu klären/2026-12-05 Müller - Söhne GmbH P-77.xml']);
  assert.equal(strFromU8(files['Rechnungen/2026-12-01 Müller - Söhne GmbH M-50.xml']), cii({ ...shop, number: 'M-50' }), 'Original unverändert');
  const table = strFromU8(files['Eingangsliste.csv']);
  assert.ok(table.includes('"Rechnungen/2026-12-01 Müller - Söhne GmbH M-50.xml"') && table.includes('"Zu klären/2026-12-05 Müller - Söhne GmbH P-77.pdf"'), table);
  fs.writeFileSync('shots/berichte/paket.pdf', files['Prüfbericht.pdf']);

  // ---------- Merkbuch sichern, vergessen, einlesen, löschen ----------
  const saved = await download(c, 'Als Datei sichern');
  assert.match(saved.name, /^merkbuch-\d{4}-\d\d-\d\d\.json$/);
  await c.getByText('Lieferanten ansehen').click();
  await c.locator('#memory').scrollIntoViewIfNeeded();
  await look(c, 'merkbuch');
  const before = await c.locator('#memory tbody tr').count();
  await c.getByRole('button', { name: 'Glaserei Weiß vergessen' }).click();
  assert.equal(await c.locator('#memory tbody tr').count(), before - 1);
  assert.ok(!(await c.evaluate(() => localStorage.getItem('rechnung-merkbuch'))).includes('Glaserei'), 'auch aus der offenen Liste nicht wieder aufgenommen');
  c.on('dialog', (d) => d.accept());
  await c.getByRole('button', { name: 'Ausschalten und alles löschen' }).click();
  assert.equal(await c.evaluate(() => localStorage.length), 0);
  await c.locator('#keep-load').setInputFiles(file('falsch.json', '{"a":1}'));
  await c.getByText('Diese Datei ist keine Sicherung des Merkbuchs.').waitFor();
  await c.reload();
  await add(c, file('m70.xml', cii({ ...shop, number: 'M-70', date: '2026-12-20', iban: iban('55') })));
  assert.equal(await verdict(c), 'In Ordnung', 'ohne Merkbuch kein Verdacht');
  await c.locator('#keep-load').setInputFiles(file(saved.name, saved.bytes));
  await c.getByText('Andere Bankverbindung als bisher').waitFor();
  // zweites Fenster: was dort dazukommt, bleibt erhalten
  const twin = await c.context().newPage();
  await twin.goto(base);
  await add(twin, file('m80.xml', cii({ ...shop, number: 'M-80', date: '2026-12-21' })));
  await add(c, file('m81.xml', cii({ ...shop, number: 'M-81', date: '2026-12-22' })));
  const kept = JSON.parse(await c.evaluate(() => localStorage.getItem('rechnung-merkbuch'))).bills.map((b) => b.number);
  assert.ok(['M-80', 'M-81', 'M-70'].every((n) => kept.includes(n)), String(kept));

  // ---------- Telefon ----------
  const phone = await visit(360, 740, { isMobile: true, hasTouch: true });
  await phone.getByRole('button', { name: 'eine abgefangene E-Mail' }).tap();
  await phone.locator('.sheet canvas').waitFor();
  await phone.waitForTimeout(500);
  await look(phone, 'abgefangen-telefon');
  assert.deepEqual(outside, [], 'nichts verlässt den Rechner');
  console.log('✓ Merkbuch, E-Mails, Archive, Paket für den Steuerberater');
} finally {
  await close();
}
// Meldungen zu absichtlich kaputten Dateien zählen nicht
const real = [...new Set(problems)].filter((x) => !/^Konsole: (f\d|FlateError|Error: invalid|\w{1,3}$|.*invalid zip data|.*unexpected EOF)/i.test(x));
if (process.env.ALLES) console.log([...new Set(problems)]);
console.log(real.length ? `\nAuffällig:\n${real.join('\n')}` : 'Keine Auffälligkeiten.');
if (real.length) process.exitCode = 1;
