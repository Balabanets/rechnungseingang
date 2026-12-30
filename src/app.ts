/** Seite „Prüfen“: Dateien öffnen, Ergebnis zeigen, Liste führen */
import { cents, check, compare, day, ibanOk, mismatches, money, relax, spaced, withOfficial, type Finding } from './check.ts';
import { official, warm } from './client.ts';
import { count } from './count.ts';
import { forged, has, RAN, state, tax, VERDICT, type Entry, type Given, type Source } from './entry.ts';
import { fonts, kind, safeName, save } from './files.ts';
import { giro } from './giro.ts';
import { FOLDER, LANG, say, t } from './lang.ts';
import { offer } from './offer.ts';
import { MIME } from './make.ts';
import { meaning } from './meaning.ts';
import * as memory from './memory.ts';
import { offline } from './offline.ts';
import { openPdf, warmPdf } from './pdf.ts';
import { decode, NotAnInvoice, readXml, type Invoice } from './read.ts';
import { rows, type Row } from './show.ts';

/** Stamm der Website: die Prüfung läuft auch auf Unterseiten */
const HERE = new URL('.', import.meta.url).href;
/** Dasselbe für Seiten in der Sprache dieser Seite */
const PAGES = HERE + FOLDER;
const entries: Entry[] = [];
let shown = -1;

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- Eine Datei lesen ----------
async function source(file: string, bytes: Uint8Array): Promise<Source> {
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))].map((n) => n.toString(16).padStart(2, '0')).join('');
  return { file, size: bytes.length, hash, blob: new Blob([bytes as BlobPart]) };
}
/** Was ein Mensch im PDF liest, gegen das, was das Programm übernimmt */
function both(e: Entry) {
  if (e.pdf!.text.replace(/\s/g, '').length < 40) {
    const text = say('Das PDF ist nur ein Bild ohne Text. Bitte vergleichen Sie Betrag und IBAN selbst.');
    e.own.push({ level: 'hint', rule: 'PDF und Daten', text: text.de, here: text.here });
  } else e.own.push(...mismatches((e.pairs = compare(e.invoice!, e.pdf!.text))));
}
/** Eine Datei wird immer zu einem Eintrag, auch wenn sie keine Rechnung ist: dann steht dort, warum */
async function read(f: Given, demo: boolean): Promise<Entry> {
  // Zuerst Prüfsumme und Kopie: pdf.js gibt die Bytes an einen anderen Prozess weiter, danach sind sie hier weg
  const e: Entry = { ...(await source(f.name, f.bytes)), at: new Date(), demo, group: f.group ?? '', mail: f.mail ?? null, invoice: null, pdf: null, pairs: [], beside: null, own: [], findings: [], bank: null, ran: [], quiet: 0 };
  const fail = (text = say(''), ask?: string) => { e.own.push({ level: 'format', rule: 'Datei', text: text.de, here: text.here, ask }); return e; };
  if (f.note) return fail(f.note);
  try {
    let xml: string | null = null;
    if (kind(f.name, f.bytes) === 'pdf') {
      e.pdf = await openPdf(f.bytes);
      xml = e.pdf.xml;
      if (!xml) return fail(say('Das ist ein gewöhnliches PDF ohne Rechnungsdaten. Bis Ende 2026 darf jeder Lieferant noch so abrechnen, 2027 nur noch, wer im Vorjahr höchstens 800.000 € umgesetzt hat. Für Leistungen vor 2027 genügt ein PDF noch bis 30. Juni 2027. Danach bleiben Ausnahmen, zum Beispiel Kleinunternehmer und Beträge bis 250 €.'), 'Ihre PDF-Datei enthält keine Rechnungsdaten. Bitte senden Sie die Rechnung als ZUGFeRD oder XRechnung, sobald Sie dazu verpflichtet sind.');
    } else if (/\.(jpe?g|png|gif|webp|heic|tiff?|docx?|xlsx?|od[ts]|rtf|txt)$/i.test(f.name)) return fail(say('Diese Dateiart enthält keine Rechnungsdaten. Eine E-Rechnung ist immer eine PDF- oder XML-Datei.'), 'Ihre Datei enthält keine Rechnungsdaten. Bitte senden Sie die Rechnung als ZUGFeRD oder XRechnung.');
    else xml = decode(f.bytes);
    const v = (e.invoice = readXml(xml));
    e.own = check(v);
    try {
      const result = await official(xml);
      ({ findings: e.own, quiet: e.quiet } = withOfficial(e.own, result, v));
      e.ran = result.ran;
    } catch (x) {
      console.warn(x);
      const text = say('Die Prüfung nach den amtlichen Regeln ließ sich nicht starten. Pflichtangaben und Summen sind trotzdem geprüft.');
      e.own.push({ level: 'hint', rule: 'Amtliche Regeln', text: text.de, here: text.here });
    }
    e.own = relax(e.own, v);
    if (e.pdf) both(e);
  } catch (x) {
    if (!(x instanceof NotAnInvoice)) console.warn(x);
    fail(x instanceof NotAnInvoice ? x.said : (x as Error)?.name === 'PasswordException' ? say('Das PDF ist mit einem Passwort geschützt und lässt sich nicht lesen.') : say('Die Datei lässt sich nicht lesen. Sie ist beschädigt oder keine PDF- oder XML-Datei.'), 'Die Datei ließ sich nicht lesen. Bitte senden Sie sie noch einmal.');
  }
  return e;
}
/** Kommt zu einer reinen XML-Rechnung das lesbare PDF als eigene Datei mit, gehören beide in einen Eintrag */
function together(list: Entry[]) {
  const stem = (s: string) => s.replace(/\.\w+$/, '').toLowerCase();
  const tight = (s: string) => s.replace(/\s/g, '').toUpperCase();
  const gone = new Set<Entry>();
  for (const p of list.filter((e) => e.pdf && !e.invoice)) {
    const text = tight(p.pdf!.text);
    const e = list.find((x) => {
      if (!x.invoice || x.pdf) return false;
      if (text.length < 40) return stem(x.file) === stem(p.file);
      return !!x.invoice.number && text.includes(tight(x.invoice.number)) && (stem(x.file) === stem(p.file) || (!!x.group && x.group === p.group) || compare(x.invoice, p.pdf!.text).some((y) => y.label === 'Brutto' && y.state === 'same'));
    });
    if (!e) continue;
    Object.assign(e, { pdf: p.pdf, beside: { file: p.file, blob: p.blob, size: p.size, hash: p.hash } });
    both(e);
    gone.add(p);
  }
  return list.filter((e) => !gone.has(e));
}

