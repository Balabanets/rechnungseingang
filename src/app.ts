import qrcode from 'qrcode-generator';
import { cents, check, compare, day, ibanOk, mismatches, money, profile, spaced, typeName, withOfficial, type Finding, type Pair } from './check.ts';
import type { Inspection } from './inspect.ts';
import { DUTIES, meaning } from './meaning.ts';
import { decode, openPdf, type Pdf } from './pdf.ts';
import { NotAnInvoice, readXml, type Invoice } from './read.ts';
import type { Answer } from './worker.ts';

type Entry = { file: string; invoice: Invoice | null; pdf: Pdf | null; pairs: Pair[]; findings: Finding[]; ran: string[]; quiet: number };
const entries: Entry[] = [];
let shown = -1;

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const has = (e: Entry, level: Finding['level']) => e.findings.some((f) => f.level === level);
const state = (e: Entry) => (has(e, 'error') ? 'bad' : has(e, 'format') ? 'none' : e.findings.length ? 'look' : 'good');
const VERDICT = { bad: 'Erst klären, dann bezahlen', none: 'Keine E-Rechnung', look: 'Kurz ansehen, dann buchen', good: 'In Ordnung' };
const qty = (s: string) => (Number.isFinite(Number(s)) ? Number(s).toLocaleString('de-DE') : s);
const UNITS: Record<string, string> = { H87: 'Stk.', C62: 'Stk.', EA: 'Stk.', SET: 'Satz', LTR: 'l', KGM: 'kg', HUR: 'Std.', MTR: 'm', MTK: 'm²', DAY: 'Tage', LS: 'pausch.' };

/** Die amtliche Prüfung läuft in einem eigenen Prozess des Browsers, damit die Seite bedienbar bleibt */
let worker: Promise<Worker> | undefined;
const waiting = new Map<number, (a: Answer) => void>();
const start = () => new Promise<Worker>((ok, no) => {
  const w = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<Answer>) => {
    if (!data.id) return ok(w);
    waiting.get(data.id)?.(data);
    waiting.delete(data.id);
  };
  w.onerror = (e) => {
    no(new Error(e.message));
    for (const [id, done] of waiting) done({ id, error: e.message });
    waiting.clear();
    worker = undefined;
  };
});
let last = 0;
async function official(xml: string): Promise<Inspection> {
  const w = await (worker ??= start());
  const id = ++last;
  return new Promise((ok, no) => {
    waiting.set(id, (a) => (a.result ? ok(a.result) : no(new Error(a.error))));
    w.postMessage({ id, xml });
  });
}

