/** Seite „Schreiben“: das Formular ist das Blatt. Beim Erstellen läuft dieselbe Prüfung wie für fremde Rechnungen. */
import { cents, check, compare, day, mismatches, withOfficial } from './check.ts';
import { official } from './client.ts';
import { count } from './count.ts';
import { RAN } from './entry.ts';
import { fonts, safeName, save } from './files.ts';
import { cii, euro, german, KINDS, next, num, problems, routing, routingOk, totals, UNITS, type Attachment, type Draft, type Paid, type Problem } from './make.ts';
import { t } from './lang.ts';
import { offer } from './offer.ts';
import { offline } from './offline.ts';
import { decode, readXml, type Invoice } from './read.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const form = $<HTMLFormElement>('#bill');
const list = $('#items');
const paid = $('#paid');
let files: Attachment[] = [];
const done = $('#done');
const KEEP = 'rechnung-firma';
const GUARD = 'Eine neue Bankverbindung teilen wir nie per E-Mail mit. Weicht die IBAN ab, rufen Sie uns bitte vor dem Überweisen an.';
/** PDF-Erzeugung und Vorschau sind groß und werden erst beim ersten Bedarf geladen */
const heavy = () => import('./print.ts');
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const later = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return iso(d); };
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | RadioNodeList | null;
const set = (name: string, value: string) => { const f = field(name); if (f) f.value = value; };
const get = (name: string) => field(name)?.value ?? '';