// ---------- Merkbuch ----------
/** Im Rahmen auf fremden Websites gibt es kein Merkbuch */
const NOTES = !!document.querySelector('#memory');
let book = (NOTES && memory.load()) || memory.empty();
let keep = NOTES && memory.load() !== null;
/** Vorgeschichte der Beispiele: ihr Lieferant ist schon bekannt */
let past = memory.empty();
let trouble = '';
/** Dateien, deren Lieferanten jemand in dieser Sitzung vergessen wollte */
const skip = new Set<string>();
/** Vergleicht alle offenen Rechnungen miteinander und mit dem Merkbuch */
function weigh() {
  if (keep) book = memory.load() ?? book;
  const order = ['error', 'format', 'hint'];
  for (const demo of [true, false]) {
    const group = entries.filter((e) => e.demo === demo).map((e) => ({ e, c: memory.toCase(e) }));
    const cases = group.flatMap((x) => x.c ?? []);
    for (const { e, c } of group) {
      const more = c ? memory.judge(cases, cases.indexOf(c), demo ? past : book, keep && !demo) : null;
      e.findings = [...(more?.findings ?? []), ...e.own].sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
      e.bank = more?.bank ?? null;
    }
  }
}
function remember() {
  if (!keep) return;
  const bills = entries.filter((e) => !e.demo && !skip.has(e.hash)).flatMap((e) => { const c = memory.toCase(e); return c ? { ...c.bill, ...(forged(e) && { doubt: true }) } : []; });
  try {
    memory.store(memory.merge(memory.load() ?? memory.empty(), { bills, sure: book.sure }));
    book = memory.load() ?? book;
    trouble = '';
  } catch (x) {
    console.warn(x);
    trouble = t('Das Merkbuch lässt sich nicht speichern. Der Speicher dieses Browsers ist voll oder gesperrt.');
  }
}
/** Jemand hat beim Lieferanten angerufen: IBAN oder Absender gelten ab jetzt */
function confirmed(what: string) {
  const e = entries[shown];
  const { bill } = memory.toCase(e)!;
  if (keep) book = memory.load() ?? book;
  (e.demo ? past : book).sure.push(...(what === 'iban' ? bill.ibans : [bill.sender]).map((value) => ({ name: bill.name, vatId: bill.vatId, taxNo: bill.taxNo, value, at: new Date().toISOString() })));
  remember();
  redo();
}
function forget(i: number) {
  const { all } = memory.suppliers(book)[i];
  for (const e of entries) { const c = memory.toCase(e); if (c && all.some((w) => memory.same(w, c.bill))) skip.add(e.hash); }
  book = memory.forget(book, all);
  memory.store(book);
  redo();
}
function turn(on: boolean) {
  keep = on;
  if (on) { void navigator.storage?.persist?.(); remember(); if (trouble) keep = false; } else { memory.drop(); book = memory.empty(); trouble = ''; }
  redo();
}
function redo() { weigh(); remember(); if (shown >= 0) show(shown); else notebook(); }
addEventListener('storage', (e) => {
  if (!NOTES || (e.key !== memory.KEY && e.key !== null)) return;
  const now = memory.load();
  keep = !!now;
  book = now ?? memory.empty();
  weigh();
  if (shown >= 0) show(shown); else notebook();
});
function notebook() {
  const box = document.querySelector<HTMLElement>('#memory');
  if (!box) return;
  const open = box.querySelector('details')?.open;
  box.hidden = !keep && !entries.some((e) => !e.demo);
  const list = keep ? memory.suppliers(book) : [];
  box.innerHTML = `<div class="head"><h2>${t('Merkbuch')}</h2><p>${keep ? t('Lieferanten: {n}, Rechnungen: {m}', { n: list.length, m: book.bills.length }) : ''}</p>${keep ? `<button type="button" class="btn quiet" id="keep-save">${t('Als Datei sichern')}</button>` : `<button type="button" class="btn quiet" id="keep-on">${t('Merkbuch einschalten')}</button>`} <span class="pick"><label class="link" for="keep-load">${t('Sicherung einlesen')}</label><input class="sr" type="file" id="keep-load" accept=".json,application/json"></span></div>
${trouble ? `<p class="trouble" role="alert">${esc(trouble)}</p>` : ''}
${list.length ? `<details${open ? ' open' : ''}><summary>${t('Lieferanten ansehen')}</summary><div class="scroll" tabindex="0" role="region" aria-label="${t('Merkbuch')}"><table><thead><tr><th scope="col">${t('Lieferant')}</th><th scope="col">${t('Rechnungen')}</th><th scope="col">${t('Zuletzt')}</th><th scope="col">IBAN</th><td></td></tr></thead><tbody>
${list.map((s, i) => `<tr><td>${esc(s.name)}</td><td>${s.bills}</td><td>${esc(day(s.last.slice(0, 10)))}</td><td>${s.ibans.map((x) => esc(spaced(x))).join('<br>')}</td><td><button type="button" data-forget="${i}" aria-label="${esc(t('{name} vergessen', { name: s.name }))}">${t('Vergessen')}</button></td></tr>`).join('')}</tbody></table></div></details>` : ''}
<p class="small">${keep ? `${t('Es liegt nur in diesem Browser. Wer die Browserdaten löscht, löscht auch das Merkbuch, und Safari räumt nach sieben Tagen ohne Besuch selbst auf. Sichern Sie es deshalb ab und zu als Datei.')} <button type="button" class="link" id="keep-off">${t('Ausschalten und alles löschen')}</button>` : t('Es merkt sich Lieferanten, ihre IBAN und die Rechnungsnummern. Dann fällt auf, wenn ein Lieferant plötzlich eine andere Bankverbindung nennt oder eine Rechnung zum zweiten Mal kommt. Alles bleibt in diesem Browser.')}</p>`;
}