/** Eine Datei wird immer zu einem Eintrag, auch wenn sie keine Rechnung ist: dann steht dort, warum */
async function read(file: string, bytes: Uint8Array): Promise<Entry> {
  const e: Entry = { file, invoice: null, pdf: null, pairs: [], findings: [], ran: [], quiet: 0 };
  const fail = (text: string, ask?: string) => e.findings.push({ level: 'format', rule: 'Datei', text, ask });
  try {
    let xml: string | null = null;
    if (String.fromCharCode(...bytes.slice(0, 1024)).includes('%PDF-')) {
      e.pdf = await openPdf(bytes);
      xml = e.pdf.xml;
      if (!xml) {
        fail('Das ist ein gewöhnliches PDF ohne Rechnungsdaten. Bis Ende 2026 darf jeder Lieferant noch so abrechnen, 2027 nur noch, wer im Vorjahr höchstens 800.000 € umgesetzt hat. Danach bleiben Ausnahmen, zum Beispiel Kleinunternehmer und Beträge bis 250 €.', 'Ihre PDF-Datei enthält keine Rechnungsdaten. Bitte senden Sie die Rechnung als ZUGFeRD oder XRechnung, sobald Sie dazu verpflichtet sind.');
        return e;
      }
    } else xml = decode(bytes);
    const v = (e.invoice = readXml(xml));
    e.findings = check(v);
    try {
      const result = await official(xml);
      ({ findings: e.findings, quiet: e.quiet } = withOfficial(e.findings, result, v));
      e.ran = result.ran;
    } catch (x) {
      console.warn(x);
      e.findings.push({ level: 'hint', rule: 'Amtliche Regeln', text: 'Die Prüfung nach den amtlichen Regeln ließ sich nicht starten. Pflichtangaben und Summen sind trotzdem geprüft.' });
    }
    if (e.pdf) {
      if (e.pdf.text.replace(/\s/g, '').length < 40) e.findings.push({ level: 'hint', rule: 'PDF und Daten', text: 'Das PDF ist nur ein Bild ohne Text. Bitte vergleichen Sie Betrag und IBAN selbst.' });
      else e.findings.push(...mismatches((e.pairs = compare(v, e.pdf.text))));
    }
    const twin = entries.find((x) => x.invoice && x.invoice.number === v.number && x.invoice.seller.name === v.seller.name);
    if (twin) e.findings.unshift({ level: 'error', rule: 'Doppelt', text: `Rechnung ${v.number} von ${v.seller.name} liegt schon vor (${twin.file}). Nicht zweimal bezahlen.` });
    const order = ['error', 'format', 'hint'];
    e.findings.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
  } catch (x) {
    if (!(x instanceof NotAnInvoice)) console.warn(x);
    fail(x instanceof NotAnInvoice ? x.message : (x as Error)?.name === 'PasswordException' ? 'Das PDF ist mit einem Passwort geschützt und lässt sich nicht lesen.' : 'Die Datei lässt sich nicht lesen. Sie ist beschädigt oder keine PDF- oder XML-Datei.', 'Die Datei ließ sich nicht lesen. Bitte senden Sie sie noch einmal.');
  }
  return e;
}

/** Zeichenfolge für den Zahlcode, den Banking-Apps lesen (GiroCode, EPC069-12) */
function giro(v: Invoice) {
  const n = cents(v.sum.due);
  if (v.currency !== 'EUR' || !(n > 0) || !ibanOk(v.pay.iban)) return null;
  return ['BCD', '002', '1', 'SCT', v.pay.bic, (v.pay.name || v.seller.name).slice(0, 70), v.pay.iban.replace(/\s/g, ''), `EUR${(n / 100).toFixed(2)}`, '', '', `${v.pay.ref || v.number}`.slice(0, 140)].join('\n');
}

function letter(e: Entry) {
  const strong = e.findings.filter((f) => f.level !== 'hint');
  const asks = [...new Set((strong.length ? strong : e.findings).flatMap((f) => f.ask ?? []))];
  const v = e.invoice;
  return `Guten Tag,\n\n${v?.number ? `zu Ihrer Rechnung ${v.number}${v.date ? ` vom ${day(v.date)}` : ''}` : `zu Ihrer Datei ${e.file}`} haben wir eine Rückfrage:\n\n${asks.map((a) => `- ${a}`).join('\n')}\n\n${has(e, 'hint') && !has(e, 'error') && !has(e, 'format') ? 'Die Rechnung buchen wir trotzdem. Bitte berichtigen Sie das bei der nächsten.' : 'Bitte senden Sie uns eine berichtigte Rechnung.'}\n\nMit freundlichen Grüßen`;
}

