/** Blatt Papier für PDF-Dateien: Schrift, Umbruch, Seiten, und was PDF/A-3 verlangt (eingebettete Schriften, Farbprofil, XMP, Kennung). */
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, PDFHexString, PDFName, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

export type Fonts = { regular: Uint8Array; bold: Uint8Array };
export type Style = { size?: number; b?: boolean; right?: boolean; soft?: boolean; red?: boolean };
export const [W, H, LEFT, RIGHT, BOTTOM] = [595.28, 841.89, 62, 540, 750];
const PRODUCER = 'rechnung.balabanets.uk';
const [INK, SOFT, RED, RULE] = [rgb(0.125, 0.188, 0.239), rgb(0.29, 0.357, 0.408), rgb(0.718, 0.122, 0.09), rgb(0.66, 0.71, 0.75)];
type Glyphs = { hasGlyphForCodePoint(n: number): boolean };
export const glyphs = (font: Uint8Array) => fontkit.create(font as never) as unknown as Glyphs;

export class Sheet {
  y = 0;
  page!: PDFPage;
  readonly doc: PDFDocument;
  private font: PDFFont;
  private bold: PDFFont;
  private known: Glyphs;
  private start: (s: Sheet) => void;
  private constructor(doc: PDFDocument, font: PDFFont, bold: PDFFont, known: Glyphs, start: (s: Sheet) => void) {
    [this.doc, this.font, this.bold, this.known, this.start] = [doc, font, bold, known, start];
  }
  /** `start` zeichnet, was auf jeder Seite steht, und setzt `y` */
  static async open(fonts: Fonts, start: (s: Sheet) => void) {
    const doc = await PDFDocument.create({ updateMetadata: false });
    doc.registerFontkit(fontkit);
    const s = new Sheet(doc, await doc.embedFont(fonts.regular, { subset: true }), await doc.embedFont(fonts.bold, { subset: true }), glyphs(fonts.regular), start);
    s.turn();
    return s;
  }
  turn() {
    this.page = this.doc.addPage([W, H]);
    this.start(this);
  }
  /** Neue Seite, wenn der Platz nicht reicht */
  room(height: number) {
    if (this.y + height <= BOTTOM) return false;
    this.turn();
    return true;
  }
  private face(o: Style): [PDFFont, number] {
    return [o.b ? this.bold : this.font, o.size ?? 9.5];
  }
  /** Was die Schrift nicht kennt, würde als leeres Kästchen gedruckt */
  private safe = (s: string) => [...s.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ')].map((c) => (c === '\n' || this.known.hasGlyphForCodePoint(c.codePointAt(0)!) ? c : '?')).join('');
  put(text: string, x: number, y = this.y, o: Style = {}) {
    const [f, size] = this.face(o);
    const s = this.safe(text);
    if (s) this.page.drawText(s, { x: o.right ? x - f.widthOfTextAtSize(s, size) : x, y: H - y, size, font: f, color: o.red ? RED : o.soft ? SOFT : INK });
  }
  /** Bricht um, notfalls mitten im Wort */
  wrap(text: string, width: number, o: Style = {}) {
    const [f, size] = this.face(o);
    const fits = (x: string) => f.widthOfTextAtSize(x, size) <= width;
    return this.safe(text.trim()).split(/\r?\n/).flatMap((para) => {
      const out = [''];
      for (let word of para.split(/ +/)) {
        const joined = out.at(-1) ? `${out.at(-1)} ${word}` : word;
        if (fits(joined)) { out[out.length - 1] = joined; continue; }
        if (out.at(-1)) out.push('');
        while (!fits(word)) {
          let n = word.length;
          while (n > 1 && !fits(word.slice(0, n))) n--;
          out[out.length - 1] = word.slice(0, n);
          word = word.slice(n);
          out.push('');
        }
        out[out.length - 1] = word;
      }
      return out;
    });
  }
  /** Zeilen untereinander */
  block(rows: string[], x = LEFT, o: Style = {}, step = 13) {
    for (const r of rows) { this.put(r, x, this.y, o); this.y += step; }
  }
  /** Fließtext über die ganze Breite, auch über Seiten hinweg */
  text(text: string, o: Style = {}, x = LEFT, step = 13) {
    for (const r of this.wrap(text, RIGHT - x, o)) { this.room(step); this.put(r, x, this.y, o); this.y += step; }
  }
  line(y = this.y, from = LEFT, to = RIGHT) {
    this.page.drawLine({ start: { x: from, y: H - y }, end: { x: to, y: H - y }, thickness: 0.6, color: RULE });
  }
  dot(x: number, y: number, size: number) {
    this.page.drawRectangle({ x, y: H - y - size, width: size + 0.02, height: size + 0.02, color: rgb(0, 0, 0) });
  }
  /** Auf jede fertige Seite, zum Beispiel die Seitenzahl */
  each(draw: (n: number, of: number) => void) {
    const pages = this.doc.getPages();
    pages.forEach((p, i) => { this.page = p; draw(i + 1, pages.length); });
  }

  /** `extra`: weitere Beschreibung im XMP, zum Beispiel die von ZUGFeRD */
  async finish(title: string, author: string, now: Date, extra = '') {
    const { doc } = this;
    doc.setTitle(title); doc.setAuthor(author); doc.setProducer(PRODUCER); doc.setCreator(PRODUCER); doc.setLanguage('de-DE'); doc.setCreationDate(now); doc.setModificationDate(now);
    const { context, catalog } = doc;
    const icc = context.register(context.flateStream(sRgb(), { N: 3 }));
    catalog.set(PDFName.of('OutputIntents'), context.obj([{ Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: PDFHexString.fromText('sRGB'), Info: PDFHexString.fromText('sRGB IEC61966-2.1'), DestOutputProfile: icc }]));
    catalog.set(PDFName.of('Metadata'), context.register(context.stream(new TextEncoder().encode(xmp(title, author, now, extra)), { Type: 'Metadata', Subtype: 'XML' })));
    const id = PDFHexString.of([...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(title + author + now.toISOString() + Math.random())))].slice(0, 16).map((n) => n.toString(16).padStart(2, '0')).join(''));
    context.trailerInfo.ID = context.obj([id, id]);
    return doc.save();
  }
}

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function xmp(title: string, author: string, now: Date, extra: string) {
  const at = now.toISOString().replace(/\.\d+Z$/, 'Z');
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${x(title)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${x(author)}</rdf:li></rdf:Seq></dc:creator></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><xmp:CreatorTool>${PRODUCER}</xmp:CreatorTool><xmp:CreateDate>${at}</xmp:CreateDate><xmp:ModifyDate>${at}</xmp:ModifyDate><pdf:Producer>${PRODUCER}</pdf:Producer></rdf:Description>
${extra}</rdf:RDF></x:xmpmeta>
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
