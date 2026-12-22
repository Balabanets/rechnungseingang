/** Prüfbericht zum Aufbewahren und lesbare Fassung einer reinen XML-Rechnung. Wird erst geladen, wenn jemand sie speichert. */
import { day, money, spaced, typeName } from './check.ts';
import { RAN, state, tax, VERDICT, type Entry } from './entry.ts';
import { rows, type Row } from './show.ts';
import { LEFT, RIGHT, Sheet, type Fonts, type Style } from './sheet.ts';

const LEVEL = { error: 'Fehler', format: 'Format', hint: 'Hinweis' };
const size = (n: number) => `${n.toLocaleString('de-DE')} Byte`;
/** Bezeichnung links, Wert rechts daneben, umbrochen */
function pairs(p: Sheet, list: Row[], o: Style = {}, at = LEFT + 118) {
  for (const [k, v] of list) for (const [i, part] of p.wrap(v, RIGHT - at, o).entries()) {
    p.room(13);
    if (!i) p.put(p.wrap(k, at - LEFT - 8, o)[0], LEFT, p.y, { ...o, b: false, soft: true });
    p.put(part, at, p.y, o);
    p.y += 13;
  }
}
const numbered = (p: Sheet, name: string) => p.each((n, of) => p.put(`${name}, Seite ${n} von ${of}`, RIGHT, 790, { size: 8, right: true, soft: true }));