// ---------- Ergebnis ----------
/** Zahlcode nur, wenn Betrag und IBAN stimmen */
function code(v: Invoice) {
  const amount = cents(v.sum.due);
  return v.currency === 'EUR' && amount > 0 && ibanOk(v.pay.iban) ? giro({ name: v.pay.name || v.seller.name, iban: v.pay.iban, bic: v.pay.bic, amount, ref: v.pay.ref || v.number }) : null;
}
/** Immer deutsch: die Nachricht geht an den Lieferanten */
function letter(e: Entry) {
  const strong = e.findings.filter((f) => f.level !== 'hint');
  const asks = [...new Set((strong.length ? strong : e.findings).flatMap((f) => f.ask ?? []))];
  const v = e.invoice;
  return `Guten Tag,\n\n${v?.number ? `zu Ihrer Rechnung ${v.number}${v.date ? ` vom ${day(v.date)}` : ''}` : `zu Ihrer Datei ${e.file}`} haben wir eine Rückfrage:\n\n${asks.map((a) => `- ${a}`).join('\n')}\n\n${has(e, 'hint') && !has(e, 'error') && !has(e, 'format') ? 'Die Rechnung buchen wir trotzdem. Bitte berichtigen Sie das bei der nächsten.' : 'Bitte senden Sie uns eine berichtigte Rechnung.'}\n\nMit freundlichen Grüßen`;
}
/** Eine Zeile im Computerausdruck. Weicht das PDF ab, ist sie rot angestrichen. */
const row = ([label, value]: Row, e: Entry) => {
  const p = e.pairs.find((x) => x.label === label);
  return `<div class="row${p?.state === 'differs' ? ' wrong' : ''}"><dt>${esc(t(label))}</dt><dd>${esc(value)}${p?.state === 'differs' ? `<em>${esc(t('im PDF: {value}', { value: p.pdf }))}</em>` : ''}</dd></div>`;
};
function printout(e: Entry) {
  const { head, lines, sums } = rows(e.invoice!, t);
  const files = attached(e);
  return `<dl>${head.map((r) => row(r, e)).join('')}</dl>
${lines.length ? `<div class="scroll" tabindex="0" role="region" aria-label="${t('Positionen')}"><table><thead><tr>${['Menge', 'Bezeichnung', 'Einzeln', 'Summe'].map((x) => `<th scope="col">${t(x)}</th>`).join('')}</tr></thead><tbody>
${lines.map((l) => `<tr><td>${esc(l.qty)}</td><td>${esc(l.name)}${l.note ? `<span class="note">${esc(l.note)}</span>` : ''}</td><td>${esc(l.price)}</td><td>${esc(l.net)}</td></tr>`).join('')}</tbody></table></div>` : ''}
<dl>${sums.map((r) => row(r, e)).join('')}</dl>
${files.length ? `<dl><div class="row"><dt>${t('Anlagen')}</dt><dd>${files.map((f, i) => (f.open ? `<button type="button" class="link" data-file="${i}">${esc(f.name)}</button> ` : `${esc(f.name)} (${t('diese Dateiart ist nicht zugelassen und wird hier nicht gespeichert')})`)).join('<br>')}</dd></div></dl>` : ''}`;
}
/** Anlagen aus den Daten und aus dem PDF. Nur zum Speichern, und nur Dateiarten, die die Norm erlaubt. */
type Annex = { name: string; mime: string; open: (() => Promise<Uint8Array>) | null };
function attached(e: Entry): Annex[] {
  const ending = (name: string, mime: string) => { const allowed = Object.entries(MIME).filter(([, m]) => m === mime).map(([x]) => x); return allowed.includes(name.split('.').at(-1)!.toLowerCase()) ? name : `${name}.${allowed[0]}`; };
  const inside = (e.invoice?.files ?? []).filter((f) => f.data).map((f): Annex => {
    const mime = f.mime.toLowerCase();
    return Object.values(MIME).includes(mime) ? { name: ending(safeName(f.name, 'anlage'), mime), mime, open: async () => Uint8Array.from(atob(f.data.replace(/\s/g, '')), (c) => c.charCodeAt(0)) } : { name: f.name, mime, open: null };
  });
  const beside = (e.pdf?.files ?? []).filter((f) => !inside.some((x) => x.name === safeName(f.name, 'anlage'))).map((f): Annex => { const mime = MIME[f.name.split('.').at(-1)!.toLowerCase()] ?? ''; return { name: safeName(f.name, 'anlage'), mime, open: mime ? f.read : null }; });
  return [...inside, ...beside];
}
/** Für Regeln der Norm gibt es eine eigene Seite im Fehlerlexikon */
const rule = (f: Finding) => (meaning(f.rule) ? `<a href="${PAGES}fehler/${f.rule.toLowerCase()}/">${esc(f.rule)}</a>` : esc(t(f.rule)));

