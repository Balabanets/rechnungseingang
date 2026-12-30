/**
 * Merkbuch: was von früheren Rechnungen eines Lieferanten bekannt ist. Es liegt nur in diesem Browser, und nur, wenn jemand es einschaltet.
 * Die IBAN der ersten Rechnung gilt als richtig, solange nichts dagegen spricht. Jede andere gilt erst nach einem Rückruf.
 */
import { cents, day, ibansIn, spaced, vatIdOk, type Finding } from './check.ts';
import type { Entry, Mail } from './entry.ts';
import { both, LANG, say, type Said } from './lang.ts';

export type Who = { name: string; vatId: string; taxNo: string };
/** `doubt`: Bankverbindung ungeklärt. `bad`: Die Rechnung hatte Fehler. `sender`: Domain der E-Mail. `amount` in Hundertsteln. */
export type Bill = Who & { number: string; date: string; amount: number; currency: string; ibans: string[]; sender: string; hash: string; file: string; at: string; doubt?: boolean; bad?: boolean };
/** IBAN oder Domain, die nach einem Rückruf bestätigt wurde */
export type Sure = Who & { value: string; at: string };
export type Book = { bills: Bill[]; sure: Sure[] };
export const empty = (): Book => ({ bills: [], sure: [] });
/** Eine Rechnung mit dem, was nur jetzt zählt: Land und Domain des Lieferanten laut Rechnung, eigene Domain, E-Mail. `odd`: Der Absender ist verdächtig. */
export type Case = { bill: Bill; country: string; home: string; own: string; mail: Mail | null; odd?: boolean };

const tight = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase();
const FORMS = new Set('gmbh mbh ug haftungsbeschraenkt ag kg ohg gbr mbb partg co ek ekfm ekfr inh inhaber inhaberin und'.split(' '));
/** „Müller & Söhne GmbH“ und „Mueller und Soehne“ sind derselbe Name */
function plain(name: string) {
  const words = name.toLowerCase().normalize('NFKC').replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!).replace(/\be\. ?k(fm|fr)?\b/g, 'ek').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return (words.some((w) => !FORMS.has(w)) ? words.filter((w) => !FORMS.has(w)) : words).join(' ');
}
const cache = new WeakMap<Who, string[]>();
function ids(w: Who) {
  let hit = cache.get(w);
  if (!hit) cache.set(w, (hit = [w.vatId && `u ${tight(w.vatId)}`, w.taxNo && `s ${tight(w.taxNo)}`, plain(w.name) && `n ${plain(w.name)}`].filter(Boolean)));
  return hit;
}
/** Derselbe Lieferant, wenn Umsatzsteuer-ID, Steuernummer oder Name gleich sind. Eins genügt: lieber einmal zu viel fragen. */
export function same(a: Who, b: Who) {
  // Aus einem PDF ohne Rechnungsdaten kann die eigene Umsatzsteuer-ID stammen. Dann entscheidet die Steuernummer.
  if ((!a.name || !b.name) && a.taxNo && b.taxNo) return tight(a.taxNo) === tight(b.taxNo);
  const known = ids(a);
  return ids(b).some((x) => known.includes(x));
}

/** Domain, wie sie registriert ist: mail.firma.de wird zu firma.de */
export function domain(address: string) {
  const parts = (address.split('@')[1] ?? '').toLowerCase().trim().split('.');
  return parts.slice(parts.at(-1)!.length === 2 && /^(co|com|org|net|gv|or)$/.test(parts.at(-2) ?? '') ? -3 : -2).join('.');
}
/** Zahl der Buchstaben, die man ändern muss, damit aus a b wird */
function distance(a: string, b: string) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const label = (d: string) => d.split('.')[0];
/** rechnung@firma-brant.de statt rechnung@firma-brandt.de */
const lookalike = (a: string, b: string) => label(a) !== label(b) && Math.min(label(a).length, label(b).length) >= 5 && distance(label(a), label(b)) <= (label(a).length > 8 ? 2 : 1);