export async function report(list: Entry[], fonts: Fonts, now = new Date()) {
  const p = await Sheet.open(fonts, (s) => { s.y = 64; });
  const when = (d: Date) => d.toLocaleString('de-DE', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Berlin' });
  p.put('Prüfbericht', LEFT, p.y, { size: 20, b: true });
  p.y += 24;
  pairs(p, [
    ['Erstellt', `${when(now)} Uhr, ${list.length === 1 ? 'eine Datei' : `${list.length} Dateien`}`], ['Prüfprogramm', 'rechnung.balabanets.uk, Prüfung im Browser des Anwenders'],
    ['Regelwerke', 'Schema: UN/CEFACT Cross Industry Invoice D16B, OASIS UBL 2.1. EN 16931: Prüfregeln der Europäischen Kommission, Fassung 1.3.17. XRechnung 3.0: Prüfregeln der KoSIT, Fassung 2.6.0.'],
  ]);
  for (const e of list) {
    const v = e.invoice;
    const kind = state(e);
    const note = tax(e);
    p.y += 14;
    if (!p.room(190)) p.line(p.y - 6);
    p.y += 12;
    const title: Style = { size: 13, b: true };
    p.text(v ? `${v.seller.name || 'Unbekannter Lieferant'}, ${typeName(v)} ${v.number}` : e.file, title, LEFT, 16);
    p.put(VERDICT[kind], LEFT, p.y + 2, { size: 11, b: true, red: kind === 'bad' || kind === 'none' });
    p.y += 20;
    pairs(p, [
      ['Datei', `${e.file}, ${size(e.size)}`], ['SHA-256', e.hash], ...(e.beside ? [['PDF dazu', `${e.beside.file}, ${size(e.beside.size)}`], ['SHA-256', e.beside.hash]] as Row[] : []), ...(e.mail?.from ? [['Aus der E-Mail', `von ${e.mail.from}${e.mail.date ? ` vom ${day(e.mail.date)}` : ''}`]] as Row[] : []), ['Geprüft am', `${when(e.at)} Uhr`],
      ...(e.ran.length ? [['Geprüft nach', e.ran.map((r) => RAN[r]).join(', ')]] as Row[] : []),
      ...(v ? [['Rechnungsdatum', day(v.date)], ['Betrag', `netto ${money(v.sum.net, v.currency)}, Umsatzsteuer ${money(v.sum.tax, v.currency)}, brutto ${money(v.sum.gross, v.currency)}, zu zahlen ${money(v.sum.due, v.currency)}`], ...(v.pay.iban ? [['IBAN', spaced(v.pay.iban)]] : [])] as Row[] : []), ...(e.bank ? [['Bankverbindung', e.bank.de]] as Row[] : []),
    ]);
    p.y += 6;
    p.room(30);
    p.block(['Befunde'], LEFT, { b: true }, 14);
    if (!e.findings.length) p.text(`Keine. Pflichtangaben sind da, die Summen stimmen${e.pdf ? ', PDF und Daten sagen dasselbe' : ''}.`);
    pairs(p, e.findings.map((f): Row => [LEVEL[f.level], `${f.text} (${f.rule})`]), {}, LEFT + 52);
    if (e.quiet) p.text(`Dazu ${e.quiet === 1 ? 'ein technischer Hinweis' : `${e.quiet} technische Hinweise`} ohne Folgen.`);
    if (note) { p.y += 4; p.text(note.de); }
    if (e.pairs.length) {
      p.y += 6;
      p.room(16 + e.pairs.length * 13);
      p.block(['Vergleich von PDF und Daten'], LEFT, { b: true }, 14);
      for (const x of e.pairs) {
        const off = x.state !== 'same';
        p.put(x.label, LEFT, p.y, { soft: true });
        p.put(p.wrap(`Daten: ${x.data}`, 170)[0], LEFT + 118, p.y, { red: off });
        p.put(p.wrap(x.state === 'same' ? 'PDF: gleich' : `PDF: ${x.pdf || 'nicht gefunden'}`, 180)[0], LEFT + 295, p.y, { red: off });
        p.y += 13;
      }
    }
    // Was kein Programm weiß, bestätigt der Empfänger mit seiner Unterschrift
    if (!v) continue;
    p.y += 24;
    p.room(20);
    p.put('Leistung erhalten, Preis in Ordnung:', LEFT, p.y);
    for (const [name, from, to] of [['Datum', 250, 340], ['Unterschrift', 358, RIGHT]] as const) { p.line(p.y + 2, from, to); p.put(name, from, p.y + 11, { size: 7.5, soft: true }); }
    p.y += 16;
  }
  p.y += 14;
  p.room(56);
  p.line(p.y - 10);
  p.y += 4;
  p.text('Dieser Bericht hält das Ergebnis einer technischen Prüfung fest. Er ist kein amtlicher Prüfbericht und keine Steuerberatung. Ob die Leistung erbracht wurde und der Steuersatz passt, muss der Empfänger selbst prüfen. Zum Nachweis bietet es sich an, den Bericht aufzubewahren (Bundesfinanzministerium, Schreiben vom 15. Oktober 2025, Rn. 35a).', { size: 8.5, soft: true }, LEFT, 12);
  numbered(p, 'Prüfbericht');
  return p.finish('Prüfbericht', 'rechnung.balabanets.uk', now);
}

export async function readable(e: Entry, fonts: Fonts, now = new Date()) {
  const v = e.invoice!;
  const { head, lines, sums } = rows(v);
  const p = await Sheet.open(fonts, (s) => {
    s.put(s.wrap(`Lesbare Fassung von ${e.file}. Das Original ist diese Datei, nicht der Ausdruck.`, RIGHT - LEFT, { size: 8 })[0], LEFT, 40, { size: 8, soft: true });
    s.y = 72;
  });
  p.text(v.seller.name, { size: 14, b: true }, LEFT, 18);
  p.y += 8;
  p.text(`${typeName(v)} ${v.number}`, { size: 20, b: true }, LEFT, 25);
  p.y += 4;
  pairs(p, head);
  p.y += 16;
  const [WIDE, ONE] = [LEFT + 72, 455];
  const header = () => {
    p.put('Menge', LEFT, p.y, { b: true }); p.put('Bezeichnung', WIDE, p.y, { b: true }); p.put('Einzeln', ONE, p.y, { b: true, right: true }); p.put('Summe', RIGHT, p.y, { b: true, right: true });
    p.line(p.y + 6);
    p.y += 21;
  };
  if (lines.length) { p.room(60); header(); }
  for (const l of lines) {
    const [name, note] = [p.wrap(l.name, ONE - WIDE - 66), l.note ? p.wrap(l.note, ONE - WIDE - 66, { size: 8.5 }) : []];
    if (p.room(Math.min(name.length * 13 + note.length * 11, 300) + 6)) header();
    p.put(p.wrap(l.qty, 68)[0], LEFT); p.put(l.price, ONE, p.y, { right: true }); p.put(l.net, RIGHT, p.y, { right: true });
    for (const [part, o, step] of [...name.map((n) => [n, {}, 13]), ...note.map((n) => [n, { size: 8.5, soft: true }, 11])] as [string, Style, number][]) { if (p.room(step)) header(); p.put(part, WIDE, p.y, o); p.y += step; }
    p.y += 5;
  }
  p.y += 6;
  p.room(80);
  p.line(p.y - 8);
  p.y += 8;
  pairs(p, sums);
  if (v.files.length) pairs(p, [['Anlagen', v.files.map((f) => f.name).join(', ')]]);
  p.y += 12;
  p.room(30);
  p.text(`SHA-256 der Datei: ${e.hash}`, { size: 8, soft: true }, LEFT, 11);
  numbered(p, v.number);
  return p.finish(`${typeName(v)} ${v.number}, lesbare Fassung`, v.seller.name, now);
}
