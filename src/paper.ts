/** Zeichnet die Rechnung als PDF und bettet die Daten ein: ZUGFeRD */
import { AFRelationship } from 'pdf-lib';
import { day, spaced } from './check.ts';
import { giro } from './giro.ts';
import { euro, german, KINDS, mime, num, remarks, totals, UNITS, type Draft } from './make.ts';
import { glyphs, LEFT, RIGHT, Sheet, type Fonts, type Style } from './sheet.ts';

/** Zeichen, die die Schrift nicht kennt (Emojis, Chinesisch): im PDF stünde dort nur ein Ersatzzeichen */
export function unknown(d: Draft, font: Uint8Array) {
  const f = glyphs(font);
  const all = [d.number, d.note, d.fixes, d.order, d.contract, ...Object.values(d.seller), ...Object.values(d.buyer), ...d.items.map((i) => i.name), ...d.paid.map((p) => p.number), ...d.files.map((x) => x.name)].join('');
  return [...new Set(all)].filter((c) => c.trim() && !f.hasGlyphForCodePoint(c.codePointAt(0)!));
}

export async function paper(d: Draft, xml: string, fonts: Fonts, now = new Date()) {
  const t = totals(d);
  const { seller: s, buyer: b } = d;
  const iban = spaced(s.iban.replace(/\s/g, '').toUpperCase());
  const foot = [[s.name, s.street, `${s.zip} ${s.city}`], [s.taxNo && `Steuernummer ${s.taxNo}`, s.vatId && `USt-IdNr. ${s.vatId.replace(/\s/g, '').toUpperCase()}`, `IBAN ${iban}`, s.holder && `Kontoinhaber ${s.holder}`], [s.person, s.phone, s.mail]].map((c) => c.map((x) => x.trim()).filter(Boolean));
  const p = await Sheet.open(fonts, (p) => {
    p.line(765);
    foot.forEach((col, i) => col.forEach((r, n) => p.put(p.wrap(r, 150, { size: 8 })[0], LEFT + i * 165, 779 + n * 11, { size: 8, soft: true })));
    p.y = 64;
  });
  const cols = d.mode === 'normal' ? [RIGHT, 478, 446, 372] : [RIGHT, 460, 446, 385];
  const header = () => {
    p.put('Bezeichnung', LEFT, p.y, { b: true });
    for (const [i, name] of [[3, 'Menge'], [2, 'Einzelpreis'], ...(d.mode === 'normal' ? [[1, 'USt.']] : []), [0, 'Summe']] as [number, string][]) p.put(name, cols[i], p.y, { b: true, right: true });
    p.line(p.y + 6);
    p.y += 21;
  };

  p.block(p.wrap(s.name, 300, { size: 17, b: true }), LEFT, { size: 17, b: true }, 20);
  p.put(`${s.street}, ${s.zip} ${s.city}`, LEFT, p.y - 2, { soft: true });
  // Anschriftfeld für Fensterumschläge nach DIN 5008, Form B
  p.put(p.wrap(`${s.name}, ${s.street}, ${s.zip} ${s.city}`, 235, { size: 6.5 })[0], LEFT, 140, { size: 6.5, soft: true });
  p.y = 156;
  p.block([...p.wrap(b.name, 230), b.street, `${b.zip} ${b.city}`]);
  const facts: [string, string][] = [['Rechnungsnummer', d.number], ['Rechnungsdatum', day(d.date)], d.to && d.to !== d.from ? ['Leistungszeitraum', `${day(d.from)} bis ${day(d.to)}`] : ['Liefer-/Leistungsdatum', day(d.from)], ['Zahlbar bis', day(d.due)], ['Ihre Referenz', b.ref], ['Ihre Bestellung', d.order], ['Vertrag', d.contract], ['Ihre USt-IdNr.', b.vatId.replace(/\s/g, '').toUpperCase()]];
  let top = 156;
  for (const [k, v] of facts.filter(([, v]) => v.trim())) for (const [i, part] of p.wrap(v, 120).entries()) { if (!i) p.put(k, 320, top, { soft: true }); p.put(part, RIGHT, top, { right: true }); top += 14; }
  p.y = Math.max(p.y, top, 236) + 26;
  p.put(KINDS[d.kind][1], LEFT, p.y, { size: 20, b: true });
  p.y += 20;
  if (d.kind === 'fix') p.text(`Diese Rechnung berichtigt die Rechnung ${d.fixes}${d.fixesDate ? ` vom ${day(d.fixesDate)}` : ''}.`);
  p.y += 14;
  header();
  d.items.forEach((i, n) => {
    const name = p.wrap(i.name, cols[3] - LEFT - 78);
    if (p.room(name.length * 13 + 6)) header();
    const first = p.y;
    p.block(name);
    p.put(i.unit === 'LS' && num(i.qty) === 10_000n ? 'pauschal' : `${german(num(i.qty)!)} ${UNITS.find(([c]) => c === i.unit)?.[1] ?? ''}`, cols[3], first, { right: true });
    const price = num(i.price)!;
    p.put(price % 100n ? `${german(price)} €` : euro(price / 100n), cols[2], first, { right: true });
    if (d.mode === 'normal') p.put(`${i.rate} %`, cols[1], first, { right: true });
    p.put(euro(t.lines[n]), cols[0], first, { right: true });
    p.y += 5;
  });

  type Sum = [label: string, value: string, bold?: boolean, below?: string];
  const sums: Sum[] = [];
  if (t.discount) sums.push(['Summe der Positionen', euro(t.sum)], [`Rabatt ${german(t.percent)} %`, euro(-t.discount)]);
  sums.push(['Nettobetrag', euro(t.net)]);
  if (d.mode === 'normal') for (const r of t.rates) sums.push([`Umsatzsteuer ${r.rate} % auf ${euro(r.base)}`, euro(r.tax)]);
  sums.push(['Rechnungsbetrag', euro(t.gross), true]);
  t.paid.forEach((x, i) => sums.push([`Abschlag ${d.paid[i].number.trim()} vom ${day(d.paid[i].date)}`, euro(-x.gross), false, d.mode === 'normal' ? `netto ${euro(x.net)}, Umsatzsteuer ${euro(x.tax)}` : '']));
  if (t.prepaid && !t.paid.length) sums.push(['Schon gezahlt', euro(-t.prepaid)]);
  if (t.prepaid) sums.push(['Noch zu zahlen', euro(t.due), true, t.paid.length && d.mode === 'normal' ? `netto ${euro(t.rest.net)}, Umsatzsteuer ${euro(t.rest.tax)}` : '']);
  p.room(Math.min(sums.length, 12) * 17 + 24);
  p.line(p.y - 8);
  p.y += 8;
  for (const [k, v, bold, below] of sums) {
    const o: Style = { b: bold, size: bold ? 11 : 9.5 };
    p.room(28);
    const at = p.y;
    p.block(p.wrap(k, 170, o), 300, o, 13);
    p.put(v, RIGHT, at, { ...o, right: true });
    if (below) p.block([below], 300, { size: 8, soft: true }, 11);
    p.y += bold ? 6 : 3;
  }
  p.y += 12;
  const r = remarks(d);
  for (const n of [...t.rates.flatMap((x) => (x.reason ? [`${x.reason}.`] : [])), r.part, d.note, r.prepaid, r.files, r.ist && `${r.ist}.`].filter((n) => n.trim())) { p.text(n); p.y += 7; }
  if (t.due < 0n) { p.room(13); p.put(`Wir erstatten Ihnen ${euro(-t.due)}.`, LEFT, p.y, { b: true }); }
  if (t.due > 0n) {
    p.room(100);
    const payee = s.holder.trim() || s.name;
    const qr = giro({ name: payee, iban: s.iban, amount: Number(t.due), ref: d.number });
    const n = qr.getModuleCount();
    const cell = 82 / n;
    for (let row = 0; row < n; row++) for (let c = 0; c < n; c++) if (qr.isDark(row, c)) p.dot(LEFT + c * cell, p.y - 8 + row * cell, cell);
    p.y += 8;
    p.block([`Bitte überweisen Sie ${euro(t.due)} bis ${day(d.due)}.`], LEFT + 100, { b: true }, 14);
    p.block([`IBAN ${iban}`, `Empfänger ${p.wrap(payee, 280)[0]}`, `Verwendungszweck ${d.number}`], LEFT + 100, {}, 14);
    p.block(['Oder den Code mit der Banking-App scannen.'], LEFT + 100, { soft: true }, 14);
  }
  p.each((n, of) => { if (of > 1) p.put(`${d.number}, Seite ${n} von ${of}`, RIGHT, 40, { size: 8, right: true, soft: true }); });

  const dates = { creationDate: now, modificationDate: now };
  await p.doc.attach(new TextEncoder().encode(xml), 'factur-x.xml', { mimeType: 'text/xml', description: 'Rechnungsdaten nach EN 16931', afRelationship: AFRelationship.Alternative, ...dates });
  // Die Anlagen stecken schon in den Daten. Wer nur das PDF öffnet, soll sie auch finden.
  for (const f of d.files) await p.doc.attach(f.bytes, f.name, { mimeType: mime(f.name), description: 'Anlage zur Rechnung', afRelationship: AFRelationship.Supplement, ...dates });
  return p.finish(`${KINDS[d.kind][1]} ${d.number}`, s.name, now, FACTURX);
}

const FIELDS = [['DocumentFileName', 'Name der eingebetteten Datei'], ['DocumentType', 'Art des Dokuments'], ['Version', 'Fassung von ZUGFeRD/Factur-X'], ['ConformanceLevel', 'Profil']];
const FACTURX = `<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>${FIELDS.map(([name, text]) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${name}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${text}</pdfaProperty:description></rdf:li>`).join('')}</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
`;