/** Was sich aus einem gewöhnlichen PDF ohne Rechnungsdaten sicher lesen lässt */
function glean(text: string) {
  const flat = text.replace(/\s+/g, ' ');
  const vat = [...new Set([...flat.matchAll(/\bDE ?\d{3} ?\d{3} ?\d{3}(?! ?\d)/g)].filter((m) => !/\b(Ihre|Kunden?|Käufer|Empfänger)\b[^.]{0,30}$/i.test(flat.slice(Math.max(0, m.index - 45), m.index))).map((m) => tight(m[0])))].filter(vatIdOk);
  return {
    // Stehen zwei darin, ist eine davon wohl die eigene
    vatId: vat.length === 1 ? vat[0] : '', taxNo: flat.match(/St(?:euer)?\.?-?\s?N(?:umme)?r\.?:?\s*(\d{2,3}[ /]\d{3,4}[ /]\d{4,5})/i)?.[1] ?? '', ibans: ibansIn(text),
    number: flat.match(/Rechnungs?(?:nummer|[- ]?Nr\.?)\s*:?\s*([A-Z0-9][\w/.-]*\d[\w/-]*)/i)?.[1] ?? '', date: flat.match(/Rechnungsdatum\s*:?\s*(\d{2}\.\d{2}\.\d{4})/i)?.[1].split('.').reverse().join('-') ?? '',
  };
}
export function toCase(e: Entry): Case | null {
  const v = e.invoice;
  const base = { sender: domain(e.mail?.from ?? ''), hash: e.hash, file: e.file, at: e.at.toISOString(), ...(e.own.some((f) => f.level !== 'hint') && { bad: true }) };
  if (v) {
    const iban = tight(v.pay.iban);
    const odd = e.own.some((f) => f.rule === 'IBAN') || e.pairs.some((p) => p.label === 'IBAN' && p.state === 'differs');
    return {
      bill: { name: v.seller.name, vatId: tight(v.seller.vatId), taxNo: v.seller.taxNo, number: v.number, date: v.date, amount: cents(v.sum.due || v.sum.gross) || 0, currency: v.currency, ibans: iban ? [iban] : [], ...base, ...(odd && { doubt: true }) },
      country: v.seller.country, home: domain(v.seller.mail), own: domain(v.buyer.mail), mail: e.mail,
    };
  }
  const g = e.pdf && glean(e.pdf.text);
  return g && (g.vatId || g.taxNo) ? { bill: { name: '', amount: 0, currency: '', ...g, ...base }, country: '', home: '', own: '', mail: e.mail } : null;
}