/** Eine Zeile im Computerausdruck. Weicht das PDF ab, ist sie rot angestrichen. */
const row = (label: string, value: string, e?: Entry) => {
  const p = e?.pairs.find((x) => x.label === label);
  return value ? `<div class="row${p?.state === 'differs' ? ' wrong' : ''}"><dt>${esc(label)}</dt><dd>${esc(value)}${p?.state === 'differs' ? `<em>im PDF: ${esc(p.pdf)}</em>` : ''}</dd></div>` : '';
};
function printout(e: Entry) {
  const v = e.invoice!;
  const who = (p: Invoice['seller']) => [p.name, p.street, `${p.zip} ${p.city}`.trim()].filter(Boolean).join(', ');
  const m = (s: string) => (s ? money(s, v.currency) : '');
  return `<dl>
${row('Art', `${typeName(v)}, ${profile(v).name}`)}${row('Rechnungsnummer', v.number, e)}${row('Rechnungsdatum', day(v.date), e)}${row('Geliefert', day(v.delivery))}${row('Fällig', day(v.due) || v.terms)}
${row('Von', who(v.seller))}${row('Umsatzsteuer-ID', v.seller.vatId, e)}${row('Steuernummer', v.seller.taxNo)}${row('An', who(v.buyer))}${row('Bestellung', v.order)}</dl>
${v.lines.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Positionen"><table><thead><tr><th scope="col">Menge</th><th scope="col">Bezeichnung</th><th scope="col">Einzeln</th><th scope="col">Summe</th></tr></thead><tbody>
${v.lines.map((l) => `<tr><td>${esc(qty(l.qty))} ${esc(UNITS[l.unit] ?? l.unit)}</td><td>${esc(l.name)}</td><td>${esc(l.price ? (Math.round(Number(l.price) * 1e4) % 100 ? `${qty(l.price)} ${v.currency}` : money(l.price, v.currency)) : '')}</td><td>${esc(m(l.net))}</td></tr>`).join('')}</tbody></table></div>` : ''}
<dl>${v.extras.map((x) => row(x.charge ? 'Zuschlag' : 'Nachlass', `${m(x.amount)}${x.reason ? ` (${x.reason})` : ''}`)).join('')}${row('Netto', m(v.sum.net), e)}
${v.vat.length > 1 ? v.vat.map((t) => row(`davon ${t.rate || 0} %`, `${m(t.amount)} auf ${m(t.base)}`)).join('') : ''}${row('Umsatzsteuer', `${m(v.sum.tax)}${v.vat.length === 1 && v.vat[0].rate ? ` (${qty(v.vat[0].rate)} %)` : ''}`, e)}${row('Brutto', m(v.sum.gross), e)}${cents(v.sum.prepaid) ? row('Schon bezahlt', m(v.sum.prepaid)) : ''}${cents(v.sum.due) !== cents(v.sum.gross) ? row('Zahlbetrag', m(v.sum.due), e) : ''}
${row('IBAN', spaced(v.pay.iban), e)}${row('Verwendungszweck', v.pay.ref)}${v.notes.map((n) => row('Hinweis', n)).join('')}</dl>`;
}

/** Was das Ergebnis für die Vorsteuer bedeutet, nach den BMF-Schreiben vom 15.10.2025 und 15.10.2026 */
function tax(e: Entry) {
  if (!e.invoice) return '';
  const duties = [...new Set(e.findings.flatMap((f) => (f.duty && f.level === 'error' ? [f.duty] : [])))].sort();
  if (duties.length) return `Betroffen ${duties.length > 1 ? 'sind Pflichtangaben' : 'ist eine Pflichtangabe'} nach § 14 Abs. 4 UStG: ${duties.map((d) => DUTIES[d]).join('; ')}. Ohne Berichtigung ist der Vorsteuerabzug gefährdet.`;
  if (has(e, 'format')) return 'Umsatzsteuerlich zählt die Datei als „sonstige Rechnung“. Ist der Lieferant schon zur E-Rechnung verpflichtet, fordern Sie eine richtige an, sonst ist der Vorsteuerabzug gefährdet.';
  if (has(e, 'error') || !e.findings.length) return '';
  return e.findings.some((f) => f.duty) ? 'Eine Pflichtangabe ist unklar. Bitte ansehen, ob sie im Text der Rechnung steht.' : 'Keine Pflichtangabe ist betroffen. Die Datei bleibt eine E-Rechnung, und an diesen Punkten hängt der Vorsteuerabzug nicht.';
}
const RAN: Record<string, string> = { Schema: 'amtliches Schema', 'EN 16931': 'EN 16931', XRechnung: 'XRechnung 3.0' };
/** Für Regeln der Norm gibt es eine eigene Seite im Fehlerlexikon */
const rule = (f: Finding) => (meaning(f.rule) ? `<a href="fehler/${f.rule.toLowerCase()}/">${esc(f.rule)}</a>` : esc(f.rule));

async function show(i: number) {
  shown = i;
  const e = entries[i];
  const v = e.invoice;
  const kind = state(e);
  const code = v && (kind === 'good' || kind === 'look') ? giro(v) : null;
  // Bei Verdacht auf Fälschung keine Nachricht: die Adresse in der Datei könnte dem Fälscher gehören
  const forged = e.pairs.some((p) => p.label === 'IBAN' && p.state === 'differs');
  const text = e.findings.some((f) => f.ask) && !forged ? letter(e) : '';
  const note = tax(e);
  $('#view').innerHTML = `
