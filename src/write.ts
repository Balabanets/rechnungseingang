/** Seite „Schreiben“: das Formular ist das Blatt. Beim Erstellen läuft dieselbe Prüfung wie für fremde Rechnungen. */
import { cents, check, compare, day, mismatches, withOfficial } from './check.ts';
import { official, RAN } from './client.ts';
import { cii, euro, german, next, num, problems, routing, routingOk, totals, UNITS, type Draft, type Problem } from './make.ts';
import { decode, readXml, type Invoice } from './read.ts';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const form = $<HTMLFormElement>('#bill');
const list = $('#items');
const done = $('#done');
const KEEP = 'rechnung-firma';
/** PDF-Erzeugung und Vorschau sind groß und werden erst beim ersten Bedarf geladen */
const heavy = () => import(new URL('paper.js', import.meta.url).href) as Promise<typeof import('./print.ts')>;
const font = async (name: string) => new Uint8Array(await (await fetch(new URL(`fonts/${name}.ttf`, import.meta.url))).arrayBuffer());
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const later = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return iso(d); };
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | RadioNodeList | null;
const set = (name: string, value: string) => { const f = field(name); if (f) f.value = value; };
const get = (name: string) => field(name)?.value ?? '';

function addRow(i = { name: '', qty: '1', unit: 'H87', price: '', rate: '19' }) {
  const li = document.createElement('li');
  li.innerHTML = `<label class="f"><span>Bezeichnung</span><textarea data-k="name" rows="1" maxlength="500">${esc(i.name)}</textarea></label><label class="f"><span>Menge</span><input data-k="qty" inputmode="decimal" value="${esc(i.qty)}"></label><label class="f"><span>Einheit</span><select data-k="unit">${UNITS.map(([c, n]) => `<option value="${c}"${c === i.unit ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="f"><span>Einzelpreis netto</span><input data-k="price" inputmode="decimal" value="${esc(i.price)}"></label><label class="f rate"><span>USt.</span><select data-k="rate">${['19', '7', '0'].map((r) => `<option value="${r}"${r === i.rate ? ' selected' : ''}>${r} %</option>`).join('')}</select></label><output aria-label="Summe der Position"></output><button type="button" class="drop-row" aria-label="Position entfernen">Entfernen</button>`;
  list.append(li);
  return li;
}
function draft(): Draft {
  const part = (who: string, keys: string[]) => Object.fromEntries(keys.map((k) => [k, get(`${who}.${k}`)]));
  return {
    format: get('format') as Draft['format'], mode: get('mode') as Draft['mode'],
    seller: part('seller', ['name', 'street', 'zip', 'city', 'taxNo', 'vatId', 'person', 'phone', 'mail', 'iban']) as Draft['seller'], buyer: part('buyer', ['name', 'street', 'zip', 'city', 'vatId', 'mail', 'ref']) as Draft['buyer'],
    ...(Object.fromEntries(['number', 'date', 'from', 'to', 'due', 'note', 'discount', 'prepaid', 'fixes', 'fixesDate'].map((k) => [k, get(k)])) as Pick<Draft, 'number' | 'date' | 'from' | 'to' | 'due' | 'note' | 'discount' | 'prepaid' | 'fixes' | 'fixesDate'>),
    items: [...list.children].map((li) => Object.fromEntries([...li.querySelectorAll<HTMLInputElement>('[data-k]')].map((el) => [el.dataset.k, el.value])) as Draft['items'][number]),
  };
}
/** Summen sofort zeigen, und was für Behörden zusätzlich Pflicht ist */
function live() {
  const d = draft();
  const t = totals(d);
  form.dataset.format = d.format;
  form.dataset.mode = d.mode;
  [...list.children].forEach((li, n) => { li.querySelector('output')!.textContent = num(d.items[n].price) === null || num(d.items[n].qty) === null ? '' : euro(t.lines[n]); });
  const rows: [string, bigint, boolean?][] = [...(t.discount ? [['Summe der Positionen', t.sum], [`Rabatt ${german(t.percent)} %`, -t.discount]] as [string, bigint][] : []), ['Netto', t.net], ...(d.mode === 'normal' ? t.rates.map((r): [string, bigint] => [`Umsatzsteuer ${r.rate} %`, r.tax]) : []), ['Rechnungsbetrag', t.gross, true], ...(t.prepaid ? [['Noch zu zahlen', t.due, true]] as [string, bigint, boolean][] : [])];
  $('#sums').innerHTML = rows.map(([k, v, b]) => `<div${b ? ' class="total"' : ''}><dt>${k}</dt><dd>${euro(v)}</dd></div>`).join('');
}
function mark(list2: Problem[]) {
  form.querySelectorAll('.f em').forEach((e) => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach((e) => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
  let first: HTMLElement | undefined;
  for (const [name, text] of list2) {
    const [, row, key] = name.match(/^items\.(\d+)\.(\w+)$/) ?? [];
    const el = key ? list.children[Number(row)].querySelector<HTMLElement>(`[data-k=${key}]`)! : name === 'items' ? $('#add') : (field(name) as HTMLInputElement);
    first ??= el;
    if (el.hasAttribute('aria-invalid') || !el.closest('.f')) continue;
    const id = `e-${name.replace(/\./g, '-')}`;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', id);
    el.closest('.f')!.insertAdjacentHTML('beforeend', `<em id="${id}">${esc(text)}</em>`);
    el.closest('details')?.setAttribute('open', '');
  }
  $('#missing').textContent = list2.length ? `${list2.length === 1 ? 'Eine Angabe fehlt oder stimmt' : `${list2.length} Angaben fehlen oder stimmen`} nicht.` : '';
  first?.focus();
}
function save(bytes: Uint8Array | string, type: string, name: string) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([bytes as BlobPart], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const remember = () => {
  try {
    if ($<HTMLInputElement>('#keep').checked) localStorage.setItem(KEEP, JSON.stringify({ seller: draft().seller, mode: get('mode') === 'small' ? 'small' : 'normal' }));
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
  button.textContent = 'Wird geprüft';
  try {
    const xml = cii(d);
    const v = readXml(xml);
    const result = await official(xml);
    const { paper, unknown, openPdf } = await heavy();
    const [regular, bold] = await Promise.all([font('sans-400'), font('sans-600')]);
    const odd = unknown(d, regular);
    if (odd.length) { $('#missing').textContent = `Diese Zeichen lassen sich nicht drucken, bitte entfernen: ${odd.slice(0, 10).join(' ')}`; return; }
    const bytes = await paper(d, xml, { regular, bold });
    const pdf = await openPdf(bytes.slice());
    // Berichtigungen dürfen zurückliegen, deshalb zählen hier nur echte Fehler
    const findings = [...withOfficial(check(v), result, v).findings, ...mismatches(compare(v, pdf.text))].filter((f) => f.level !== 'hint');
    const file = d.number.trim().replace(/[^\w.-]+/g, '-').replace(/^[.-]+/, '') || 'rechnung';
    const xr = d.format === 'xrechnung';
    done.innerHTML = findings.length
      ? `<section class="verdict bad"><h2 tabindex="-1">So noch nicht</h2><ul>${findings.map((f) => `<li class="error"><p>${esc(f.text)}</p><small>${esc(f.rule)}</small></li>`).join('')}</ul></section>`
      : `<section class="verdict good"><div><h2 tabindex="-1">Rechnung ${esc(d.number)} ist fertig</h2><p>${esc(d.buyer.name)}, <b>${euro(totals(d).due)}</b>, fällig am ${day(d.due)}</p></div>
${xr && routing(d.buyer.ref) && !routingOk(d.buyer.ref) ? '<p class="tax">Die Prüfziffer der Leitweg-ID passt nicht. Bitte vergleichen Sie sie mit dem Auftrag, bevor Sie die Datei senden.</p>' : ''}
<p><button type="button" class="btn" id="save">${xr ? 'XRechnung speichern' : 'PDF mit Rechnungsdaten speichern'}</button></p>
<p>${xr ? 'Im Auftrag der Behörde steht, über welches Portal oder an welche E-Mail-Adresse Sie die Datei schicken.' : 'Schicken Sie genau diese Datei per E-Mail. Wer sie druckt und neu einscannt, verliert die Rechnungsdaten.'} Bewahren Sie sie acht Jahre lang auf. Sie dient auch als Vorlage für die nächste Rechnung.</p>
<p class="small">Geprüft nach: ${result.ran.map((r) => RAN[r]).join(', ')}.</p></section>
<div class="papers single"><section><h2>${xr ? 'So liest es der Empfänger' : 'So sieht das PDF aus'}</h2><div class="sheet"></div></section></div>`;
    document.querySelector('#save')?.addEventListener('click', () => (xr ? save(xml, 'application/xml', `${file}.xml`) : save(bytes, 'application/pdf', `${file}.pdf`)));
    done.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
    done.scrollIntoView();
    const sheet = done.querySelector<HTMLElement>('.sheet');
    if (sheet) await pdf.draw(sheet);
  } catch (e) {
    console.warn(e);
    $('#missing').textContent = 'Das hat nicht geklappt. Bitte laden Sie die Seite neu, Ihre Eingaben können Sie vorher kopieren.';
  } finally {
    button.disabled = false;
    button.textContent = 'Rechnung erstellen';
  }
}

/** Eine frühere Rechnung füllt das Formular: Kunde und Positionen bleiben, Nummer und Daten rücken weiter */
function template(v: Invoice) {
  const cats = new Set(v.vat.map((r) => r.cat));
  set('mode', cats.has('AE') ? 'reverse' : cats.has('E') && /19 UStG|Kleinunternehmer/.test(v.vat.map((r) => r.reason).join() + v.notes.join()) ? 'small' : 'normal');
  set('format', /xrechnung/i.test(v.profile) ? 'xrechnung' : 'zugferd');
  for (const [who, p] of [['seller', v.seller], ['buyer', v.buyer]] as const) for (const k of ['name', 'street', 'zip', 'city', 'taxNo', 'vatId', 'person', 'phone', 'mail'] as const) set(`${who}.${k}`, p[k] || (who === 'seller' ? get(`seller.${k}`) : ''));
  set('seller.iban', v.pay.iban);
  set('buyer.ref', v.buyerRef);
  set('number', next(v.number));
  const days = Math.round((Date.parse(v.due) - Date.parse(v.date)) / 864e5);
  set('date', later(0));
  set('due', later(days >= 0 && days < 366 ? days : 14));
  for (const k of ['from', 'to', 'prepaid', 'fixes', 'fixesDate']) set(k, '');
  set('note', v.notes.join('\n'));
  set('discount', cents(v.sum.allowances) > 0 ? german(BigInt(Math.round((cents(v.sum.allowances) / cents(v.sum.lines)) * 1e6))) : '');
  list.replaceChildren();
  for (const l of v.lines.filter((x) => x.counts)) {
    const price = Number(l.price) / (Number(l.base) || 1);
    addRow({ name: [l.name, l.note].filter(Boolean).join('\n'), qty: l.qty.replace('.', ','), unit: UNITS.some(([c]) => c === l.unit) ? l.unit : 'H87', price: String(Math.round(price * 1e4) / 1e4).replace('.', ','), rate: ['19', '7', '0'].includes(String(Number(l.rate))) ? String(Number(l.rate)) : '19' });
  }
  if (!list.children.length) addRow();
  live();
}
$('#template').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  const say = $('#from-template');
  if (!file) return;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const xml = String.fromCharCode(...bytes.slice(0, 1024)).includes('%PDF-') ? (await (await heavy()).openPdf(bytes)).xml : decode(bytes);
    if (!xml) throw new Error('ohne Daten');
    template(readXml(xml));
    say.textContent = 'Übernommen. Bitte Nummer prüfen und das Leistungsdatum eintragen.';
    field('from') instanceof HTMLElement && (field('from') as HTMLInputElement).focus();
  } catch {
    say.textContent = 'In dieser Datei stecken keine Rechnungsdaten.';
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
  live();
});
$('#add').addEventListener('click', () => { addRow().querySelector('textarea')!.focus(); live(); });
list.addEventListener('click', (e) => {
  const li = (e.target as Element).closest('.drop-row')?.closest('li');
  if (!li) return;
  li.remove();
  if (!list.children.length) addRow();
  live();
  $('#add').focus();
});
$('#keep').addEventListener('change', remember);

set('date', later(0));
set('due', later(14));
addRow();
try {
  const kept = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as { seller: Record<string, string>; mode: string } | null;
  if (kept) {
    for (const [k, v] of Object.entries(kept.seller)) set(`seller.${k}`, v);
    set('mode', kept.mode);
    $<HTMLInputElement>('#keep').checked = true;
  }
} catch { /* nichts gemerkt */ }
live();
