/** Eine Rechnung in lesbaren Zeilen, für den Bildschirm und für das PDF */
import { cents, day, money, profile, spaced, typeName } from './check.ts';
import { deutsch } from './lang.ts';
import type { Invoice, Party } from './read.ts';

export type Row = [label: string, value: string];
export const UNITS: Record<string, string> = { H87: 'Stk.', C62: 'Stk.', EA: 'Stk.', XPP: 'Stk.', SET: 'Satz', LTR: 'l', KGM: 'kg', TNE: 't', HUR: 'Std.', MIN: 'Min.', MTR: 'm', MTK: 'm²', MTQ: 'm³', KMT: 'km', DAY: 'Tage', WEE: 'Wochen', MON: 'Monate', ANN: 'Jahre', LS: 'pausch.', KWH: 'kWh' };
export const qty = (s: string) => (s && Number.isFinite(Number(s)) ? Number(s).toLocaleString('de-DE', { maximumFractionDigits: 6 }) : s);
const who = (p: Party) => [p.name, p.street, `${p.zip} ${p.city}`.trim(), p.country === 'DE' ? '' : p.country].filter(Boolean).join(', ');

/** Die XRechnung schreibt Skonto als #SKONTO#TAGE=14#PROZENT=2.00#. `t`: Sprache, für Bericht und PDF deutsch. */
export function terms(v: Invoice, t = deutsch) {
  const later = (days: number) => { const d = new Date(`${v.date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return day(d.toISOString().slice(0, 10)); };
  return v.terms.split(/\r?\n/).map((line) => {
    const [, kind, days, percent, base] = line.trim().match(/^#(SKONTO|VERZUG)#TAGE=(\d{1,4})#PROZENT=(\d+\.\d{2})(?:#BASISBETRAG=(-?\d+\.\d{2}))?#$/) ?? [];
    if (!kind) return line.trim();
    if (kind === 'VERZUG') return t('{percent} % Verzugszinsen nach {days} Tagen', { percent: qty(percent), days });
    const off = Math.round((cents(base ?? v.sum.due) * Number(percent)) / 100);
    const values = { percent: qty(percent), days, sum: money(cents(v.sum.due) - off, v.currency), full: money(v.sum.due, v.currency) };
    return /^\d{4}-\d\d-\d\d$/.test(v.date) ? t('{percent} % Skonto bei Zahlung bis {date}: {sum} statt {full}', { ...values, date: later(Number(days)) }) : t('{percent} % Skonto bei Zahlung in {days} Tagen: {sum} statt {full}', values);
  }).filter(Boolean).join('\n');
}

export function rows(v: Invoice, t = deutsch) {
  const m = (s: string) => (s ? money(s, v.currency) : '');
  const said = terms(v, t);
  const only = (list: Row[]) => list.filter(([, x]) => x);
  return {
    head: only([
      ['Art', `${t(typeName(v))}, ${t(profile(v).name)}`], ['Rechnungsnummer', v.number], ['Rechnungsdatum', day(v.date)], ['Geliefert', v.from && v.to && v.from !== v.to ? t('{from} bis {to}', { from: day(v.from), to: day(v.to) }) : day(v.delivery)], ['Fällig', day(v.due)], ['Zahlung', said && !(v.due && said.replace(/\D/g, '') === day(v.due).replace(/\D/g, '')) ? said : ''],
      ['Von', who(v.seller)], ['Umsatzsteuer-ID', v.seller.vatId], ['Steuernummer', v.seller.taxNo], ['Ansprechpartner', [v.seller.person, v.seller.phone, v.seller.mail].filter(Boolean).join(', ')], ['An', who(v.buyer)], ['Bestellung', v.order], ['Ihre Referenz', v.buyerRef], ...v.more.map(([k, x]): Row => [k, x.replace(/\d{4}-\d\d-\d\d/g, day)]),
    ]),
    lines: v.lines.map((l) => ({
      qty: `${qty(l.qty)} ${t(UNITS[l.unit] ?? l.unit)}`.trim(), name: l.name, note: l.note, net: m(l.net),
      price: l.price ? (Math.round(Number(l.price) * 1e4) % 100 ? `${qty(l.price)} ${v.currency}` : money(l.price, v.currency)) : '',
    })),
    sums: only([
      ...v.extras.map((x): Row => [x.charge ? 'Zuschlag' : 'Nachlass', `${m(x.amount)}${x.reason ? ` (${x.reason})` : ''}`]), ['Netto', m(v.sum.net)],
      ...(v.vat.length > 1 ? v.vat.map((x): Row => [t('davon {rate} %', { rate: qty(x.rate) || 0 }), `${t('{tax} auf {base}', { tax: m(x.amount), base: m(x.base) })}${x.reason ? `, ${x.reason}` : ''}`]) : []),
      ['Umsatzsteuer', v.sum.tax ? `${m(v.sum.tax)}${v.vat.length === 1 && v.vat[0].rate ? ` (${qty(v.vat[0].rate)} %${v.vat[0].reason ? `, ${v.vat[0].reason}` : ''})` : ''}` : ''], ['Brutto', m(v.sum.gross)],
      ['Schon bezahlt', cents(v.sum.prepaid) ? m(v.sum.prepaid) : ''], ['Zahlbetrag', cents(v.sum.due) !== cents(v.sum.gross) ? m(v.sum.due) : ''],
      ['IBAN', spaced(v.pay.iban)], ['Kontoinhaber', v.pay.name === v.seller.name ? '' : v.pay.name], ['Verwendungszweck', v.pay.ref], ...v.notes.map((n): Row => ['Hinweis', n]),
    ]),
  };
}