function addRow(i = { name: '', qty: '1', unit: 'H87', price: '', rate: '19' }) {
  const li = document.createElement('li');
  li.innerHTML = `<label class="f"><span>${t('Bezeichnung')}</span><textarea data-k="name" rows="1" maxlength="500">${esc(i.name)}</textarea></label><label class="f"><span>${t('Menge')}</span><input data-k="qty" inputmode="decimal" value="${esc(i.qty)}"></label><label class="f"><span>${t('Einheit')}</span><select data-k="unit">${UNITS.map(([c, n]) => `<option value="${c}"${c === i.unit ? ' selected' : ''}>${t(n)}</option>`).join('')}</select></label><label class="f"><span>${t('Einzelpreis netto')}</span><input data-k="price" inputmode="decimal" value="${esc(i.price)}"></label><label class="f rate"><span>${t('USt.')}</span><select data-k="rate">${['19', '7', '0'].map((r) => `<option value="${r}"${r === i.rate ? ' selected' : ''}>${r} %</option>`).join('')}</select></label><output aria-label="${t('Summe der Position')}"></output><button type="button" class="drop-row" aria-label="${t('Position entfernen')}">${t('Entfernen')}</button>`;
  list.append(li);
  return li;
}
function addPaid(p: Paid = { number: '', date: '', net: '', tax: '' }) {
  const li = document.createElement('li');
  li.innerHTML = `<label class="f"><span>${t('Nummer der Abschlagsrechnung')}</span><input data-k="number" maxlength="60" value="${esc(p.number)}"></label><label class="f"><span>${t('vom')}</span><input data-k="date" type="date" value="${esc(p.date)}"></label><label class="f"><span>${t('Netto')}</span><input data-k="net" inputmode="decimal" value="${esc(p.net)}"></label><label class="f rate"><span>${t('Umsatzsteuer')}</span><input data-k="tax" inputmode="decimal" value="${esc(p.tax)}"></label><output aria-label="${t('Abschlag brutto')}"></output><button type="button" class="drop-row" aria-label="${t('Abschlag entfernen')}">${t('Entfernen')}</button>`;
  paid.append(li);
  return li;
}
const cells = (of: Element) => [...of.children].map((li) => Object.fromEntries([...li.querySelectorAll<HTMLInputElement>('[data-k]')].map((el) => [el.dataset.k, el.value])));
function draft(): Draft {
  const part = (who: string, keys: string[]) => Object.fromEntries(keys.map((k) => [k, get(`${who}.${k}`)]));
  return {
    format: get('format') as Draft['format'], mode: get('mode') as Draft['mode'], kind: get('kind') as Draft['kind'], ist: (field('ist') as HTMLInputElement).checked, works: (field('works') as HTMLInputElement).checked, order: get('order'), contract: get('contract'), files, paid: get('kind') === 'final' ? (cells(paid) as Paid[]) : [],
    seller: part('seller', ['name', 'street', 'zip', 'city', 'taxNo', 'vatId', 'person', 'phone', 'mail', 'iban', 'holder']) as Draft['seller'], buyer: part('buyer', ['name', 'street', 'zip', 'city', 'vatId', 'mail', 'ref']) as Draft['buyer'],
    ...(Object.fromEntries(['number', 'date', 'from', 'to', 'due', 'note', 'discount', 'prepaid', 'fixes', 'fixesDate'].map((k) => [k, get(k)])) as Pick<Draft, 'number' | 'date' | 'from' | 'to' | 'due' | 'note' | 'discount' | 'prepaid' | 'fixes' | 'fixesDate'>),
    items: cells(list) as Draft['items'],
  };
}
/** Summen sofort zeigen, und was für Behörden zusätzlich Pflicht ist */
function live() {
  if (get('kind') === 'final' && !paid.children.length) addPaid();
  const d = draft();
  const sum = totals(d);
  Object.assign(form.dataset, { format: d.format, mode: d.mode, kind: d.kind });
  [...paid.children].forEach((li, n) => { li.querySelector('output')!.textContent = sum.paid[n]?.gross ? euro(sum.paid[n].gross) : ''; });
  [...list.children].forEach((li, n) => { li.querySelector('output')!.textContent = num(d.items[n].price) === null || num(d.items[n].qty) === null ? '' : euro(sum.lines[n]); });
  const rows: [string, bigint, boolean?][] = [...(sum.discount ? [[t('Summe der Positionen'), sum.sum], [t('Rabatt {percent} %', { percent: german(sum.percent) }), -sum.discount]] as [string, bigint][] : []), [t('Netto'), sum.net], ...(d.mode === 'normal' ? sum.rates.map((r): [string, bigint] => [t('Umsatzsteuer {rate} %', { rate: r.rate }), r.tax]) : []), [t('Rechnungsbetrag'), sum.gross, true], ...(sum.paid.length ? [[t('Abzüglich Abschläge'), -sum.prepaid]] as [string, bigint][] : []), ...(sum.prepaid ? [[t('Noch zu zahlen'), sum.due, true]] as [string, bigint, boolean][] : [])];
  $('#sums').innerHTML = rows.map(([k, v, b]) => `<div${b ? ' class="total"' : ''}><dt>${k}</dt><dd>${euro(v)}</dd></div>`).join('');
}
function mark(list2: Problem[]) {
  form.querySelectorAll('.f em').forEach((e) => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach((e) => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
  let first: HTMLElement | undefined;
  for (const [name, text] of list2) {
    const [, table, row, key] = name.match(/^(items|paid)\.(\d+)\.(\w+)$/) ?? [];
    const el = key ? (table === 'paid' ? paid : list).children[Number(row)].querySelector<HTMLElement>(`[data-k=${key}]`)! : name === 'items' ? $('#add') : name === 'files' ? $('#attach') : (field(name) as HTMLInputElement);
    first ??= el;
    if (el.hasAttribute('aria-invalid') || !el.closest('.f')) continue;
    const id = `e-${name.replace(/\./g, '-')}`;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', id);
    el.closest('.f')!.insertAdjacentHTML('beforeend', `<em id="${id}">${esc(t(text))}</em>`);
    el.closest('details')?.setAttribute('open', '');
  }
  $('#missing').textContent = list2.length === 1 ? t('Eine Angabe fehlt oder stimmt nicht.') : list2.length ? t('{n} Angaben fehlen oder stimmen nicht.', { n: list2.length }) : '';
  first?.focus();
}
const remember = () => {
  try {
    if ($<HTMLInputElement>('#keep').checked) localStorage.setItem(KEEP, JSON.stringify({ seller: draft().seller, mode: get('mode') === 'small' ? 'small' : 'normal', ist: draft().ist }));
    else localStorage.removeItem(KEEP);
  } catch { /* Speicher gesperrt: dann merkt sich die Seite eben nichts */ }
};

async function create() {
  const d = draft();
  const wrong = problems(d);
  mark(wrong);
  done.replaceChildren();
  if (wrong.length) return;
  remember();
  const button = $<HTMLButtonElement>('#create');
  button.disabled = true;
  button.textContent = t('Wird geprüft');
  try {
    const xml = cii(d);
    const v = readXml(xml);
    const result = await official(xml);
    const { paper, unknown, openPdf } = await heavy();
    const type = await fonts();
    const odd = unknown(d, type.regular);
    if (odd.length) { $('#missing').textContent = t('Diese Zeichen lassen sich nicht drucken, bitte entfernen: {list}', { list: odd.slice(0, 10).join(' ') }); return; }
    const bytes = await paper(d, xml, type);
    const pdf = await openPdf(bytes.slice());
    // Berichtigungen dürfen zurückliegen, deshalb zählen hier nur echte Fehler
    const findings = [...withOfficial(check(v), result, v).findings, ...mismatches(compare(v, pdf.text))].filter((f) => f.level !== 'hint');
    const file = safeName(d.number, 'Rechnung');
    if (!findings.length) count('create');
    const xr = d.format === 'xrechnung';
    done.innerHTML = findings.length
      ? `<section class="verdict bad"><h2 tabindex="-1">${t('So noch nicht')}</h2><ul>${findings.map((f) => `<li class="error"><p>${esc(f.here ?? f.text)}</p><small>${esc(t(f.rule))}</small></li>`).join('')}</ul></section>`
      : `<section class="verdict good"><div><h2 tabindex="-1">${esc(t('{kind} {number} ist fertig', { kind: t(KINDS[d.kind][1]), number: d.number }))}</h2><p>${esc(d.buyer.name)}, <b>${euro(totals(d).due)}</b>, ${t('fällig am {date}', { date: day(d.due) })}</p></div>
${xr && routing(d.buyer.ref) && !routingOk(d.buyer.ref) ? `<p class="tax">${t('Die Prüfziffer der Leitweg-ID passt nicht. Bitte vergleichen Sie sie mit dem Auftrag, bevor Sie die Datei senden.')}</p>` : ''}
<p><button type="button" class="btn" id="save">${t(xr ? 'XRechnung speichern' : 'PDF mit Rechnungsdaten speichern')}</button></p>
<p>${t(xr ? 'Im Auftrag der Behörde steht, über welches Portal oder an welche E-Mail-Adresse Sie die Datei schicken.' : 'Schicken Sie genau diese Datei per E-Mail. Wer sie druckt und neu einscannt, verliert die Rechnungsdaten.')} ${t('Bewahren Sie sie acht Jahre lang auf. Sie dient auch als Vorlage für die nächste Rechnung.')}</p>
<p class="small">${t('Geprüft nach: {list}.', { list: result.ran.map((r) => t(RAN[r])).join(', ') })}</p>${offer()}</section>
<div class="papers single"><section><h2>${t(xr ? 'So liest es der Empfänger' : 'So sieht das PDF aus')}</h2><div class="sheet"></div></section></div>`;
    document.querySelector('#save')?.addEventListener('click', () => (xr ? save(xml, 'application/xml', `${file}.xml`) : save(bytes, 'application/pdf', `${file}.pdf`)));
    done.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
    done.scrollIntoView();
    const sheet = done.querySelector<HTMLElement>('.sheet');
    if (sheet) await pdf.draw(sheet);
  } catch (e) {
    console.warn(e);
    $('#missing').textContent = t('Das hat nicht geklappt. Bitte laden Sie die Seite neu, Ihre Eingaben können Sie vorher kopieren.');
  } finally {
    button.disabled = false;
    button.textContent = t('Rechnung erstellen');
  }
}

const account = (v: Invoice) => { set('seller.iban', v.pay.iban); set('seller.holder', v.pay.name === v.seller.name ? '' : v.pay.name); };
/** Eine frühere Rechnung füllt das Formular: Kunde und Positionen bleiben, Nummer und Daten rücken weiter */
function template(v: Invoice) {
  const cats = new Set(v.vat.map((r) => r.cat));
  set('mode', cats.has('AE') ? 'reverse' : cats.has('E') && /19 UStG|Kleinunternehmer/.test(v.vat.map((r) => r.reason).join() + v.notes.join()) ? 'small' : 'normal');
  set('format', /xrechnung/i.test(v.profile) ? 'xrechnung' : 'zugferd');
  set('kind', ['326', '386', '875'].includes(v.type) ? 'part' : 'invoice');
  (field('ist') as HTMLInputElement).checked = v.notes.some((n) => /vereinnahmten Entgelten/i.test(n));
  files = [];
  attached();
  paid.replaceChildren();
  for (const [who, p] of [['seller', v.seller], ['buyer', v.buyer]] as const) for (const k of ['name', 'street', 'zip', 'city', 'taxNo', 'vatId', 'person', 'phone', 'mail'] as const) set(`${who}.${k}`, p[k] || (who === 'seller' ? get(`seller.${k}`) : ''));
  account(v);
  set('buyer.ref', v.buyerRef);
  set('order', v.order);
  set('contract', v.more.find(([k]) => k === 'Vertrag')?.[1] ?? '');
  (field('works') as HTMLInputElement).checked = /^87[5-7]$/.test(v.type);
  set('number', next(v.number));
  const days = Math.round((Date.parse(v.due) - Date.parse(v.date)) / 864e5);
  set('date', later(0));
  set('due', later(days >= 0 && days < 366 ? days : 14));
  for (const k of ['from', 'to', 'prepaid', 'fixes', 'fixesDate']) set(k, '');
  // Sätze, die diese Seite selbst ergänzt, kommen bei der neuen Rechnung wieder von allein
  set('note', v.notes.filter((n) => !/^(Dies ist eine Abschlagsrechnung|Einzelheiten zur Leistung stehen in|Versteuerung nach vereinnahmten|Abgezogene Abschläge)/.test(n)).join('\n'));
  set('discount', cents(v.sum.allowances) > 0 ? german(BigInt(Math.round((cents(v.sum.allowances) / cents(v.sum.lines)) * 1e6))) : '');
  list.replaceChildren();
  for (const l of v.lines.filter((x) => x.counts)) {
    const price = Number(l.price) / (Number(l.base) || 1);
    addRow({ name: [l.name, l.note].filter(Boolean).join('\n'), qty: l.qty.replace('.', ','), unit: UNITS.some(([c]) => c === l.unit) ? l.unit : 'H87', price: String(Math.round(price * 1e4) / 1e4).replace('.', ','), rate: ['19', '7', '0'].includes(String(Number(l.rate))) ? String(Number(l.rate)) : '19' });
  }
  if (!list.children.length) addRow();
  live();
}
async function invoice(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const xml = String.fromCharCode(...bytes.slice(0, 1024)).includes('%PDF-') ? (await (await heavy()).openPdf(bytes)).xml : decode(bytes);
  if (!xml) throw new Error('ohne Daten');
  return readXml(xml);
}
/** Abschlagsrechnungen öffnen statt abtippen */
$('#paid-files').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const bad: string[] = [];
  const found: Invoice[] = [];
  for (const f of input.files!) await invoice(f).then((v) => found.push(v), () => bad.push(f.name));
  input.value = '';
  const known = new Set(cells(paid).map((p) => p.number));
  const amount = (s: string) => euro(BigInt(cents(s))).replace(/\s€$/, '');
  for (const li of [...paid.children]) if (![...li.querySelectorAll('input')].some((i) => i.value)) li.remove();
  for (const v of found.filter((x) => !known.has(x.number)).sort((a, b) => a.date.localeCompare(b.date))) addPaid({ number: v.number, date: v.date, net: amount(v.sum.net), tax: amount(v.sum.tax) });
  // Kunde und Firma stehen schon in den Abschlägen
  const last = found.at(-1);
  if (last) for (const who of ['seller', 'buyer'] as const) if (!get(`${who}.name`)) for (const k of ['name', 'street', 'zip', 'city', 'taxNo', 'vatId', 'person', 'phone', 'mail'] as const) set(`${who}.${k}`, last[who][k]);
  if (last && !get('seller.iban')) account(last);
  if (last && !get('buyer.ref')) set('buyer.ref', last.buyerRef);
  $('#from-paid').textContent = bad.length ? t('Ohne Rechnungsdaten: {list}. Bitte von Hand eintragen.', { list: bad.join(', ') }) : t('Übernommen.');
  live();
});
/** Anlagen */
function attached() {
  $('#attached').innerHTML = files.map((f, i) => `<li>${esc(f.name)} <small>${Math.max(1, Math.round(f.bytes.length / 1000)).toLocaleString('de-DE')} KB</small> <button type="button" class="drop-row" data-off="${i}" aria-label="${esc(t('{name} entfernen', { name: f.name }))}">${t('Entfernen')}</button></li>`).join('');
}
$('#attach').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  for (const f of input.files!) {
    // Jeder Dateiname darf nur einmal vorkommen (BR-DE-22)
    const [, stem, end] = safeName(f.name, 'Anlage').match(/^(.*?)(\.[^.]*)?$/)!;
    let name = stem + (end ?? '');
    for (let n = 2; files.some((x) => x.name.toLowerCase() === name.toLowerCase()); n++) name = `${stem} (${n})${end ?? ''}`;
    files.push({ name, bytes: new Uint8Array(await f.arrayBuffer()) });
  }
  input.value = '';
  attached();
});
$('#attached').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-off]');
  if (!b) return;
  files.splice(Number(b.dataset.off), 1);
  attached();
  $('#attach').focus();
});

