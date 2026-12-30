import type { Inspection } from './inspect.ts';
import { both, say, type Said } from './lang.ts';
import { meaning } from './meaning.ts';
import type { Invoice } from './read.ts';

/**
 * `text` ist deutsch, `here` dasselbe in der Sprache der Seite, `ask` geht an den Lieferanten.
 * `error`: erst klären, dann bezahlen. `format`: umsatzsteuerlich keine E-Rechnung. `hint`: ansehen, aber kein Hindernis.
 * `rule` nennt die Regel der Norm oder das Gesetz, `duty` die betroffene Pflichtangabe nach § 14 Abs. 4 UStG, `act` was ein Rückruf bestätigen kann.
 */
export type Finding = { level: 'error' | 'format' | 'hint'; rule: string; text: string; here?: string; ask?: string; duty?: number; act?: 'iban' | 'sender' };

/** Beträge in Hundertsteln, damit nichts an Gleitkommazahlen scheitert. Leeres Feld ist 0, Unlesbares NaN. */
export const cents = (s: string) => (s === '' ? 0 : /^-?\d+(\.\d+)?$/.test(s) ? Math.round(Number(s) * 100 + (s.startsWith('-') ? -1e-7 : 1e-7)) : NaN);
export const money = (s: string | number, currency = 'EUR') => {
  const n = typeof s === 'number' ? s : cents(s);
  if (Number.isNaN(n)) return String(s);
  try {
    return new Intl.NumberFormat('de-DE', { style: 'currency', currency: currency || 'EUR' }).format(n / 100);
  } catch {
    return `${(n / 100).toFixed(2)} ${currency}`;
  }
};
export const day = (iso: string) => (isDate(iso) ? iso.split('-').reverse().join('.') : iso);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
const safeDate = (s: string) => { try { return isDate(s); } catch { return false; } };

/** Länge der IBAN je Land, nach dem Verzeichnis von SWIFT */
const IBAN = Object.fromEntries('AD24 AL28 AT20 BA20 BE16 BG22 CH21 CY28 CZ24 DE22 DK18 EE20 ES24 FI18 FO18 FR27 GB22 GE22 GI23 GL18 GR27 HR21 HU28 IE22 IL23 IS26 IT27 LI21 LT20 LU20 LV21 MC27 MD24 ME22 MK19 MT31 NL18 NO15 PL28 PT25 RO24 RS22 SE24 SI19 SK24 SM27 TR26 UA29 VA22 XK20'.split(' ').map((x) => [x.slice(0, 2), Number(x.slice(2))]));
export function ibanOk(raw: string) {
  const s = raw.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s) || s.length !== (IBAN[s.slice(0, 2)] ?? s.length) || (s.startsWith('DE') && /[A-Z]/.test(s.slice(2)))) return false;
  let rest = 0;
  for (const c of s.slice(4) + s.slice(0, 4)) rest = Number(String(rest) + parseInt(c, 36)) % 97;
  return rest === 1;
}
/** Alle gültigen IBANs in einem Text, gleich wie sie getrennt sind */
export function ibansIn(text: string) {
  const s = text.replace(/\s/g, '').toUpperCase();
  return [...new Set([...s.matchAll(/(?=([A-Z]{2})\d{2})/g)].map((m) => s.slice(m.index, m.index + (IBAN[m[1]] ?? 0))).filter(ibanOk))];
}
/** Prüfziffer der deutschen Umsatzsteuer-Identifikationsnummer (ISO 7064, MOD 11,10) */
export function vatIdOk(id: string) {
  const s = id.replace(/\s/g, '').toUpperCase();
  if (!s.startsWith('DE')) return /^[A-Z]{2}[A-Z0-9+*]{2,12}$/.test(s);
  if (!/^DE\d{9}$/.test(s)) return false;
  let p = 10;
  for (const c of s.slice(2, 10)) p = (((Number(c) + p) % 10 || 10) * 2) % 11;
  return (11 - p) % 10 === Number(s[10]);
}

