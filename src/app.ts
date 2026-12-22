import { cents, check, compare, day, ibanOk, mismatches, money, relax, withOfficial, type Finding } from './check.ts';
import { official } from './client.ts';
import { has, RAN, state, tax, VERDICT, type Entry } from './entry.ts';
import { fonts, safeName, save } from './files.ts';
import { giro } from './giro.ts';
import { MIME } from './make.ts';
import { meaning } from './meaning.ts';
import { offline } from './offline.ts';
import { openPdf } from './pdf.ts';
import { decode, NotAnInvoice, readXml, type Invoice } from './read.ts';
import { rows, type Row } from './show.ts';

/** Stamm der Website: die Prüfung läuft auch auf Unterseiten */
const HERE = new URL('.', import.meta.url).href;
const entries: Entry[] = [];
let shown = -1;

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Eine Datei wird immer zu einem Eintrag, auch wenn sie keine Rechnung ist: dann steht dort, warum */
async function read(file: string, bytes: Uint8Array): Promise<Entry> {
  // Zuerst die Prüfsumme: pdf.js gibt die Bytes an einen anderen Prozess weiter, danach sind sie hier weg
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))].map((n) => n.toString(16).padStart(2, '0')).join('');
  const e: Entry = { file, size: bytes.length, hash, at: new Date(), invoice: null, pdf: null, pairs: [], findings: [], ran: [], quiet: 0 };
  const fail = (text: string, ask?: string) => e.findings.push({ level: 'format', rule: 'Datei', text, ask });
  try {
    let xml: string | null = null;
    if (String.fromCharCode(...bytes.slice(0, 1024)).includes('%PDF-')) {
      e.pdf = await openPdf(bytes);
      xml = e.pdf.xml;
      if (!xml) {
        fail('Das ist ein gewöhnliches PDF ohne Rechnungsdaten. Bis Ende 2026 darf jeder Lieferant noch so abrechnen, 2027 nur noch, wer im Vorjahr höchstens 800.000 € umgesetzt hat. Für Leistungen vor 2027 genügt ein PDF noch bis 30. Juni 2027. Danach bleiben Ausnahmen, zum Beispiel Kleinunternehmer und Beträge bis 250 €.', 'Ihre PDF-Datei enthält keine Rechnungsdaten. Bitte senden Sie die Rechnung als ZUGFeRD oder XRechnung, sobald Sie dazu verpflichtet sind.');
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
    e.findings = relax(e.findings, v);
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

/** Zahlcode nur, wenn Betrag und IBAN stimmen */
function code(v: Invoice) {
  const amount = cents(v.sum.due);
  return v.currency === 'EUR' && amount > 0 && ibanOk(v.pay.iban) ? giro({ name: v.pay.name || v.seller.name, iban: v.pay.iban, bic: v.pay.bic, amount, ref: v.pay.ref || v.number }) : null;
}

function letter(e: Entry) {
  const strong = e.findings.filter((f) => f.level !== 'hint');
  const asks = [...new Set((strong.length ? strong : e.findings).flatMap((f) => f.ask ?? []))];
  const v = e.invoice;
  return `Guten Tag,\n\n${v?.number ? `zu Ihrer Rechnung ${v.number}${v.date ? ` vom ${day(v.date)}` : ''}` : `zu Ihrer Datei ${e.file}`} haben wir eine Rückfrage:\n\n${asks.map((a) => `- ${a}`).join('\n')}\n\n${has(e, 'hint') && !has(e, 'error') && !has(e, 'format') ? 'Die Rechnung buchen wir trotzdem. Bitte berichtigen Sie das bei der nächsten.' : 'Bitte senden Sie uns eine berichtigte Rechnung.'}\n\nMit freundlichen Grüßen`;
}

/** Eine Zeile im Computerausdruck. Weicht das PDF ab, ist sie rot angestrichen. */
const row = ([label, value]: Row, e: Entry) => {
  const p = e.pairs.find((x) => x.label === label);
  return `<div class="row${p?.state === 'differs' ? ' wrong' : ''}"><dt>${esc(label)}</dt><dd>${esc(value)}${p?.state === 'differs' ? `<em>im PDF: ${esc(p.pdf)}</em>` : ''}</dd></div>`;
};
function printout(e: Entry) {
  const { head, lines, sums } = rows(e.invoice!);
  const files = attached(e);
  return `<dl>${head.map((r) => row(r, e)).join('')}</dl>
${lines.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Positionen"><table><thead><tr><th scope="col">Menge</th><th scope="col">Bezeichnung</th><th scope="col">Einzeln</th><th scope="col">Summe</th></tr></thead><tbody>
${lines.map((l) => `<tr><td>${esc(l.qty)}</td><td>${esc(l.name)}${l.note ? `<span class="note">${esc(l.note)}</span>` : ''}</td><td>${esc(l.price)}</td><td>${esc(l.net)}</td></tr>`).join('')}</tbody></table></div>` : ''}
<dl>${sums.map((r) => row(r, e)).join('')}</dl>
${files.length ? `<dl><div class="row"><dt>Anlagen</dt><dd>${files.map((f, i) => (f.open ? `<button type="button" class="link" data-file="${i}">${esc(f.name)}</button> ` : `${esc(f.name)} (diese Dateiart ist nicht zugelassen und wird hier nicht gespeichert)`)).join('<br>')}</dd></div></dl>` : ''}`;
}
/** Anlagen aus den Daten und aus dem PDF. Nur zum Speichern, und nur Dateiarten, die die Norm erlaubt. */
type File2 = { name: string; mime: string; open: (() => Promise<Uint8Array>) | null };
function attached(e: Entry): File2[] {
  const ending = (name: string, mime: string) => { const allowed = Object.entries(MIME).filter(([, m]) => m === mime).map(([x]) => x); return allowed.includes(name.split('.').at(-1)!.toLowerCase()) ? name : `${name}.${allowed[0]}`; };
  const inside = (e.invoice?.files ?? []).filter((f) => f.data).map((f): File2 => {
    const mime = f.mime.toLowerCase();
    return Object.values(MIME).includes(mime) ? { name: ending(safeName(f.name, 'anlage'), mime), mime, open: async () => Uint8Array.from(atob(f.data.replace(/\s/g, '')), (c) => c.charCodeAt(0)) } : { name: f.name, mime, open: null };
  });
  const beside = (e.pdf?.files ?? []).filter((f) => !inside.some((x) => x.name === safeName(f.name, 'anlage'))).map((f): File2 => { const mime = MIME[f.name.split('.').at(-1)!.toLowerCase()] ?? ''; return { name: safeName(f.name, 'anlage'), mime, open: mime ? f.read : null }; });
  return [...inside, ...beside];
}

/** Für Regeln der Norm gibt es eine eigene Seite im Fehlerlexikon */
const rule = (f: Finding) => (meaning(f.rule) ? `<a href="${HERE}fehler/${f.rule.toLowerCase()}/">${esc(f.rule)}</a>` : esc(f.rule));

async function show(i: number) {
  shown = i;
  const e = entries[i];
  const v = e.invoice;
  const kind = state(e);
  const qr = v && (kind === 'good' || kind === 'look') ? code(v) : null;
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
  <p class="keep"><button type="button" class="btn quiet" id="report">Prüfbericht speichern</button> <span>PDF mit Ergebnis und Prüfsumme, zum Ablegen neben der Rechnung</span></p>
  ${text ? `<div class="reply"><h3>Nachricht an den Lieferanten</h3><pre tabindex="0">${esc(text)}</pre><button type="button" class="btn" id="copy">Nachricht kopieren</button> ${v?.seller.mail ? `<a href="mailto:${encodeURIComponent(v.seller.mail)}?subject=${encodeURIComponent(`Rückfrage zu Rechnung ${v.number}`)}&body=${encodeURIComponent(text)}">Im E-Mail-Programm öffnen</a>` : ''}</div>` : ''}
</section>
${v || e.pdf ? `<div class="papers${e.pdf && v ? '' : ' single'}">
  ${e.pdf ? '<section aria-labelledby="sheet"><h2 id="sheet">Das sehen Sie im PDF</h2><div class="sheet"></div></section>' : ''}
  ${v ? `<section aria-labelledby="listing"><h2 id="listing">Das übernimmt Ihr Buchhaltungsprogramm</h2><div class="listing">${printout(e)}</div>${e.pdf ? '' : '<p class="below"><button type="button" class="btn quiet" id="readable">Als lesbares PDF speichern</button></p>'}</section>` : ''}
</div>` : ''}
${qr ? `<section class="pay"><div class="qr"></div><div><h2>Mit der Banking-App bezahlen</h2><p>Code in der App unter „Fotoüberweisung“ oder „QR-Code“ scannen. Empfänger, IBAN, Betrag und Verwendungszweck sind dann ausgefüllt. Vergleichen Sie die IBAN, bevor Sie freigeben.</p></div></section>` : ''}`;
  if (qr) {
    $('.qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
    const svg = $('.qr svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR-Code für die Überweisung');
  }
  const files = attached(e);
  document.querySelectorAll<HTMLElement>('[data-file]').forEach((b) => b.addEventListener('click', async () => { const f = files[Number(b.dataset.file)]; save(await f.open!(), f.mime, f.name); }));
  $('#report').addEventListener('click', (ev) => write(ev, async (m, f) => save(await m.report([e], f), 'application/pdf', `Prüfbericht ${safeName(v?.number || e.file, 'Rechnung')}.pdf`)));
  document.querySelector('#readable')?.addEventListener('click', (ev) => write(ev, async (m, f) => save(await m.readable(e, f), 'application/pdf', `${safeName(e.file.replace(/\.xml$/i, ''), 'Rechnung')} lesbar.pdf`)));
  document.querySelector('#copy')?.addEventListener('click', async (ev) => {
    await navigator.clipboard.writeText(text);
    (ev.target as HTMLElement).textContent = 'Kopiert';
  });
  book();
  const sheet = document.querySelector<HTMLElement>('.sheet');
  if (sheet && e.pdf) await e.pdf.draw(sheet);
}

/** Lädt die PDF-Erzeugung erst, wenn sie gebraucht wird */
async function write(ev: Event, make: (m: typeof import('./report.ts'), f: Awaited<ReturnType<typeof fonts>>) => Promise<void>) {
  const b = ev.target as HTMLButtonElement;
  const name = b.textContent;
  b.disabled = true;
  try {
    const [m, f] = await Promise.all([import('./report.ts'), fonts()]);
    await make(m, f);
  } catch (x) {
    console.warn(x);
    b.insertAdjacentHTML('afterend', '<em role="alert">Das hat nicht geklappt. Bitte noch einmal versuchen.</em>');
  }
  b.disabled = false;
  b.textContent = name;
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
  box.innerHTML = `<div class="head"><h2>Eingangsliste</h2><p>Davon zahlbar: ${esc(money(sum))}</p><button type="button" class="btn" id="csv">Als Tabelle speichern</button>${entries.length > 1 ? '<button type="button" class="btn quiet" id="reports">Prüfbericht für alle</button>' : ''}</div>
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
const sample = (name: string) => open([{ name, bytes: async () => (await fetch(`${HERE}beispiele/${name}`)).arrayBuffer() }]);
// Link auf ein Beispiel: #beispiel=andere-iban.pdf
const wanted = location.hash.match(/^#beispiel=([\w-]+\.(?:pdf|xml))$/)?.[1];
if (wanted) void sample(wanted);
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-sample], [data-show], #csv, #reports');
  if (el?.dataset.sample) void sample(el.dataset.sample);
  if (el?.dataset.show) void show(Number(el.dataset.show)).then(() => $('#view').scrollIntoView());
  if (el?.id === 'csv') save(csv(), 'text/csv', 'eingangsliste.csv');
  if (el?.id === 'reports') void write(e, async (m, f) => save(await m.report(entries, f), 'application/pdf', `Prüfbericht ${new Date().toLocaleDateString('de-DE')}.pdf`));
});
void offline();