$('#template').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  const say = $('#from-template');
  if (!file) return;
  try {
    template(await invoice(file));
    say.textContent = t('Übernommen. Bitte Nummer prüfen und das Leistungsdatum eintragen.');
    field('from') instanceof HTMLElement && (field('from') as HTMLInputElement).focus();
  } catch {
    say.textContent = t('In dieser Datei stecken keine Rechnungsdaten.');
  }
  input.value = '';
});

form.addEventListener('submit', (e) => { e.preventDefault(); void create(); });
form.addEventListener('input', (e) => {
  // Wer ein Feld ausfüllt, soll die alte Meldung nicht weiter sehen
  const el = e.target as HTMLElement;
  if (el.hasAttribute('aria-invalid')) {
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
    el.closest('.f')?.querySelector('em')?.remove();
  }
  if (!form.querySelector('[aria-invalid]')) $('#missing').textContent = '';
  // Umsatzsteuer eines Abschlags vorschlagen, solange niemand sie selbst eingetragen hat
  if (el.dataset.k === 'tax') el.dataset.own = 'true';
  if (el.dataset.k === 'net') {
    const tax = el.closest('li')!.querySelector<HTMLInputElement>('[data-k=tax]')!;
    const net = num((el as HTMLInputElement).value);
    if (!tax.dataset.own) tax.value = net === null ? '' : euro((net * 19n + 5000n) / 10_000n).replace(/\s€$/, '');
  }
  live();
});
$('#guard').addEventListener('click', () => {
  const note = field('note') as HTMLInputElement;
  if (!note.value.includes(GUARD)) note.value = [note.value.trim(), GUARD].filter(Boolean).join('\n');
  note.focus();
});
$('#add').addEventListener('click', () => { addRow().querySelector('textarea')!.focus(); live(); });
$('#add-paid').addEventListener('click', () => { addPaid().querySelector('input')!.focus(); live(); });
for (const [of, more, add] of [[list, '#add', addRow], [paid, '#add-paid', addPaid]] as const) of.addEventListener('click', (e) => {
  const li = (e.target as Element).closest('.drop-row')?.closest('li');
  if (!li) return;
  li.remove();
  if (!of.children.length) add();
  live();
  $(more).focus();
});
$('#keep').addEventListener('change', remember);

set('date', later(0));
set('due', later(14));
addRow();
try {
  const kept = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as { seller: Record<string, string>; mode: string; ist?: boolean } | null;
  if (kept) {
    for (const [k, v] of Object.entries(kept.seller)) set(`seller.${k}`, v);
    set('mode', kept.mode);
    (field('ist') as HTMLInputElement).checked = !!kept.ist;
    $<HTMLInputElement>('#keep').checked = true;
  }
} catch { /* nichts gemerkt */ }
// Link auf eine Art: #art=final
const kind = location.hash.match(/^#art=(\w+)$/)?.[1];
if (kind && Object.hasOwn(KINDS, kind)) set('kind', kind);
live();
void offline();