const PROFILES: [RegExp, string, boolean][] = [
  [/xrechnung/i, 'XRechnung', true], [/#urn:factur-x\.eu:1p0:extended|extended/i, 'ZUGFeRD Extended', true], [/basicwl/i, 'ZUGFeRD Basic WL', false], [/minimum/i, 'ZUGFeRD Minimum', false],
  [/:basic/i, 'ZUGFeRD Basic', true], [/peppol/i, 'Peppol BIS', true], [/en16931/i, 'ZUGFeRD EN 16931', true],
];
export function profile(v: Invoice) {
  const hit = PROFILES.find(([re]) => re.test(v.profile));
  return hit ? { name: hit[1] === 'ZUGFeRD EN 16931' && v.syntax === 'UBL' ? 'EN 16931' : hit[1], full: hit[2] } : { name: v.profile || 'ohne Angabe', full: null };
}
export const TYPES: Record<string, string> = { 380: 'Rechnung', 381: 'Gutschrift', 384: 'Rechnungskorrektur', 389: 'Gutschrift durch den Kunden', 326: 'Abschlagsrechnung', 386: 'Anzahlungsrechnung', 875: 'Abschlagsrechnung', 876: 'Teilschlussrechnung', 877: 'Schlussrechnung' };
export const typeName = (v: Invoice) => TYPES[v.type] ?? 'Rechnung';

/** Bezeichnungen, aus denen niemand erkennt, was geliefert wurde (Abschnitt 14.5 Abs. 15 UStAE) */
const THING = '(artikel|arbeit(en)?|leistung(en)?|dienstleistung(en)?|serviceleistung(en)?|waren?|material(ien)?|posten|positionen|kosten|lieferung(en)?)';
const VAGUE = new RegExp(`^((divers|verschieden|sonstig|allgemein)(e|es|er|en)?( ${THING})?|${THING}|arbeitsleistung|arbeitszeit|produkte?|position|service|pauschale?|pauschalbetrag|beratung|beratungsleistung(en)?|reparatur(en|arbeiten)?|honorar|rechnung|betrag|(${THING} )?(laut|lt|gemäß|gem|siehe|s|wie|nach) (anlagen?|anhang|angebot|auftrag|bestellung|vereinbarung|absprache|vertrag|lieferschein|aufstellung|besprochen|vereinbart|leistungsverzeichnis)( (nr|vom|[^a-zäöüß]+))*)$`);
const vague = (name: string) => VAGUE.test(name.toLowerCase().replace(/[.,:;!()„“"'-]+(?=\s|$)|^[-–•*]+/g, ' ').replace(/\s+/g, ' ').trim());
/** Abschläge und Anzahlungen: der Zeitpunkt der Leistung steht oft noch nicht fest */
const EARLY = ['326', '386', '875'];

/** Regel → was fehlt, als Meldung und für die Nachricht an den Lieferanten */
export const NEED: Record<string, [text: string, what: string]> = {
  'BR-02': ['Es fehlt die Rechnungsnummer.', 'die Rechnungsnummer'], 'BR-03': ['Es fehlt das Rechnungsdatum.', 'das Rechnungsdatum'], 'BR-04': ['Es fehlt die Art des Belegs.', 'die Art des Belegs'], 'BR-05': ['Es fehlt die Währung.', 'die Währung'],
  'BR-06': ['Es fehlt der Name des Lieferanten.', 'der Name des Lieferanten'], 'BR-07': ['Es fehlt Ihr Name als Empfänger.', 'unser Name als Empfänger'], 'BR-09': ['Es fehlt das Land des Lieferanten.', 'das Land des Lieferanten'],
  'BR-13': ['Es fehlt die Nettosumme.', 'die Nettosumme'], 'BR-14': ['Es fehlt die Bruttosumme.', 'die Bruttosumme'], 'BR-15': ['Es fehlt der Zahlbetrag.', 'der Zahlbetrag'],
};
export function check(v: Invoice, today = new Date().toISOString().slice(0, 10)): Finding[] {
  const out: Finding[] = [];
  const duty = (rule: string) => (rule === '§ 14 Abs. 5 UStG' ? 8 : Number(rule.match(/^§ 14 Abs\. 4 Nr\. (\d)/)?.[1]) || meaning(rule)?.duty);
  const add = (level: Finding['level'], rule: string, text: Said, ask?: string) => out.push({ level, rule, text: text.de, here: text.here, ask, duty: duty(rule) });
  const error = (rule: string, text: Said, ask?: string) => add('error', rule, text, ask);
  const hint = (rule: string, text: Said, ask?: string) => add('hint', rule, text, ask);
  /** Ein Verstoß gegen eine Regel der Norm wiegt nur schwer, wenn er eine Pflichtangabe trifft */
  const norm = (rule: string, text: Said, ask?: string) => add(duty(rule) ? 'error' : 'hint', rule, text, ask);
  const cur = (n: number) => money(n, v.currency);
  const p = profile(v);

  if (p.full === false) add('format', '§ 14 Abs. 1 UStG', say('Das Profil „{name}“ enthält keine vollständige Rechnung und zählt nicht als E-Rechnung.', { name: p.name }), `Bitte senden Sie die Rechnung im Profil EN 16931 oder als XRechnung. „${p.name}“ reicht nicht aus.`);
  if (p.full === null) hint('BR-01', say('Die Datei nennt kein bekanntes Profil ({name}).', { name: say(p.name) }));

  // Pflichtangaben
  const given: Record<string, string> = { 'BR-02': v.number, 'BR-03': v.date, 'BR-04': v.type, 'BR-05': v.currency, 'BR-06': v.seller.name, 'BR-07': v.buyer.name, 'BR-09': v.seller.country, 'BR-13': v.sum.net, 'BR-14': v.sum.gross, 'BR-15': v.sum.due };
  for (const [rule, [text, what]] of Object.entries(NEED)) if (!given[rule]) norm(rule, say(text), `Bitte ergänzen: In den Rechnungsdaten fehlt ${what}.`);
  if (!v.lines.length && p.full !== false) error('BR-16', say('Es gibt keine einzige Position. Was geliefert wurde, steht nicht in den Daten.'), 'In den Rechnungsdaten fehlen die Positionen.');
  const full = (x: Invoice['seller']) => x.street && x.zip && x.city;
  if (v.seller.name && !full(v.seller)) hint('§ 14 Abs. 4 Nr. 1 UStG', say('Die Anschrift des Lieferanten ist unvollständig.'), 'Bitte tragen Sie Ihre vollständige Anschrift ein.');
  if (v.buyer.name && !full(v.buyer)) hint('§ 14 Abs. 4 Nr. 1 UStG', say('Ihre Anschrift ist unvollständig.'), 'Bitte tragen Sie unsere vollständige Anschrift ein.');
  if (!v.seller.vatId && !v.seller.taxNo) error('§ 14 Abs. 4 Nr. 2 UStG', say('Steuernummer oder Umsatzsteuer-ID des Lieferanten fehlt.'), 'In den Rechnungsdaten fehlt Ihre Steuernummer oder Umsatzsteuer-ID.');
  else if (v.seller.vatId && !vatIdOk(v.seller.vatId)) error('BR-CO-09', say('Die Umsatzsteuer-ID {id} kann nicht stimmen, die Prüfziffer passt nicht.', { id: v.seller.vatId }), `Ihre Umsatzsteuer-ID ${v.seller.vatId} ist ungültig.`);
  if (!v.delivery && !EARLY.includes(v.type)) hint('§ 14 Abs. 4 Nr. 6 UStG', say('Der Zeitpunkt der Lieferung oder Leistung fehlt in den Daten.'), 'Bitte geben Sie das Liefer- oder Leistungsdatum an.');

  // Daten
  for (const [name, d, rule] of [['Rechnungsdatum', v.date, 'BR-03'], ['Fälligkeit', v.due, 'BR-CO-25'], ['Lieferdatum', v.delivery, '§ 14 Abs. 4 Nr. 6 UStG']] as const) if (d && !safeDate(d)) norm(rule, say('{name}: „{date}“ ist kein gültiges Datum.', { name: say(name), date: d }), `Das ${name} „${d}“ ist kein gültiges Datum.`);
  if (safeDate(v.date) && v.date > today) hint('Datum', say('Das Rechnungsdatum {date} liegt in der Zukunft.', { date: day(v.date) }));
  if (safeDate(v.due) && v.due < v.date) hint('Datum', say('Fällig am {date}, also vor dem Rechnungsdatum.', { date: day(v.due) }));
  if (cents(v.sum.due) > 0 && !v.due && !v.terms) norm('BR-CO-25', say('Es steht nirgends, bis wann zu zahlen ist.'), 'Bitte geben Sie das Fälligkeitsdatum oder Zahlungsbedingungen an.');

  // Rechnen
  const s = Object.fromEntries(Object.entries(v.sum).map(([k, x]) => [k, cents(x)])) as Record<keyof Invoice['sum'], number>;
  const bad = Object.entries(v.sum).filter(([, x]) => Number.isNaN(cents(x)));
  if (bad.length) error('Format', say('Ein Betrag ist nicht lesbar: „{value}“. Erlaubt sind nur Ziffern und ein Punkt.', { value: bad[0][1] }), `Der Betrag „${bad[0][1]}“ ist falsch geschrieben.`);
  const total = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const same = (rule: string, a: number, b: number, what: Said) => {
    if (!Number.isNaN(a + b) && Math.abs(a - b) > 0) error(rule, say('{what}: angegeben sind {a}, nachgerechnet {b}.', { what, a: cur(a), b: cur(b) }), `${what.de}: In den Daten stehen ${cur(a)}, richtig wären ${cur(b)}.`);
  };
  const counted = v.lines.filter((l) => l.counts);
  if (counted.length) same('BR-CO-10', s.lines, total(counted.map((l) => cents(l.net))), say('Summe der Positionen'));
  same('BR-CO-11', s.allowances, total(v.extras.filter((e) => !e.charge).map((e) => cents(e.amount))), say('Summe der Nachlässe'));
  same('BR-CO-12', s.charges, total(v.extras.filter((e) => e.charge).map((e) => cents(e.amount))), say('Summe der Zuschläge'));
  if (v.sum.lines) same('BR-CO-13', s.net, s.lines - s.allowances + s.charges, say('Nettosumme'));
  if (v.vat.length) same('BR-CO-14', s.tax, total(v.vat.map((t) => cents(t.amount))), say('Umsatzsteuer'));
  if (v.sum.gross) same('BR-CO-15', s.gross, s.net + s.tax, say('Bruttosumme'));
  if (v.sum.due) same('BR-CO-16', s.due, s.gross - s.prepaid + s.rounding, say('Zahlbetrag'));
  // Endrechnung: die Steuer in den Abschlägen muss genannt sein, sonst wird sie zweimal ausgewiesen
  if (s.tax > 0 && s.prepaid > 0 && s.prepaid < s.gross && !v.files.length && !/abschl[aä]g|anzahlung|voraus|teil(zahlung|rechnung|betr[aä]g|entgelt)|akonto|a[- ]conto/i.test([...v.notes, v.terms, ...v.lines.map((l) => `${l.name} ${l.note}`)].join(' ')))
    hint('§ 14 Abs. 5 UStG', say('{sum} sind schon abgezogen. Waren das Abschläge mit eigener Rechnung, muss auch die Umsatzsteuer darin genannt sein. Hier steht dazu nichts.', { sum: cur(s.prepaid) }), `Sie haben ${cur(s.prepaid)} abgezogen. Bitte nennen Sie zu jedem Abschlag Rechnungsnummer, Nettobetrag und Umsatzsteuer.`);
  if (!v.vat.length && p.full !== false) error('BR-CO-18', say('Es fehlt die Aufstellung der Umsatzsteuer nach Steuersätzen.'), 'In den Rechnungsdaten fehlt die Aufstellung der Umsatzsteuer.');
  for (const t of v.vat) {
    const [base, rate] = [cents(t.base), Number(t.rate || 0)];
    const off = Math.abs(cents(t.amount) - Math.round((base * rate) / 100));
    // Wer je Position rundet, liegt am Ende ein paar Cent daneben
    if (off > 1 && off <= Math.max(2, v.lines.length)) hint('Rundung', say('Umsatzsteuer {rate} %: {off} Cent Abweichung beim Nachrechnen. Das kommt vor, wenn je Position gerundet wird.', { rate: t.rate, off }));
    else if (off > 1) error('BR-CO-17', say('Umsatzsteuer {rate} %: Aus {base} ergeben sich {right}, angegeben sind {given}.', { rate: t.rate, base: cur(base), right: cur(Math.round((base * rate) / 100)), given: cur(cents(t.amount)) }), `Die Umsatzsteuer zu ${t.rate} % ist falsch berechnet.`);
    if (t.cat === 'S' && ![19, 7].includes(rate) && v.seller.country === 'DE') hint('Steuersatz', say('{rate} % ist in Deutschland kein üblicher Steuersatz.', { rate: t.rate }));
    if ('EAEGKO'.includes(t.cat) && t.cat && !t.reason) hint(`BR-${t.cat === 'K' ? 'IC' : t.cat}-10`, say('Eine Position ist ohne Umsatzsteuer, der Grund dafür fehlt.'), 'Bitte nennen Sie den Grund für die Steuerbefreiung.');
    if (t.cat === 'AE') hint('§ 13b UStG', say('Die Steuerschuld geht auf Sie über: Sie melden und zahlen die Umsatzsteuer selbst.'));
    const lines = counted.filter((l) => l.cat === t.cat && Number(l.rate || 0) === rate);
    if (v.lines.length && !v.extras.length && lines.length) same('BR-S-08', base, total(lines.map((l) => cents(l.net))), say('Grundlage für {rate} % Umsatzsteuer', { rate: t.rate || 0 }));
  }
  v.lines.forEach((l, i) => {
    const n = l.id || String(i + 1);
    if (l.name && !l.note && vague(l.name)) hint('§ 14 Abs. 4 Nr. 5 UStG', say('Position {n} heißt nur „{name}“. Man muss erkennen, was geliefert oder geleistet wurde, und ein Verweis auf andere Unterlagen genügt nicht.', { n, name: l.name }), `Position ${n} heißt nur „${l.name}“. Bitte schreiben Sie in die Rechnungsdaten, was Sie geliefert oder geleistet haben.`);
    if (!l.name) norm('BR-25', say('Position {n} hat keine Bezeichnung.', { n }), `Position ${n} hat keine Bezeichnung.`);
    if (!l.qty) norm('BR-22', say('Position {n} hat keine Menge.', { n }), `Position ${n} hat keine Menge.`);
    const [q, price, per] = [Number(l.qty), Number(l.price), Number(l.base || 1) || 1];
    if (l.qty && l.price && Math.abs(cents(l.net) - Math.round(((q * price) / per) * 100)) > 2) hint('Position', say('Position {n}: {qty} mal {price} ergibt nicht {net}. Vielleicht ist ein Rabatt eingerechnet.', { n, qty: l.qty.replace('.', ','), price: money(Math.round(price * 100), v.currency), net: money(l.net, v.currency) }));
  });

  for (const f of v.files) if (f.link && !f.data) hint('Anlage', say('Die Anlage „{name}“ ist nur ein Verweis ins Internet: {link}. Speichern Sie die Datei mit der Rechnung, und nur, wenn Sie dem Absender trauen. Pflichtangaben dürfen nicht allein dort stehen.', { name: f.name, link: f.link }), `Die Anlage „${f.name}“ ist nur ein Verweis ins Internet. Bitte betten Sie die Datei in die Rechnung ein.`);

  // Zahlung
  const transfer = ['30', '58', '42'].includes(v.pay.code);
  if (v.pay.iban && !ibanOk(v.pay.iban)) error('IBAN', say('Die IBAN {iban} ist ungültig, die Prüfziffer passt nicht.', { iban: v.pay.iban }), 'Die angegebene IBAN ist ungültig.');
  if (transfer && !v.pay.iban) norm('BR-61', say('Überweisung ist verlangt, aber es steht keine IBAN in den Daten.'), 'In den Rechnungsdaten fehlt die IBAN.');
  if (v.currency && v.currency !== 'EUR') hint('Währung', say('Der Betrag ist in {currency} angegeben, nicht in Euro.', { currency: v.currency }));
  return out;
}

/** Eigene Befunde sagen schon dasselbe wie diese amtlichen Regeln, meist genauer */
const COVERS: [string, RegExp][] = [
  ['§ 14 Abs. 4 Nr. 1 UStG', /^BR-(08|10|DE-[3489])$/], ['§ 14 Abs. 4 Nr. 2 UStG', /^BR-(DE-16|CO-26|\w+-0[234])$/], ['§ 14 Abs. 4 Nr. 6 UStG', /^BR-DE-TMP-32$/], ['IBAN', /^BR-DE-(19|20)$/],
  ['BR-61', /^BR-(50|DE-1|DE-23-a)$/], ['BR-CO-17', /^BR-\w+-09$/], ['BR-CO-18', /^BR-(\w+-01|CO-14)$/], ['BR-16', /^BR-(CO-10|\w+-08)$/], ['Position', /^PEPPOL-EN16931-R120$/], ['Format', /^BR-(CO-1\d|DEC-\d+|\w+-0[89]|1\d|2\d)$|^PEPPOL-EN16931-R(040|120)$/],
  ['BR-03', /^(CII-DT-\d+|BR-TMP-\d)$/],
];
/** Ergänzt die eigenen Befunde um das, was die amtliche Prüfung zusätzlich findet. `quiet`: Hinweise ohne Folgen, die nur gezählt werden. */
export function withOfficial(own: Finding[], ins: Inspection, v: Invoice): { findings: Finding[]; quiet: number } {
  const known = new Set(own.map((f) => f.rule));
  const covered = (id: string) => known.has(id) || COVERS.some(([rule, re]) => known.has(rule) && re.test(id));
  const extended = /extended/i.test(v.profile);
  const out: Finding[] = [];
  if (ins.format.length) {
    const text = both(say('Die Datei hält das vorgeschriebene Format nicht ein.'), ins.format[0], ...(ins.format.length > 1 ? [say('Dazu {n} weitere Stellen.', { n: ins.format.length - 1 })] : []));
    out.push({ level: 'format', rule: 'Schema', text: text.de, here: text.here, ask: `Ihre Datei verletzt das vorgeschriebene Format: ${ins.format.slice(0, 5).map((x) => x.de).join(' ')}` });
  }
  let quiet = 0;
  const count = Map.groupBy(ins.violations, (x) => x.id);
  for (const [id, hits] of count) {
    if (covered(id)) continue;
    const m = meaning(id);
    if (hits[0].flag !== 'fatal' && !(m && /^BR-(DE|TMP)-/.test(id))) { quiet++; continue; }
    const more = hits.length > 1 ? say(' ({n}-mal)', { n: hits.length }) : say('');
    out.push({ level: m?.duty && hits[0].flag === 'fatal' && !extended ? 'error' : 'hint', rule: id, text: `${m?.text ?? hits[0].text}${more.de}`, here: `${m?.here ?? hits[0].text}${more.here}`, ask: m ? `${m.text} ${m.fix}` : hits[0].text, duty: m?.duty });
  }
  return { findings: [...own, ...out], quiet };
}

/** Bei kleinen Beträgen (§ 33 UStDV) und Kleinunternehmern (§ 34a UStDV) schreibt das Gesetz weniger vor */
export const LESS: [(v: Invoice) => boolean, string, number[]][] = [
  [(v) => v.currency === 'EUR' && Math.abs(cents(v.sum.gross)) <= 25000, 'Bei Rechnungen bis 250 € ist das nicht vorgeschrieben (§ 33 UStDV).', [2, 4, 6]],
  [(v) => v.vat.length > 0 && v.vat.every((t) => t.cat === 'E' && /§\s*19|kleinunternehmer/i.test(`${t.reason} ${v.notes.join(' ')}`)), 'Bei Kleinunternehmern ist das nicht vorgeschrieben (§ 34a UStDV).', [4, 6]],
];
/** Fehlt nur, was hier gar nicht vorgeschrieben ist, bleibt ein Hinweis übrig. Falsche Angaben bleiben Fehler. */
export function relax(findings: Finding[], v: Invoice): Finding[] {
  const rule = (duty?: number) => LESS.find(([applies, , duties]) => duty && duties.includes(duty) && applies(v));
  return findings.map((f) => {
    const hit = /fehlt/.test(f.text) ? rule(f.duty) : undefined;
    return hit ? { ...f, level: f.level === 'error' ? 'hint' : f.level, text: `${f.text} ${hit[1]}`, here: `${f.here ?? f.text} ${say(hit[1]).here}`, duty: undefined } : f;
  });
}

/** Vergleicht, was ein Mensch im PDF liest, mit dem, was das Buchhaltungsprogramm aus den Daten übernimmt */
export type Pair = { label: string; data: string; pdf: string; state: 'same' | 'differs' | 'missing' };
export function compare(v: Invoice, pdf: string): Pair[] {
  const flat = pdf.replace(/\s+/g, ' ');
  const tight = pdf.replace(/\s/g, '').toUpperCase();
  const amounts = [...flat.matchAll(/(?<![\d.,])-?\d{1,3}(?:[. ]\d{3})*,\d{2}(?!\d)|(?<![\d.,])-?\d+,\d{2}(?!\d)/g)].map((m) => ({ at: m.index, n: Math.round(Number(m[0].replace(/[. ]/g, '').replace(',', '.')) * 100), raw: m[0] }));
  /** Beträge, die im PDF kurz hinter einem der Wörter stehen */
  const near = (words: RegExp) => [...flat.matchAll(words)].map((w) => amounts.find((a) => a.at >= w.index && a.at - w.index < 60)).filter((x) => !!x);
  const out: Pair[] = [];
  /** Beträge aus den Daten. Steht hinter „Brutto“ einer davon, stehen die Beschriftungen wohl nur in einer Zeile über den Beträgen. */
  const known = new Set([...Object.values(v.sum), ...v.vat.flatMap((t) => [t.base, t.amount]), ...v.lines.map((l) => l.net)].map(cents));
  /** `strict`: Der Betrag muss hinter dem Wort stehen. Bei Netto und Steuer genügt, dass er vorkommt, dort steht oft erst die Grundlage.
   *  `parts`: Bei mehreren Steuersätzen nennt das PDF oft nur die einzelnen Beträge. */
  const amount = (label: string, value: string, words: RegExp, strict = false, parts: number[] = []) => {
    if (!value) return;
    const n = cents(value);
    const hits = near(words);
    const found = strict && hits.some((a) => !known.has(a.n)) ? hits.some((a) => a.n === n) : amounts.some((a) => a.n === n) || (parts.length > 1 && parts.every((p) => amounts.some((a) => a.n === p)));
    const other = hits.at(-1);
    // Steuerfreie Rechnungen drucken oft keine Zeile mit 0,00
    if (!n && !found) return void (other && out.push({ label, data: money(n, v.currency), pdf: '', state: 'missing' }));
    out.push({ label, data: money(n, v.currency), pdf: found ? money(n, v.currency) : other ? money(other.n, v.currency) : '', state: found ? 'same' : other ? 'differs' : 'missing' });
  };
  const word = (label: string, value: string, found: boolean, other = '') => {
    if (value) out.push({ label, data: value, pdf: found ? value : other, state: found ? 'same' : other ? 'differs' : 'missing' });
  };
  const number = v.number.replace(/\s/g, '').toUpperCase();
  word('Rechnungsnummer', v.number, tight.includes(number), flat.match(/Rechnungs?(?:nummer|[- ]?Nr\.?)\s*:?\s*([A-Z0-9][\w/.-]*\d[\w/-]*)/i)?.[1]);
  const [y, m, d] = v.date.split('-');
  const months = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const forms = [`${d}.${m}.${y}`, `${Number(d)}.${Number(m)}.${y}`, `${d}.${m}.${y?.slice(2)}`, `${Number(d)}.${months[Number(m) - 1]}${y}`, `${d}.${months[Number(m) - 1]}${y}`, v.date].map((x) => x.toUpperCase());
  word('Rechnungsdatum', day(v.date), forms.some((x) => tight.includes(x)), flat.match(/Rechnungsdatum\s*:?\s*(\d{1,2}\.\d{1,2}\.\d{2,4})/i)?.[1]);
  amount('Netto', v.sum.net, /netto|zwischensumme/gi);
  amount('Umsatzsteuer', v.sum.tax, /umsatzsteuer(?!-)|mwst|ust\.?(?=\s*\d)/gi, false, v.vat.map((t) => cents(t.amount)).filter(Boolean));
  amount('Brutto', v.sum.gross, /brutto|gesamtbetrag|rechnungsbetrag|endbetrag/gi, true);
  if (cents(v.sum.due) !== cents(v.sum.gross)) amount('Zahlbetrag', v.sum.due, /zahlbetrag|zu zahlen/gi, true);
  const iban = v.pay.iban.replace(/\s/g, '').toUpperCase();
  word('IBAN', spaced(iban), tight.includes(iban), ibansIn(pdf).map(spaced).join(', '));
  word('Umsatzsteuer-ID', v.seller.vatId, tight.includes(v.seller.vatId.replace(/\s/g, '').toUpperCase()), tight.match(/DE\d{9}(?!\d)/)?.[0]);
  return out;
}
export const spaced = (iban: string) => iban.replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 ');

/** Abweichungen als Befunde. Eine andere IBAN ist das übliche Zeichen für eine manipulierte Rechnung. */
export const mismatches = (pairs: Pair[]): Finding[] => pairs.flatMap<Finding>((p) => {
  if (p.state === 'same') return [];
  const values = { label: say(p.label), pdf: p.pdf, data: p.data };
  const found = (level: Finding['level'], text: Said, ask?: string): Finding[] => [{ level, rule: 'PDF und Daten', text: text.de, here: text.here, ask }];
  if (p.label === 'IBAN' && p.state === 'differs') return found('error', say('Zwei verschiedene Bankverbindungen: Im PDF steht {pdf}, in den Daten {data}. So sehen gefälschte Rechnungen aus. Rufen Sie den Lieferanten unter einer Nummer an, die Sie schon kennen, nicht unter der aus dieser Rechnung.', values));
  if (p.state === 'differs') return found('error', say('{label}: Im PDF steht {pdf}, in den Daten {data}. Für das Finanzamt zählen die Daten.', values), `${p.label}: Im PDF steht ${p.pdf}, in den Rechnungsdaten ${p.data}. Bitte senden Sie eine Rechnung, in der beides übereinstimmt.`);
  return found('hint', say('{label} {data} habe ich im PDF nicht gefunden. Bitte selbst vergleichen.', values));
});