<section class="verdict ${kind}" aria-labelledby="verdict">
  <div><h2 id="verdict" tabindex="-1">${VERDICT[kind]}</h2><p>${v ? `${esc(v.seller.name || 'Unbekannter Lieferant')}, ${esc(v.number)}, <b>${esc(money(v.sum.due || v.sum.gross, v.currency))}</b>${v.due ? `, fällig am ${esc(day(v.due))}` : ''}` : esc(e.file)}</p></div>
  ${e.findings.length ? `<ul>${e.findings.map((f) => `<li class="${f.level}"><p>${esc(f.text)}</p><small>${rule(f)}</small></li>`).join('')}</ul>` : `<p class="fine">Alle Pflichtangaben sind da, die Summen stimmen${e.pdf ? ', PDF und Daten sagen dasselbe' : ''}.</p>`}
  ${note ? `<p class="tax">${esc(note)}</p>` : ''}
  ${e.ran.length ? `<p class="small">Geprüft nach: ${e.ran.map((r) => RAN[r]).join(', ')}.${e.quiet ? ` Dazu ${e.quiet === 1 ? 'ein Hinweis' : `${e.quiet} Hinweise`} ohne Folgen, die nur den Programmierer des Lieferanten angehen.` : ''}</p>` : ''}
  ${text ? `<div class="reply"><h3>Nachricht an den Lieferanten</h3><pre tabindex="0">${esc(text)}</pre><button type="button" class="btn" id="copy">Nachricht kopieren</button> ${v?.seller.mail ? `<a href="mailto:${encodeURIComponent(v.seller.mail)}?subject=${encodeURIComponent(`Rückfrage zu Rechnung ${v.number}`)}&body=${encodeURIComponent(text)}">Im E-Mail-Programm öffnen</a>` : ''}</div>` : ''}