const land = (code: string): Said => { const name = (lang: string) => { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code; } catch { return code; } }; return { de: name('de'), here: name(LANG) }; };
const call = () => say('Rufen Sie den Lieferanten an, unter einer Nummer, die Sie schon kennen, nicht unter der aus dieser Rechnung.');
/** Vergleicht eine Rechnung der offenen Liste mit den anderen und mit dem Merkbuch */
export function judge(list: Case[], i: number, book: Book, kept: boolean): { findings: Finding[]; bank: Said | null } {
  const { bill: b, country, home, own, mail } = list[i];
  const findings: Finding[] = [];
  const add = (level: Finding['level'], rule: string, text: Said, act?: Finding['act']) => findings.push({ level, rule, text: text.de, here: text.here, ...(act && { act }) });
  const now = (x: Bill) => list.some((y) => y.bill.hash === x.hash && y.bill.at === x.at);
  const past = book.bills.filter((x) => same(x, b) && !now(x));
  const near = list.filter((y, n) => n !== i && same(y.bill, b)).map((y) => y.bill);
  const before = list.slice(0, i).map((y) => y.bill).filter((x) => same(x, b));

  // Schon einmal da?
  const number = tight(b.number);
  const again = (x: Bill) => x.hash === b.hash || (!!number && tight(x.number) === number);
  const [twin, old] = [before.find(again), past.find((x) => x.hash === b.hash) ?? past.findLast(again)];
  const said = { number: b.number, file: (twin ?? old)?.file ?? '', date: old ? day(old.at.slice(0, 10)) : '' };
  if (twin?.bad && !b.bad) add('hint', 'Doppelt', say('Rechnung {number} liegt schon vor ({file}), dort mit Fehlern oder ohne Rechnungsdaten. Ist das die berichtigte Fassung, gilt nur sie.', said));
  else if (twin) add('error', 'Doppelt', say('Rechnung {number} liegt schon vor ({file}). Nicht zweimal bezahlen.', said));
  else if (old?.hash === b.hash) add('hint', 'Doppelt', say('Diese Datei haben Sie am {date} schon einmal geprüft. Ist sie bezahlt, dann nicht noch einmal bezahlen.', said));
  else if (old?.bad && !b.bad) add('hint', 'Doppelt', say('Rechnung {number} war am {date} schon hier ({file}), damals mit Fehlern oder ohne Rechnungsdaten. Ist das die berichtigte Fassung, gilt nur sie.', said));
  else if (old) add('error', 'Doppelt', say('Rechnung {number} war am {date} schon hier ({file}). Nicht zweimal bezahlen.', said));
  else {
    const like = [...past, ...before].find((x) => b.amount > 0 && x.amount === b.amount && x.date === b.date && b.date);
    if (like) add('hint', 'Doppelt', say('Rechnung {number} hat dasselbe Datum und denselben Betrag. Vielleicht wurde doppelt berechnet.', { number: like.number }));
  }

  // Bankverbindung
  let bank: Said | null = null;
  const others = past.filter((x) => x.hash !== b.hash && !x.doubt);
  const sure = book.sure.filter((x) => same(x, b));
  const known = new Set([...others.flatMap((x) => x.ibans), ...sure.map((x) => x.value).filter((x) => !x.includes('.'))]);
  const fresh = b.ibans.filter((x) => !known.has(x));
  const show = (x: Iterable<string>) => [...x].map(spaced).join(', ');
  const rival = near.find((x) => !x.doubt && x.ibans.length && b.ibans.length && !x.ibans.some((y) => b.ibans.includes(y)));
  if (b.doubt) bank = known.size ? say('Aus früheren Rechnungen bekannt: {iban}.', { iban: show(known) }) : null;
  else if (known.size && fresh.length && fresh.length < b.ibans.length) add('hint', 'Bankverbindung', say('Im PDF stehen neben der bekannten Bankverbindung auch andere: {iban}. Überweisen Sie auf die bekannte: {old}.', { old: show(known), iban: show(fresh) }), 'iban');
  else if (known.size && fresh.length) add('error', 'Bankverbindung', both(say('Andere Bankverbindung als bisher: In früheren Rechnungen stand {old}, hier steht {iban}. So sehen abgefangene und veränderte Rechnungen aus.', { old: show(known), iban: show(fresh) }), call()), 'iban');
  else if (known.size && b.ibans.length) {
    const hits = others.filter((x) => x.ibans.some((y) => b.ibans.includes(y)));
    const first = hits.map((x) => x.date || x.at.slice(0, 10)).sort()[0];
    const spoken = sure.find((x) => b.ibans.includes(x.value));
    bank = hits.length ? say(hits.length === 1 ? 'Bekannte Bankverbindung, dieselbe wie in der Rechnung vom {date}.' : 'Bekannte Bankverbindung, dieselbe wie in {n} früheren Rechnungen seit {date}.', { n: hits.length, date: day(first) }) : say('Bankverbindung am {date} nach einem Rückruf bestätigt.', { date: day(spoken!.at.slice(0, 10)) });
  } else if (rival) add('error', 'Bankverbindung', both(say('Zwei Bankverbindungen für denselben Lieferanten: In {file} steht {old}, hier steht {iban}. So sehen abgefangene und veränderte Rechnungen aus.', { file: rival.file, old: show(rival.ibans), iban: show(b.ibans) }), call()), 'iban');
  else if (b.ibans.length) {
    const abroad = b.ibans.find((x) => country && !x.startsWith(country));
    if (abroad) add('hint', 'Bankverbindung', say('Das Konto liegt in einem anderen Land als der Lieferant: {bank}, Lieferant {country}. Das kann stimmen, kommt aber auch bei gefälschten Rechnungen vor.', { bank: land(abroad.slice(0, 2)), country: land(country) }));
    if (kept) bank = say('Von diesem Lieferanten steht noch keine andere Rechnung im Merkbuch. Vergleichen Sie die IBAN einmal mit dem Angebot, dem Vertrag oder einem alten Kontoauszug.');
  }

  // Absender der E-Mail. Leitet ein Kollege weiter oder schickt ein Rechnungsprogramm, sagt die Domain nichts.
  if (mail && b.sender && b.sender !== own) {
    const usual = new Set([...others.map((x) => x.sender), ...list.slice(0, i).filter((y) => !y.odd && same(y.bill, b)).map((y) => y.bill.sender), ...sure.map((x) => x.value).filter((x) => x.includes('.'))].filter(Boolean));
    const twinDomain = [home, ...usual].find((x) => x && lookalike(x, b.sender));
    const shared = book.bills.some((x) => x.sender === b.sender && !same(x, b));
    const reply = domain(mail.reply);
    list[i].odd = !!twinDomain && !usual.has(b.sender);
    if (list[i].odd) add('error', 'Absender', say('Die E-Mail kam von {from}. Das sieht fast so aus wie {real}, ist aber eine andere Adresse. So arbeiten Betrüger.', { from: mail.from, real: twinDomain! }), 'sender');
    else if (usual.size && !usual.has(b.sender) && b.sender !== home && !shared) add('hint', 'Absender', say('Bisher kamen Rechnungen dieses Lieferanten von {usual}, diese kam von {from}.', { usual: [...usual].join(', '), from: mail.from }));
    if (reply && reply !== b.sender && reply !== home && !usual.has(reply)) add('hint', 'Absender', say('Antworten auf die E-Mail gehen an {reply}, nicht an den Absender {from}.', { reply: mail.reply, from: mail.from }));
    if (mail.failed) add('hint', 'Absender', say('Ihr Mailserver konnte nicht bestätigen, dass die E-Mail von {from} stammt.', { from: mail.from }));
  }
  return { findings, bank };
}

