/** Zeichnet die Rechnung als PDF und bettet die Daten ein: ZUGFeRD, aufgebaut nach PDF/A-3 (Schriften eingebettet, Farbprofil, XMP). */
import fontkit from '@pdf-lib/fontkit';
import { AFRelationship, PDFDocument, PDFHexString, PDFName, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { day, spaced } from './check.ts';
import { giro } from './giro.ts';
import { euro, german, num, totals, UNITS, type Draft } from './make.ts';

const PRODUCER = 'rechnung.balabanets.uk';
const [INK, SOFT, RULE] = [rgb(0.125, 0.188, 0.239), rgb(0.29, 0.357, 0.408), rgb(0.66, 0.71, 0.75)];
const [W, H, LEFT, RIGHT] = [595.28, 841.89, 62, 540];

/** Zeichen, die die Schrift nicht kennt (Emojis, Chinesisch): im PDF stünde dort ein leeres Kästchen */
export function unknown(d: Draft, font: Uint8Array) {
  const f = fontkit.create(font as never) as unknown as { hasGlyphForCodePoint(n: number): boolean };
  const all = [d.number, d.note, d.fixes, ...Object.values(d.seller), ...Object.values(d.buyer), ...d.items.map((i) => i.name)].join('');
  return [...new Set(all)].filter((c) => c.trim() && !f.hasGlyphForCodePoint(c.codePointAt(0)!));
}

export async function paper(d: Draft, xml: string, fonts: { regular: Uint8Array; bold: Uint8Array }, now = new Date()) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fonts.regular, { subset: true });
  const bold = await doc.embedFont(fonts.bold, { subset: true });
  const t = totals(d);
  let page: PDFPage;
  let y = 0;
  type Style = { size?: number; b?: boolean; right?: boolean; soft?: boolean };
  const face = (o: Style): [PDFFont, number] => [o.b ? bold : font, o.size ?? 9.5];
  const put = (s: string, x: number, top: number, o: Style = {}) => {
    const [f, size] = face(o);
    if (s) page.drawText(s, { x: o.right ? x - f.widthOfTextAtSize(s, size) : x, y: H - top, size, font: f, color: o.soft ? SOFT : INK });
  };
  /** Bricht um, notfalls mitten im Wort */
  const wrap = (s: string, width: number, o: Style = {}) => {
    const [f, size] = face(o);
    const fits = (x: string) => f.widthOfTextAtSize(x, size) <= width;
    return s.trim().replace(/\t/g, ' ').split(/\r?\n/).flatMap((para) => {
      const out = [''];
      for (let word of para.split(/ +/)) {
        const joined = out.at(-1) ? `${out.at(-1)} ${word}` : word;
        if (fits(joined)) { out[out.length - 1] = joined; continue; }
        if (out.at(-1)) out.push('');
        while (!fits(word)) { let n = word.length; while (n > 1 && !fits(word.slice(0, n))) n--; out[out.length - 1] = word.slice(0, n); word = word.slice(n); out.push(''); }
        out[out.length - 1] = word;
      }
      return out;
    });
  };
  const block = (rows: string[], x: number, o: Style = {}, step = 13) => rows.forEach((r) => { put(r, x, y, o); y += step; });
  const line = (top: number, thick = 0.6) => page.drawLine({ start: { x: LEFT, y: H - top }, end: { x: RIGHT, y: H - top }, thickness: thick, color: RULE });
  const { seller: s, buyer: b } = d;
  const iban = spaced(s.iban.replace(/\s/g, '').toUpperCase());
  const foot = [[s.name, s.street, `${s.zip} ${s.city}`], [s.taxNo && `Steuernummer ${s.taxNo}`, s.vatId && `USt-IdNr. ${s.vatId.replace(/\s/g, '').toUpperCase()}`, `IBAN ${iban}`], [s.person, s.phone, s.mail]].map((c) => c.map((x) => x.trim()).filter(Boolean));
  const sheet = () => {
    page = doc.addPage([W, H]);
    line(765);
    foot.forEach((col, i) => col.forEach((r, n) => put(wrap(r, 150, { size: 8 })[0], LEFT + i * 165, 779 + n * 11, { size: 8, soft: true })));
    y = 64;
  };
  const cols = d.mode === 'normal' ? [RIGHT, 478, 446, 372] : [RIGHT, 460, 446, 385];
  const header = () => {
    put('Bezeichnung', LEFT, y, { b: true }); put('Menge', cols[3], y, { b: true, right: true }); put('Einzelpreis', cols[2], y, { b: true, right: true }); put('Summe', cols[0], y, { b: true, right: true });
    if (d.mode === 'normal') put('USt.', cols[1], y, { b: true, right: true });
    line(y + 6);
    y += 21;
  };
  /** Neue Seite, wenn der Platz nicht reicht */
  const room = (height: number, table = false) => { if (y + height > 750) { sheet(); if (table) header(); } };

  sheet();
  block(wrap(s.name, 300, { size: 17, b: true }), LEFT, { size: 17, b: true }, 20);
  put(`${s.street}, ${s.zip} ${s.city}`, LEFT, y - 2, { soft: true });
  // Anschriftfeld für Fensterumschläge nach DIN 5008, Form B
  put(wrap(`${s.name}, ${s.street}, ${s.zip} ${s.city}`, 235, { size: 6.5 })[0], LEFT, 140, { size: 6.5, soft: true });
  y = 156;
  block([...wrap(b.name, 230), b.street, `${b.zip} ${b.city}`], LEFT);
  const facts: [string, string][] = [['Rechnungsnummer', d.number], ['Rechnungsdatum', day(d.date)], d.to && d.to !== d.from ? ['Leistungszeitraum', `${day(d.from)} bis ${day(d.to)}`] : ['Liefer-/Leistungsdatum', day(d.from)], ['Zahlbar bis', day(d.due)], ['Ihre Referenz', b.ref], ['Ihre USt-IdNr.', b.vatId.replace(/\s/g, '').toUpperCase()]];
  let top = 156;
  for (const [k, v] of facts.filter(([, v]) => v.trim())) for (const [i, part] of wrap(v, 120).entries()) { if (!i) put(k, 320, top, { soft: true }); put(part, RIGHT, top, { right: true }); top += 14; }
  y = Math.max(y, top, 236) + 26;
  put(d.fixes ? 'Rechnungskorrektur' : 'Rechnung', LEFT, y, { size: 20, b: true });
  y += 20;
  if (d.fixes) block(wrap(`Diese Rechnung berichtigt die Rechnung ${d.fixes}${d.fixesDate ? ` vom ${day(d.fixesDate)}` : ''}.`, RIGHT - LEFT), LEFT);
  y += 14;
  header();
  d.items.forEach((i, n) => {
    const name = wrap(i.name, cols[3] - LEFT - 78);
    room(name.length * 13 + 6, true);
    put(i.unit === 'LS' && num(i.qty) === 10_000n ? 'pauschal' : `${german(num(i.qty)!)} ${UNITS.find(([c]) => c === i.unit)?.[1] ?? ''}`, cols[3], y, { right: true });
    const price = num(i.price)!;
    put(price % 100n ? `${german(price)} €` : euro(price / 100n), cols[2], y, { right: true });
    if (d.mode === 'normal') put(`${i.rate} %`, cols[1], y, { right: true });
    put(euro(t.lines[n]), cols[0], y, { right: true });
    block(name, LEFT);
    y += 5;
  });
  const sums: [string, string, boolean?][] = [];
  if (t.discount) sums.push(['Summe der Positionen', euro(t.sum)], [`Rabatt ${german(t.percent)} %`, euro(-t.discount)]);
  sums.push(['Nettobetrag', euro(t.net)]);
  if (d.mode === 'normal') for (const r of t.rates) sums.push([`Umsatzsteuer ${r.rate} % auf ${euro(r.base)}`, euro(r.tax)]);
  sums.push(['Rechnungsbetrag', euro(t.gross), true]);
  if (t.prepaid) sums.push(['Schon gezahlt', euro(-t.prepaid)], ['Noch zu zahlen', euro(t.due), true]);
  room(sums.length * 17 + 24);
  line(y - 8);
  y += 8;
  for (const [k, v, b2] of sums) { put(k, 300, y, { b: b2, size: b2 ? 11 : 9.5 }); put(v, RIGHT, y, { b: b2, right: true, size: b2 ? 11 : 9.5 }); y += b2 ? 19 : 16; }
  y += 12;
  const words = [...t.rates.flatMap((r) => (r.reason ? [`${r.reason}.`] : [])), ...(d.note.trim() ? [d.note] : [])].flatMap((n) => [...wrap(n, RIGHT - LEFT), '']);
  for (const w of words) { room(13); put(w, LEFT, y); y += w ? 13 : 7; }
  if (t.due < 0n) { room(13); put(`Wir erstatten Ihnen ${euro(-t.due)}.`, LEFT, y, { b: true }); }
  if (t.due > 0n) {
    room(100);
    const qr = giro({ name: s.name, iban: s.iban, amount: Number(t.due), ref: d.number });
    const n = qr.getModuleCount();
    const cell = 82 / n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) page!.drawRectangle({ x: LEFT + c * cell, y: H - y - (r + 1) * cell + 8, width: cell + 0.02, height: cell + 0.02, color: rgb(0, 0, 0) });
    y += 8;
    const say = (s2: string, o?: Style) => { put(s2, LEFT + 100, y, o); y += 14; };
    say(`Bitte überweisen Sie ${euro(t.due)} bis ${day(d.due)}.`, { b: true });
    say(`IBAN ${iban}`); say(`Empfänger ${wrap(s.name, 280)[0]}`); say(`Verwendungszweck ${d.number}`); say('Oder den Code mit der Banking-App scannen.', { soft: true });
  }
  const pages = doc.getPages();
  if (pages.length > 1) pages.forEach((p, i) => { page = p; put(`${d.number}, Seite ${i + 1} von ${pages.length}`, RIGHT, 40, { size: 8, right: true, soft: true }); });

  // ---------- Was PDF/A-3 und ZUGFeRD verlangen ----------
  const title = `Rechnung ${d.number}`;
  doc.setTitle(title); doc.setAuthor(s.name); doc.setProducer(PRODUCER); doc.setCreator(PRODUCER); doc.setLanguage('de-DE');
  doc.setCreationDate(now); doc.setModificationDate(now);
  await doc.attach(new TextEncoder().encode(xml), 'factur-x.xml', { mimeType: 'text/xml', description: 'Rechnungsdaten nach EN 16931', afRelationship: AFRelationship.Alternative, creationDate: now, modificationDate: now });
  const { context, catalog } = doc;
  const icc = context.register(context.flateStream(sRgb(), { N: 3 }));
  catalog.set(PDFName.of('OutputIntents'), context.obj([{ Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: PDFHexString.fromText('sRGB'), Info: PDFHexString.fromText('sRGB IEC61966-2.1'), DestOutputProfile: icc }]));
  catalog.set(PDFName.of('Metadata'), context.register(context.stream(new TextEncoder().encode(xmp(title, s.name, now)), { Type: 'Metadata', Subtype: 'XML' })));
  const id = PDFHexString.of([...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(xml + now.toISOString())))].slice(0, 16).map((n) => n.toString(16).padStart(2, '0')).join(''));
  context.trailerInfo.ID = context.obj([id, id]);
  return doc.save();
}

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function xmp(title: string, author: string, now: Date) {
  const at = now.toISOString().replace(/\.\d+Z$/, 'Z');
  const fields = [['DocumentFileName', 'Name der eingebetteten Datei'], ['DocumentType', 'Art des Dokuments'], ['Version', 'Fassung von ZUGFeRD/Factur-X'], ['ConformanceLevel', 'Profil']];
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${x(title)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${x(author)}</rdf:li></rdf:Seq></dc:creator></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><xmp:CreatorTool>${PRODUCER}</xmp:CreatorTool><xmp:CreateDate>${at}</xmp:CreateDate><xmp:ModifyDate>${at}</xmp:ModifyDate><pdf:Producer>${PRODUCER}</pdf:Producer></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>${fields.map(([name, text]) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${name}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${text}</pdfaProperty:description></rdf:li>`).join('')}</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
</rdf:RDF></x:xmpmeta>
${' '.repeat(100)}
<?xpacket end="w"?>`;
}

/** Farbprofil sRGB nach ICC v2, selbst berechnet: Grundfarben auf D50 umgerechnet, Kennlinie nach IEC 61966-2-1 */
export function sRgb() {
  const pad = (b: number[]) => { while (b.length % 4) b.push(0); return b; };
  const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const xyz = (...v: number[]) => [...ascii('XYZ '), ...u32(0), ...v.flatMap((n) => u32(Math.round(n * 65536)))];
  const name = 'sRGB IEC61966-2.1';
  const desc = pad([...ascii('desc'), ...u32(0), ...u32(name.length + 1), ...ascii(name), 0, ...u32(0), ...u32(0), 0, 0, 0, ...new Array(67).fill(0)]);
  const curve = pad([...ascii('curv'), ...u32(0), ...u32(1024), ...Array.from({ length: 1024 }, (_, i) => { const v = i / 1023; const l = Math.round((v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 65535); return [l >> 8, l & 255]; }).flat()]);
  const parts: [string[], number[]][] = [
    [['desc'], desc], [['cprt'], pad([...ascii('text'), ...u32(0), ...ascii('No copyright, use freely'), 0])], [['wtpt'], xyz(0.9642, 1, 0.8249)],
    [['rXYZ'], xyz(0.4360747, 0.2225045, 0.0139322)], [['gXYZ'], xyz(0.3850649, 0.7168786, 0.0971045)], [['bXYZ'], xyz(0.1430804, 0.0606169, 0.7141733)], [['rTRC', 'gTRC', 'bTRC'], curve],
  ];
  const count = parts.reduce((a, [tags]) => a + tags.length, 0);
  let at = 128 + 4 + count * 12;
  const table: number[] = [...u32(count)];
  const body: number[] = [];
  for (const [tags, data] of parts) { for (const tag of tags) table.push(...ascii(tag), ...u32(at), ...u32(data.length)); body.push(...data); at += data.length; }
  const head = [...u32(at), ...u32(0), ...u32(0x02100000), ...ascii('mntrRGB XYZ '), 0x07, 0xea, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, ...ascii('acsp'), ...new Array(28).fill(0), ...xyz(0.9642, 1, 0.8249).slice(8), ...new Array(48).fill(0)];
  return new Uint8Array([...head, ...table, ...body]);
}