</section>
${v || e.pdf ? `<div class="papers${e.pdf && v ? '' : ' single'}">
  ${e.pdf ? '<section aria-labelledby="sheet"><h2 id="sheet">Das sehen Sie im PDF</h2><div class="sheet"></div></section>' : ''}
  ${v ? `<section aria-labelledby="listing"><h2 id="listing">Das übernimmt Ihr Buchhaltungsprogramm</h2><div class="listing">${printout(e)}</div></section>` : ''}
</div>` : ''}
${code ? `<section class="pay"><div class="qr"></div><div><h2>Mit der Banking-App bezahlen</h2><p>Code in der App unter „Fotoüberweisung“ oder „QR-Code“ scannen. Empfänger, IBAN, Betrag und Verwendungszweck sind dann ausgefüllt. Vergleichen Sie die IBAN, bevor Sie freigeben.</p></div></section>` : ''}`;
  if (code) {
    qrcode.stringToBytes = (s: string) => [...new TextEncoder().encode(s)];
    const qr = qrcode(0, 'M');
    qr.addData(code, 'Byte');
    qr.make();
    $('.qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
    const svg = $('.qr svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR-Code für die Überweisung');
  }
  document.querySelector('#copy')?.addEventListener('click', async (ev) => {
    await navigator.clipboard.writeText(text);
    (ev.target as HTMLElement).textContent = 'Kopiert';
  });
  book();
  const sheet = document.querySelector<HTMLElement>('.sheet');
  if (sheet && e.pdf) await e.pdf.draw(sheet);
}

/** Tabellenzeile für Excel: deutsches Format, und nichts, was Excel als Formel ausführen würde */
const csvCell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) && !/^-?[\d.,]+$/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
const plain = (s: string) => (s ? (cents(s) / 100).toFixed(2).replace('.', ',') : '');
function csv() {
  const head = ['Lieferant', 'Rechnungsnummer', 'Datum', 'Fällig', 'Netto', 'Umsatzsteuer', 'Brutto', 'Zahlbetrag', 'Währung', 'IBAN', 'USt-IdNr.', 'Ergebnis', 'Datei'];
  const rows = entries.map(({ invoice: v, ...e }) => (v
    ? [v.seller.name, v.number, day(v.date), day(v.due), plain(v.sum.net), plain(v.sum.tax), plain(v.sum.gross), plain(v.sum.due), v.currency, v.pay.iban, v.seller.vatId, VERDICT[state({ invoice: v, ...e })], e.file]
    : ['', '', '', '', '', '', '', '', '', '', '', e.findings[0]?.text ?? '', e.file]));
  return `\ufeff${[head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n')}\r\n`;
}
function book() {
  const box = $('#book');
  box.hidden = !entries.length;
  const sum = entries.reduce((a, e) => a + (e.invoice?.currency === 'EUR' && ['good', 'look'].includes(state(e)) ? cents(e.invoice.sum.due) || 0 : 0), 0);
  box.innerHTML = `<div class="head"><h2>Eingangsliste</h2><p>Freigegeben: ${esc(money(sum))}</p><button type="button" class="btn" id="csv">Als Tabelle speichern</button></div>
<div class="scroll" tabindex="0" role="region" aria-label="Eingangsliste"><table><thead><tr><th scope="col">Ergebnis</th><th scope="col">Lieferant</th><th scope="col">Nummer</th><th scope="col">Datum</th><th scope="col">Fällig</th><th scope="col">Betrag</th></tr></thead><tbody>
${entries.map((e, i) => `<tr${i === shown ? ' aria-current="true"' : ''}><td><button type="button" data-show="${i}" class="${state(e)}">${VERDICT[state(e)]}</button></td><td>${esc(e.invoice?.seller.name || e.file)}</td><td>${esc(e.invoice?.number ?? '')}</td><td>${esc(day(e.invoice?.date ?? ''))}</td><td>${esc(day(e.invoice?.due ?? ''))}</td><td>${esc(e.invoice ? money(e.invoice.sum.due || e.invoice.sum.gross, e.invoice.currency) : '')}</td></tr>`).join('')}</tbody></table></div>
<p class="small">Die Liste gibt es nur, solange diese Seite offen ist.</p>`;
}

async function open(files: { name: string; bytes: () => Promise<ArrayBuffer> }[]) {
  if (!files.length) return;
  document.body.classList.add('busy');
  const first = entries.length;
  for (const f of files) entries.push(await read(f.name, new Uint8Array(await f.bytes())));
  document.body.classList.remove('busy');
  await show(first);
  $('#verdict').focus({ preventScroll: true });
  $('#view').scrollIntoView();
}
const local = (list: Iterable<File>) => open([...list].map((f) => ({ name: f.name, bytes: () => f.arrayBuffer() })));

$<HTMLInputElement>('#files').addEventListener('change', (e) => { const el = e.target as HTMLInputElement; void local(el.files!).then(() => (el.value = '')); });
for (const type of ['dragover', 'dragleave', 'drop']) document.addEventListener(type, (e) => {
  e.preventDefault();
  $('#drop').classList.toggle('over', type === 'dragover');
  if (type === 'drop') void local((e as DragEvent).dataTransfer!.files);
});
const sample = (name: string) => open([{ name, bytes: async () => (await fetch(`beispiele/${name}`)).arrayBuffer() }]);
// Link auf ein Beispiel: #beispiel=andere-iban.pdf
const wanted = location.hash.match(/^#beispiel=([\w-]+\.(?:pdf|xml))$/)?.[1];
if (wanted) void sample(wanted);
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-sample], [data-show], #csv');
  if (el?.dataset.sample) void sample(el.dataset.sample);
  if (el?.dataset.show) void show(Number(el.dataset.show)).then(() => $('#view').scrollIntoView());
  if (el?.id === 'csv') {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv()], { type: 'text/csv' })), download: 'eingangsliste.csv' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
});