/** Alle Rechnungen je Lieferant, der letzte zuerst */
export function suppliers(book: Book) {
  type Group = { bills: Bill[]; sure: Sure[] };
  const groups = new Map<string, Group>();
  const put = (w: Who) => { const hit: Group = ids(w).map((x) => groups.get(x)).find((x) => !!x) ?? { bills: [], sure: [] }; for (const x of ids(w)) groups.set(x, groups.get(x) ?? hit); return hit; };
  for (const b of book.bills) put(b).bills.push(b);
  for (const s of book.sure) put(s).sure.push(s);
  return [...new Set(groups.values())].filter((g) => g.bills.length || g.sure.length).map((g) => {
    const all: Who[] = [...g.bills, ...g.sure];
    const last = g.bills.map((b) => b.at).sort().at(-1) ?? g.sure[0].at;
    return { all, name: all.findLast((x) => x.name)?.name || all.find((x) => x.vatId)?.vatId || all[0].taxNo, bills: g.bills.length, last, ibans: [...new Set([...g.sure.map((s) => s.value).filter((x) => !x.includes('.')), ...g.bills.filter((b) => !b.doubt).flatMap((b) => b.ibans)])] };
  }).sort((a, b) => b.last.localeCompare(a.last));
}
export const forget = (book: Book, all: Who[]): Book => { const stays = (x: Who) => !all.some((w) => same(w, x)); return { bills: book.bills.filter(stays), sure: book.sure.filter(stays) }; };

/** Kommt dieselbe Datei wieder, zählt der erste Tag. Die Fassung von eben ersetzt sich selbst. */
export function merge(a: Book, b: Book): Book {
  const bills = new Map(a.bills.map((x) => [x.hash, x]));
  for (const x of b.bills) if (!bills.has(x.hash) || bills.get(x.hash)!.at >= x.at) bills.set(x.hash, x);
  const sure = new Map([...a.sure, ...b.sure].map((x) => [`${x.value} ${ids(x)[0]}`, x]));
  return { bills: [...bills.values()].sort((x, y) => x.at.localeCompare(y.at)), sure: [...sure.values()] };
}
export const KEY = 'rechnung-merkbuch';
const str = (x: unknown) => (typeof x === 'string' ? x.slice(0, 300) : '');
/** Eine Sicherung kann von irgendwoher kommen: nur übernehmen, was hineingehört */
export function parse(json: string): Book | null {
  try {
    const raw = JSON.parse(json) as { bills?: Record<string, unknown>[]; sure?: Record<string, unknown>[] };
    if (!Array.isArray(raw.bills) || !Array.isArray(raw.sure)) return null;
    const who = (x: Record<string, unknown>): Who => ({ name: str(x.name), vatId: str(x.vatId), taxNo: str(x.taxNo) });
    return {
      bills: raw.bills.map((x): Bill => ({ ...who(x), number: str(x.number), date: str(x.date), amount: Number(x.amount) || 0, currency: str(x.currency), ibans: (Array.isArray(x.ibans) ? x.ibans : []).map(str).filter(Boolean), sender: str(x.sender), hash: str(x.hash), file: str(x.file), at: str(x.at), ...(x.doubt === true && { doubt: true }), ...(x.bad === true && { bad: true }) })).filter((x) => x.hash && x.at && ids(x).length),
      sure: raw.sure.map((x): Sure => ({ ...who(x), value: str(x.value), at: str(x.at) })).filter((x) => x.value && x.at && ids(x).length),
    };
  } catch {
    return null;
  }
}
export const write = (b: Book) => JSON.stringify({ art: KEY, version: 1, ...b });
export const load = () => { try { return parse(localStorage.getItem(KEY) ?? ''); } catch { return null; } };
/** Wirft einen Fehler, wenn der Speicher voll oder gesperrt ist */
export const store = (b: Book) => localStorage.setItem(KEY, write(b));
export const drop = () => localStorage.removeItem(KEY);