function show(i: number) {
  shown = i;
  const e = entries[i];
  const v = e.invoice;
  const result = state(e);
  const qr = v && (result === 'good' || result === 'look') ? code(v) : null;
  const text = e.findings.some((f) => f.ask) && !forged(e) ? letter(e) : '';
  const note = tax(e);
  const facts = [
    e.ran.length ? t('Geprüft nach: {list}.', { list: e.ran.map((r) => t(RAN[r])).join(', ') }) : '',
    e.quiet ? t('Hinweise ohne Folgen, die nur den Programmierer des Lieferanten angehen: {n}.', { n: e.quiet }) : '',
    e.mail?.from ? t('Aus der E-Mail von {from}.', { from: e.mail.from }) : '',
    e.beside ? t('Das PDF lag als eigene Datei dabei: {file}. Gebucht wird die XML-Datei.', { file: e.beside.file }) : '',
  ].filter(Boolean).join(' ');
  $('#view').innerHTML = `
<section class="verdict ${result}" aria-labelledby="verdict">
  <div><h2 id="verdict" tabindex="-1">${t(VERDICT[result])}</h2><p>${v ? `${esc(v.seller.name || t('Unbekannter Lieferant'))}, ${esc(v.number)}, <b>${esc(money(v.sum.due || v.sum.gross, v.currency))}</b>${v.due ? `, ${esc(t('fällig am {date}', { date: day(v.due) }))}` : ''}` : esc(e.file)}</p></div>
  ${e.findings.length ? `<ul>${e.findings.map((f) => `<li class="${f.level}"><p>${esc(f.here ?? f.text)}</p><small>${rule(f)}</small>${f.act ? `<p class="below"><button type="button" class="btn quiet" data-sure="${f.act}">${t('Ich habe angerufen, das stimmt')}</button></p>` : ''}</li>`).join('')}</ul>` : `<p class="fine">${t(e.pdf ? 'Alle Pflichtangaben sind da, die Summen stimmen, PDF und Daten sagen dasselbe.' : 'Alle Pflichtangaben sind da, die Summen stimmen.')}</p>`}
  ${forged(e) ? `<p><a href="${PAGES}gefaelschte-rechnung/">${t('So gehen Sie bei einer falschen IBAN vor')}</a></p>` : ''}
  ${e.bank ? `<p class="bank">${esc(e.bank.here)}</p>` : ''}
  ${note ? `<p class="tax">${esc(note.here)}</p>` : ''}
  ${facts ? `<p class="small">${esc(facts)}</p>` : ''}
  <p class="keep"><button type="button" class="btn quiet" id="report">${t('Prüfbericht speichern')}</button> <span>${t('PDF mit Ergebnis und Prüfsumme, zum Ablegen neben der Rechnung')}</span></p>
  ${text ? `<div class="reply"><h3>${t('Nachricht an den Lieferanten')}</h3>${LANG === 'de' ? '' : `<p class="small">${t('Auf Deutsch, damit Sie sie gleich verschicken können.')}</p>`}<pre tabindex="0" lang="de">${esc(text)}</pre><button type="button" class="btn" id="copy">${t('Nachricht kopieren')}</button> ${v?.seller.mail ? `<a href="mailto:${encodeURIComponent(v.seller.mail)}?subject=${encodeURIComponent(`Rückfrage zu Rechnung ${v.number}`)}&body=${encodeURIComponent(text)}">${t('Im E-Mail-Programm öffnen')}</a>` : ''}</div>` : ''}
</section>
${v || e.pdf ? `<div class="papers${e.pdf && v ? '' : ' single'}">
  ${e.pdf ? `<section aria-labelledby="sheet"><h2 id="sheet">${t('Das sehen Sie im PDF')}</h2><div class="sheet"></div></section>` : ''}
  ${v ? `<section aria-labelledby="listing"><h2 id="listing">${t('Das übernimmt Ihr Buchhaltungsprogramm')}</h2><div class="listing">${printout(e)}</div>${e.pdf ? '' : `<p class="below"><button type="button" class="btn quiet" id="readable">${t('Als lesbares PDF speichern')}</button></p>`}</section>` : ''}
</div>` : ''}
${offer()}
${qr ? `<section class="pay"><div class="qr"></div><div><h2>${t('Mit der Banking-App bezahlen')}</h2><p>${t('Code in der App unter „Fotoüberweisung“ oder „QR-Code“ scannen. Empfänger, IBAN, Betrag und Verwendungszweck sind dann ausgefüllt. Vergleichen Sie die IBAN, bevor Sie freigeben.')}</p></div></section>` : ''}`;
  if (qr) {
    $('.qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
    const svg = $('.qr svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('QR-Code für die Überweisung'));
  }
  const files = attached(e);
  document.querySelectorAll<HTMLElement>('[data-file]').forEach((b) => b.addEventListener('click', async () => { const f = files[Number(b.dataset.file)]; save(await f.open!(), f.mime, f.name); }));
  $('#report').addEventListener('click', (ev) => write(ev, async (m, f) => save(await m.report([e], f), 'application/pdf', `Prüfbericht ${safeName(v?.number || e.file, 'Rechnung')}.pdf`)));
  document.querySelector('#readable')?.addEventListener('click', (ev) => write(ev, async (m, f) => save(await m.readable(e, f), 'application/pdf', `${safeName(e.file.replace(/\.xml$/i, ''), 'Rechnung')} lesbar.pdf`)));
  document.querySelector('#copy')?.addEventListener('click', async (ev) => {
    const b = ev.target as HTMLElement;
    // In fremden Rahmen kann die Zwischenablage gesperrt sein: dann ist der Text schon markiert
    try { await navigator.clipboard.writeText(text); b.textContent = t('Kopiert'); } catch { getSelection()!.selectAllChildren($('.reply pre')); b.textContent = t('Markiert, jetzt mit Strg+C kopieren'); }
  });
  listing();
  notebook();
  const sheet = document.querySelector<HTMLElement>('.sheet');
  if (sheet && e.pdf) e.pdf.draw(sheet).catch((x) => console.warn(x));
}

/** Lädt die PDF-Erzeugung erst, wenn sie gebraucht wird */
async function write(ev: Event, make: (m: typeof import('./report.ts'), f: Awaited<ReturnType<typeof fonts>>) => Promise<void>) {
  const b = ev.target as HTMLButtonElement;
  b.disabled = true;
  try {
    const [m, f] = await Promise.all([import('./report.ts'), fonts()]);
    await make(m, f);
    count('save');
  } catch (x) {
    console.warn(x);
    b.insertAdjacentHTML('afterend', `<em role="alert">${t('Das hat nicht geklappt. Bitte noch einmal versuchen.')}</em>`);
  }
  b.disabled = false;
}

// ---------- Eingangsliste ----------
/** Beispiele zählen nicht mit, sobald echte Rechnungen da sind */
const real = () => (entries.some((e) => !e.demo) ? entries.filter((e) => !e.demo) : entries);
/** Tabellenzeile für Excel: deutsches Format, und nichts, was Excel als Formel ausführen würde */
const csvCell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) && !/^-?[\d.,]+$/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
const plain = (s: string) => (s ? (cents(s) / 100).toFixed(2).replace('.', ',') : '');
/** `at` sagt, wo die Dateien im Paket liegen */
function csv(at?: Map<Source, string>) {
  const head = ['Lieferant', 'Rechnungsnummer', 'Datum', 'Fällig', 'Netto', 'Umsatzsteuer', 'Brutto', 'Zahlbetrag', 'Währung', 'IBAN', 'USt-IdNr.', 'Ergebnis', 'Befunde', 'Datei', 'PDF dazu', 'SHA-256'];
  const lines = real().map((e) => {
    const v = e.invoice;
    return [...(v ? [v.seller.name, v.number, day(v.date), day(v.due), plain(v.sum.net), plain(v.sum.tax), plain(v.sum.gross), plain(v.sum.due), v.currency, v.pay.iban, v.seller.vatId] : Array<string>(11).fill('')),
      VERDICT[state(e)], e.findings.map((f) => f.text).join(' | '), at?.get(e) ?? e.file, e.beside ? (at?.get(e.beside) ?? e.beside.file) : '', e.hash];
  });
  return `\ufeff${[head, ...lines].map((r) => r.map(csvCell).join(';')).join('\r\n')}\r\n`;
}
function listing() {
  const box = $('#book');
  box.hidden = !entries.length;
  const sum = real().reduce((a, e) => a + (e.invoice?.currency === 'EUR' && ['good', 'look'].includes(state(e)) ? cents(e.invoice.sum.due) || 0 : 0), 0);
  box.innerHTML = `<div class="head"><h2>${t('Eingangsliste')}</h2><p>${esc(t('Davon zahlbar: {sum}', { sum: money(sum) }))}</p><button type="button" class="btn" id="pack">${t('Paket für den Steuerberater')}</button><button type="button" class="btn quiet" id="csv">${t('Als Tabelle speichern')}</button>${entries.length > 1 ? `<button type="button" class="btn quiet" id="reports">${t('Prüfbericht für alle')}</button>` : ''}</div>
<div class="scroll" tabindex="0" role="region" aria-label="${t('Eingangsliste')}"><table><thead><tr>${['Ergebnis', 'Lieferant', 'Nummer', 'Datum', 'Fällig', 'Betrag'].map((x) => `<th scope="col">${t(x)}</th>`).join('')}</tr></thead><tbody>
${entries.map((e, i) => `<tr${i === shown ? ' aria-current="true"' : ''}><td><button type="button" data-show="${i}" class="${state(e)}">${t(VERDICT[state(e)])}</button></td><td>${esc(e.invoice?.seller.name || e.file)}${e.demo ? ` <small>${t('Beispiel')}</small>` : ''}</td><td>${esc(e.invoice?.number ?? '')}</td><td>${esc(day(e.invoice?.date ?? ''))}</td><td>${esc(day(e.invoice?.due ?? ''))}</td><td>${esc(e.invoice ? money(e.invoice.sum.due || e.invoice.sum.gross, e.invoice.currency) : '')}</td></tr>`).join('')}</tbody></table></div>
<p class="small">${t('Das Paket ist eine ZIP-Datei: die unveränderten Rechnungen unter klaren Namen, diese Liste und der Prüfbericht.')} ${t('Die Liste gibt es nur, solange diese Seite offen ist.')}</p>`;
}

// ---------- Dateien annehmen ----------
type Loader = { name: string; bytes: () => Promise<ArrayBuffer> };
async function take(files: Loader[], demo: boolean) {
  const progress = $('#progress');
  document.body.classList.add('busy');
  try {
    const list: Given[] = [];
    for (const f of files) {
      const given: Given = { name: f.name, bytes: new Uint8Array(await f.bytes()) };
      list.push(...(['zip', 'eml', 'msg'].includes(kind(given.name, given.bytes)) ? await (await import('./unpack.ts')).unpack(given) : [given]));
    }
    const fresh: Entry[] = [];
    for (const [i, g] of list.entries()) {
      if (list.length > 2) progress.textContent = t('Datei {i} von {n} wird geprüft', { i: i + 1, n: list.length });
      fresh.push(await read(g, demo));
    }
    count(demo ? 'sample' : fresh.every((e) => !e.invoice) ? 'unread' : 'check');
    if (!demo) entries.splice(0, entries.length, ...entries.filter((e) => !e.demo));
    const first = entries.length;
    entries.push(...together(fresh));
    weigh();
    remember();
    progress.textContent = '';
    show(first);
    $('#verdict').focus({ preventScroll: true });
    $('#view').scrollIntoView();
  } catch (x) {
    console.warn(x);
    progress.textContent = t('Das hat nicht geklappt. Bitte laden Sie die Seite neu und versuchen Sie es noch einmal.');
  }
  document.body.classList.remove('busy');
}
/** Was während einer Prüfung dazukommt, wartet, bis sie fertig ist */
let last = Promise.resolve();
const open = (files: Loader[], demo = false) => (last = last.then(() => (files.length ? take(files, demo) : undefined)));
const local = (list: Iterable<File>) => open([...list].map((f) => ({ name: f.name, bytes: () => f.arrayBuffer() })));
/** Auch ganze Ordner: daraus nur, was eine Rechnung enthalten kann */
async function dropped(data: DataTransfer): Promise<File[]> {
  const files = [...data.files];
  const roots = [...data.items].map((i) => i.webkitGetAsEntry?.()).filter((x) => !!x);
  if (!roots.some((r) => r.isDirectory)) return files;
  const out: File[] = [];
  const walk = async (x: FileSystemEntry, inside: boolean): Promise<void> => {
    if (x.isFile) {
      if (!inside || /\.(pdf|xml|eml|msg|zip|dat|bin)$/i.test(x.name)) out.push(await new Promise<File>((ok, no) => (x as FileSystemFileEntry).file(ok, no)));
      return;
    }
    const reader = (x as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const some = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
      if (!some.length) return;
      for (const y of some) await walk(y, true);
    }
  };
  for (const r of roots) await walk(r, false);
  return out;
}

$<HTMLInputElement>('#files').addEventListener('change', (e) => { const el = e.target as HTMLInputElement; void local(el.files!).then(() => (el.value = '')); });
for (const type of ['dragover', 'dragleave', 'drop']) document.addEventListener(type, (e) => {
  e.preventDefault();
  $('#drop').classList.toggle('over', type === 'dragover');
  if (type === 'drop') void dropped((e as DragEvent).dataTransfer!).then(local);
});
document.addEventListener('paste', (e) => {
  const data = e.clipboardData!;
  const text = data.getData('text/plain').trim();
  if (data.files.length) void local(data.files);
  else if (text.startsWith('<')) void open([{ name: 'eingefügt.xml', bytes: async () => new TextEncoder().encode(text.replace(/^(<\?xml[^>]*?) encoding=["'][^"']*["']/, '$1')).buffer }]);
});
async function sample(name: string) {
  if (!past.bills.length) past = memory.parse(await (await fetch(`${HERE}beispiele/merkbuch.json`)).text()) ?? past;
  await open([{ name, bytes: async () => (await fetch(`${HERE}beispiele/${name}`)).arrayBuffer() }], true);
}
// Link auf ein Beispiel: #beispiel=andere-iban.pdf
// Wer Daten sparen will, lädt erst, wenn er eine Datei öffnet
const idle = globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300));
const ahead = () => idle(() => { if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) void warm().then(warmPdf); });
if (document.readyState === 'complete') ahead(); else addEventListener('load', ahead, { once: true });
const wanted = location.hash.match(/^#beispiel=([\w-]+\.(?:pdf|xml|eml))$/)?.[1];
if (wanted) void sample(wanted);
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('button');
  if (el?.dataset.sample) void sample(el.dataset.sample);
  if (el?.dataset.show) { show(Number(el.dataset.show)); $('#view').scrollIntoView(); }
  if (el?.dataset.sure) { confirmed(el.dataset.sure); $('#verdict').focus(); }
  if (el?.dataset.forget) forget(Number(el.dataset.forget));
  if (el?.id === 'keep-on') turn(true);
  if (el?.id === 'keep-off' && confirm(t('Alle gemerkten Lieferanten und Rechnungen löschen? Das lässt sich nicht zurücknehmen.'))) turn(false);
  if (el?.id === 'keep-save') save(memory.write(book), 'application/json', `merkbuch-${new Date().toLocaleDateString('sv-SE')}.json`);
  if (el?.id === 'csv') { save(csv(), 'text/csv', 'eingangsliste.csv'); count('save'); }
  if (el?.id === 'reports') void write(e, async (m, f) => save(await m.report(real(), f), 'application/pdf', `Prüfbericht ${new Date().toLocaleDateString('de-DE')}.pdf`));
  if (el?.id === 'pack') void write(e, async (m, f) => {
    const { pack, places } = await import('./pack.ts');
    const at = places(real());
    save(await pack(at, { 'Eingangsliste.csv': new TextEncoder().encode(csv(at)), 'Prüfbericht.pdf': await m.report(real(), f) }), 'application/zip', `Rechnungen ${new Date().toLocaleDateString('sv-SE')}.zip`);
  });
});
document.addEventListener('change', async (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id !== 'keep-load' || !el.files?.[0]) return;
  const old = memory.parse(await el.files[0].text());
  if (!old) { trouble = t('Diese Datei ist keine Sicherung des Merkbuchs.'); return notebook(); }
  try { memory.store(memory.merge(memory.load() ?? memory.empty(), old)); } catch { /* remember() meldet es gleich */ }
  turn(true);
});
notebook();
void offline();
