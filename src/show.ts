/** Eine Rechnung in lesbaren Zeilen, für den Bildschirm und für das PDF */
import { cents, day, money, profile, spaced, typeName } from './check.ts';
import type { Invoice, Party } from './read.ts';

export type Row = [label: string, value: string];
const UNITS: Record<string, string> = { H87: 'Stk.', C62: 'Stk.', EA: 'Stk.', XPP: 'Stk.', SET: 'Satz', LTR: 'l', KGM: 'kg', TNE: 't', HUR: 'Std.', MIN: 'Min.', MTR: 'm', MTK: 'm²', MTQ: 'm³', KMT: 'km', DAY: 'Tage', WEE: 'Wochen', MON: 'Monate', ANN: 'Jahre', LS: 'pausch.', KWH: 'kWh' };
export const qty = (s: string) => (s && Number.isFinite(Number(s)) ? Number(s).toLocaleString('de-DE', { maximumFractionDigits: 6 }) : s);
const who = (p: Party) => [p.name, p.street, `${p.zip} ${p.city}`.trim(), p.country === 'DE' ? '' : p.country].filter(Boolean).join(', ');

/** Die XRechnung schreibt Skonto als #SKONTO#TAGE=14#PROZENT=2.00# */
export function terms(v: Invoice) {
  const later = (days: number) => { const d = new Date(`${v.date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return day(d.toISOString().slice(0, 10)); };
  return v.terms.split(/\r?\n/).map((line) => {
    const [, kind, days, percent, base] = line.trim().match(/^#(SKONTO|VERZUG)#TAGE=(\d{1,4})#PROZENT=(\d+\.\d{2})(?:#BASISBETRAG=(-?\d+\.\d{2}))?#$/) ?? [];
    if (!kind) return line.trim();
    if (kind === 'VERZUG') return `${qty(percent)} % Verzugszinsen nach ${days} Tagen`;
    const off = Math.round((cents(base ?? v.sum.due) * Number(percent)) / 100);
    return `${qty(percent)} % Skonto bei Zahlung ${/^\d{4}-\d\d-\d\d$/.test(v.date) ? `bis ${later(Number(days))}` : `in ${days} Tagen`}: ${money(cents(v.sum.due) - off, v.currency)} statt ${money(v.sum.due, v.currency)}`;
  }).filter(Boolean).join('\n');
}

export function rows(v: Invoice) {
  const m = (s: string) => (s ? money(s, v.currency) : '');
  const said = terms(v);
  const only = (list: Row[]) => list.filter(([, x]) => x);
  return {
    head: only([
      ['Art', `${typeName(v)}, ${profile(v).name}`], ['Rechnungsnummer', v.number], ['Rechnungsdatum', day(v.date)], ['Geliefert', v.from && v.to && v.from !== v.to ? `${day(v.from)} bis ${day(v.to)}` : day(v.delivery)], ['Fällig', day(v.due)], ['Zahlung', said && !(v.due && said.replace(/\D/g, '') === day(v.due).replace(/\D/g, '')) ? said : ''],
      ['Von', who(v.seller)], ['Umsatzsteuer-ID', v.seller.vatId], ['Steuernummer', v.seller.taxNo], ['Ansprechpartner', [v.seller.person, v.seller.phone, v.seller.mail].filter(Boolean).join(', ')], ['An', who(v.buyer)], ['Bestellung', v.order], ['Ihre Referenz', v.buyerRef], ...v.more.map(([k, x]): Row => [k, x.replace(/\d{4}-\d\d-\d\d/g, day)]),
    ]),
    lines: v.lines.map((l) => ({
      qty: `${qty(l.qty)} ${UNITS[l.unit] ?? l.unit}`.trim(), name: l.name, note: l.note, net: m(l.net),
      price: l.price ? (Math.round(Number(l.price) * 1e4) % 100 ? `${qty(l.price)} ${v.currency}` : money(l.price, v.currency)) : '',
    })),
    sums: only([
      ...v.extras.map((x): Row => [x.charge ? 'Zuschlag' : 'Nachlass', `${m(x.amount)}${x.reason ? ` (${x.reason})` : ''}`]), ['Netto', m(v.sum.net)],
      ...(v.vat.length > 1 ? v.vat.map((t): Row => [`davon ${qty(t.rate) || 0} %`, `${m(t.amount)} auf ${m(t.base)}${t.reason ? `, ${t.reason}` : ''}`]) : []),
      ['Umsatzsteuer', v.sum.tax ? `${m(v.sum.tax)}${v.vat.length === 1 && v.vat[0].rate ? ` (${qty(v.vat[0].rate)} %${v.vat[0].reason ? `, ${v.vat[0].reason}` : ''})` : ''}` : ''], ['Brutto', m(v.sum.gross)],
      ['Schon bezahlt', cents(v.sum.prepaid) ? m(v.sum.prepaid) : ''], ['Zahlbetrag', cents(v.sum.due) !== cents(v.sum.gross) ? m(v.sum.due) : ''],
      ['IBAN', spaced(v.pay.iban)], ['Kontoinhaber', v.pay.name === v.seller.name ? '' : v.pay.name], ['Verwendungszweck', v.pay.ref], ...v.notes.map((n): Row => ['Hinweis', n]),
    ]),
  };
}
