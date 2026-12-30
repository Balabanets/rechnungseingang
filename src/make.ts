/** Aus einem Entwurf wird eine Rechnung: rechnen, auf Vollständigkeit prüfen, als CII schreiben (ZUGFeRD EN 16931 oder XRechnung). */
import { day, ibanOk, vatIdOk } from './check.ts';
import { t as translate } from './lang.ts';

export type Item = { name: string; qty: string; unit: string; price: string; rate: string };
/** Abschlag, der in der Schlussrechnung abgezogen wird */
export type Paid = { number: string; date: string; net: string; tax: string };
export type Attachment = { name: string; bytes: Uint8Array };
export type Draft = {
  kind: keyof typeof KINDS;
  format: 'zugferd' | 'xrechnung';
  /** Umsatzsteuer: gewöhnlich, Kleinunternehmer nach § 19 oder Steuerschuldnerschaft des Kunden nach § 13b */
  mode: 'normal' | 'small' | 'reverse';
  seller: { name: string; street: string; zip: string; city: string; taxNo: string; vatId: string; person: string; phone: string; mail: string; iban: string; /** Kontoinhaber, wenn er anders heißt als die Firma */ holder: string };
  buyer: { name: string; street: string; zip: string; city: string; vatId: string; mail: string; ref: string };
  /** Versteuerung nach vereinnahmten Entgelten, ab 2028 Pflichtangabe nach § 14 Abs. 4 Nr. 6a UStG */
  ist: boolean;
  /** Bauleistung: Behörden verlangen dafür eigene Codes */
  works: boolean;
  order: string; contract: string;
  number: string; date: string; from: string; to: string; due: string; note: string; discount: string; prepaid: string;
  /** Nummer und Datum der Rechnung, die berichtigt wird */
  fixes: string; fixesDate: string; items: Item[]; paid: Paid[]; files: Attachment[];
};
/** Art der Rechnung mit ihrem Code in BT-3. 326 nennt die Zuordnungstabelle von KoSIT und FeRD für Teilrechnungen. */
export const KINDS = { invoice: ['380', 'Rechnung'], part: ['326', 'Abschlagsrechnung'], final: ['380', 'Schlussrechnung'], fix: ['384', 'Rechnungskorrektur'] } as const;
/** Abschlags- und Schlussrechnung über Bauleistungen an Behörden: https://www.e-rechnung-bund.de/faq */
const WORKS: Partial<Record<Draft['kind'], string>> = { part: '875', final: '877' };
export const code = (d: Draft) => (d.works && d.format === 'xrechnung' && WORKS[d.kind]) || KINDS[d.kind][0];
/** Dateien, die eine E-Rechnung als Anlage enthalten darf (BR-CL-24) */
export const MIME: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', csv: 'text/csv', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ods: 'application/vnd.oasis.opendocument.spreadsheet' };
export const mime = (name: string) => MIME[name.split('.').at(-1)!.toLowerCase()];
export const LIMIT = 5_000_000;
export const UNITS: [string, string][] = [['H87', 'Stück'], ['HUR', 'Std.'], ['DAY', 'Tage'], ['MON', 'Monate'], ['LS', 'pauschal'], ['MTR', 'm'], ['MTK', 'm²'], ['MTQ', 'm³'], ['KGM', 'kg'], ['LTR', 'l'], ['KMT', 'km'], ['SET', 'Satz']];
export const SMALL = 'Steuerbefreiung für Kleinunternehmer nach § 19 UStG';
export const REVERSE = 'Steuerschuldnerschaft des Leistungsempfängers';

// ---------- Rechnen, immer in ganzen Zahlen ----------
const E4 = 10_000n;
/** Deutsche Schreibweise in Zehntausendstel: 1.234,56 und 1234.56 und 12,5. Unlesbares wird null. */
export function num(s: string): bigint | null {
  let t = s.replace(/[\s\u00a0€%]/g, '');
  if (t.includes(',') || /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const m = t.match(/^(-?)(\d{1,10})(?:\.(\d{1,4}))?$/);
  return m && BigInt(`${m[1]}${m[2]}${(m[3] ?? '').padEnd(4, '0')}`);
}
/** Kaufmännisch runden */
const div = (n: bigint, d: bigint) => (n < 0n ? -((-n * 2n + d) / (2n * d)) : (n * 2n + d) / (2n * d));
/** Cent als 1234.50, Zehntausendstel ohne überflüssige Nullen */
export const two = (c: bigint) => `${c < 0n ? '-' : ''}${(c < 0n ? -c : c) / 100n}.${String((c < 0n ? -c : c) % 100n).padStart(2, '0')}`;
export const plain = (n: bigint) => `${n < 0n ? '-' : ''}${(n < 0n ? -n : n) / E4}.${String((n < 0n ? -n : n) % E4).padStart(4, '0')}`.replace(/\.?0+$/, '');
export const euro = (c: bigint) => `${two(c).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))(?<!,\d*)/g, '.')} €`;
export const german = (n: bigint) => plain(n).replace('.', ',');

export type Rate = { cat: 'S' | 'Z' | 'E' | 'AE'; rate: string; lines: bigint; discount: bigint; base: bigint; tax: bigint; reason: string };
export function totals(d: Draft) {
  const lines = d.items.map((i) => { const [q, p] = [num(i.qty), num(i.price)]; return q === null || p === null ? 0n : div(q * p, 1_000_000n); });
  const percent = num(d.discount) ?? 0n;
  const groups = new Map<string, bigint>();
  d.items.forEach((i, n) => { const r = d.mode === 'normal' ? i.rate : '0'; groups.set(r, (groups.get(r) ?? 0n) + lines[n]); });
  const rates = [...groups].sort(([a], [b]) => Number(b) - Number(a)).map(([rate, sum]): Rate => {
    const discount = div(sum * percent, 100n * E4);
    const base = sum - discount;
    const cat = d.mode === 'small' ? 'E' : d.mode === 'reverse' ? 'AE' : rate === '0' ? 'Z' : 'S';
    return { cat, rate, lines: sum, discount, base, tax: div(base * BigInt(rate), 100n), reason: { S: '', Z: '', E: SMALL, AE: REVERSE }[cat] };
  });
  const add = (k: 'lines' | 'discount' | 'base' | 'tax') => rates.reduce((a, r) => a + r[k], 0n);
  const [sum, discount, net, tax] = [add('lines'), add('discount'), add('base'), add('tax')];
  const cent = (s: string) => div(num(s) ?? 0n, 100n);
  const paid = d.kind === 'final' ? d.paid.map((p) => { const [n, x] = [cent(p.net), d.mode === 'normal' ? cent(p.tax) : 0n]; return { net: n, tax: x, gross: n + x }; }) : [];
  const less = (k: 'net' | 'tax' | 'gross') => paid.reduce((a, p) => a + p[k], 0n);
  const prepaid = d.kind === 'final' ? less('gross') : d.kind === 'part' ? 0n : cent(d.prepaid);
  return { lines, percent, rates, sum, discount, net, tax, gross: net + tax, paid, prepaid, due: net + tax - prepaid, rest: { net: net - less('net'), tax: tax - less('tax') } };
}
const quote = (list: string[]) => list.map((n) => `„${n}“`).join(', ').replace(/, (?=[^,]*$)/, ' und ');
/**
 * Sätze, die außer dem eigenen Hinweis in BT-22 stehen müssen. `paid`: Abschläge mit der Steuer darauf (§ 14 Abs. 5 UStG, BMF-Schreiben vom 15.10.2026, Rn. 3).
 * `files`: ausdrücklicher Hinweis auf die Anlage (Rn. 14). `prepaid`: Gab es über die Anzahlung keine Rechnung, ist nichts weiter zu nennen, aber der Empfänger muss das wissen.
 */
export function remarks(d: Draft) {
  const t = totals(d);
  const say = (net: bigint, tax: bigint) => (d.mode === 'normal' ? `netto ${euro(net)}, Umsatzsteuer ${euro(tax)}` : euro(net));
  return {
    part: d.kind === 'part' ? 'Dies ist eine Abschlagsrechnung. Die Leistung ist noch nicht vollständig erbracht.' : '',
    prepaid: t.prepaid > 0n && t.prepaid < t.gross && !t.paid.length ? `Schon gezahlt sind ${euro(t.prepaid)}. Über diese Anzahlung gibt es keine eigene Rechnung.` : '',
    files: d.files.length ? `Einzelheiten zur Leistung stehen in ${d.files.length > 1 ? 'den eingebetteten Anlagen' : 'der eingebetteten Anlage'} ${quote(d.files.map((f) => f.name))}.` : '',
    ist: d.ist && d.mode === 'normal' ? 'Versteuerung nach vereinnahmten Entgelten' : '',
    paid: t.paid.length ? `Abgezogene Abschläge:\n${d.paid.map((p, i) => `Rechnung ${p.number.trim()} vom ${day(p.date)}: ${say(t.paid[i].net, t.paid[i].tax)}`).join('\n')}\nVerbleibender Betrag: ${say(t.rest.net, t.rest.tax)}` : '',
  };
}

// ---------- Vollständigkeit ----------
/** Leitweg-ID: Grobadresse, Feinadresse, zwei Prüfziffern nach ISO 7064 (MOD 97-10) */
export const routing = (s: string) => /^\d{2,12}(-[A-Z0-9]{1,30})?-\d{2}$/i.test(s.trim());
export function routingOk(s: string) {
  let rest = 0;
  for (const c of s.trim().replace(/-/g, '')) rest = Number(String(rest) + parseInt(c, 36)) % 97;
  return rest === 1;
}
export type Problem = [field: string, text: string];
const mailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(s);
export function problems(d: Draft): Problem[] {
  const out: Problem[] = [];
  const no = (field: string, text: string) => out.push([field, text]);
  const need = (field: string, value: string, text: string) => { if (!value.trim()) no(field, text); return !!value.trim(); };
  const xr = d.format === 'xrechnung';
  const { seller: s, buyer: b } = d;
  for (const [who, p] of [['seller', s], ['buyer', b]] as const) {
    need(`${who}.name`, p.name, 'Name fehlt.');
    need(`${who}.street`, p.street, 'Straße fehlt.');
    if (need(`${who}.zip`, p.zip, 'Postleitzahl fehlt.') && !/^\d{5}$/.test(p.zip.trim())) no(`${who}.zip`, 'Deutsche Postleitzahlen haben fünf Ziffern.');
    need(`${who}.city`, p.city, 'Ort fehlt.');
    if (p.vatId && !(p.vatId.replace(/\s/g, '').toUpperCase().startsWith('DE') && vatIdOk(p.vatId))) no(`${who}.vatId`, 'Diese deutsche Umsatzsteuer-ID gibt es nicht, vielleicht ein Tippfehler.');
    if (p.mail && !mailOk(p.mail.trim())) no(`${who}.mail`, 'Das ist keine E-Mail-Adresse.');
  }
  if (!s.taxNo.trim() && !s.vatId.trim()) no('seller.taxNo', 'Steuernummer oder Umsatzsteuer-ID eintragen.');
  if (need('seller.iban', s.iban, 'IBAN fehlt.') && !ibanOk(s.iban)) no('seller.iban', 'Die Prüfziffer der IBAN stimmt nicht.');
  if (xr) {
    need('seller.person', s.person, 'Behörden verlangen einen Ansprechpartner.');
    if (need('seller.phone', s.phone, 'Behörden verlangen eine Telefonnummer.') && s.phone.replace(/\D/g, '').length < 3) no('seller.phone', 'Mindestens drei Ziffern.');
    need('seller.mail', s.mail, 'Behörden verlangen eine E-Mail-Adresse.');
    if (need('buyer.ref', b.ref, 'Leitweg-ID eintragen. Sie steht im Auftrag.') && !routing(b.ref) && !b.mail) no('buyer.mail', 'Ohne Leitweg-ID wird die E-Mail-Adresse des Kunden gebraucht.');
  }
  if (d.mode === 'reverse') need('buyer.vatId', b.vatId, 'Bei § 13b wird die Umsatzsteuer-ID des Kunden gebraucht.');
  need('number', d.number, 'Rechnungsnummer fehlt.');
  need('date', d.date, 'Datum fehlt.');
  // Bei Abschlägen vor der Leistung gibt es noch keinen Zeitpunkt (§ 14 Abs. 4 Nr. 6 UStG)
  if (d.kind !== 'part' || d.to) need('from', d.from, d.to ? 'Beginn des Zeitraums fehlt.' : 'Ohne Zeitpunkt der Leistung ist die Rechnung unvollständig.');
  if (d.to && d.to < d.from) no('to', 'Das Ende liegt vor dem Beginn.');
  if (need('due', d.due, 'Zahlungsziel fehlt.') && d.due < d.date) no('due', 'Das Zahlungsziel liegt vor dem Rechnungsdatum.');
  if (d.discount && !(num(d.discount)! >= 0n && num(d.discount)! < 100n * E4)) no('discount', 'Prozentsatz zwischen 0 und 100 eintragen.');
  if (d.prepaid && !(num(d.prepaid)! >= 0n)) no('prepaid', 'Betrag wie 250,00 eintragen.');
  if (d.kind === 'fix') need('fixes', d.fixes, 'Nummer der alten Rechnung fehlt.');
  if (d.kind === 'final') {
    if (!d.paid.length) no('paid', 'Mindestens einen Abschlag eintragen.');
    d.paid.forEach((p, n) => {
      need(`paid.${n}.number`, p.number, 'Nummer fehlt.');
      need(`paid.${n}.date`, p.date, 'Datum fehlt.');
      if (!(num(p.net)! > 0n)) no(`paid.${n}.net`, 'Betrag wie 1.000,00 eintragen.');
      if (d.mode === 'normal' && !(num(p.tax) !== null && num(p.tax)! >= 0n)) no(`paid.${n}.tax`, 'Umsatzsteuer eintragen.');
    });
  }
  for (const f of d.files) if (!mime(f.name)) no('files', translate('„{name}“ darf keine Anlage sein. Erlaubt sind PDF, PNG, JPG, CSV, XLSX und ODS.', { name: f.name }));
  if (d.files.reduce((a, f) => a + f.bytes.length, 0) > LIMIT) no('files', 'Alle Anlagen zusammen dürfen höchstens 5 MB groß sein, sonst weisen viele Postfächer die Rechnung ab.');
  if (!d.items.length) no('items', 'Mindestens eine Position eintragen.');
  d.items.forEach((i, n) => {
    need(`items.${n}.name`, i.name, 'Bezeichnung fehlt.');
    const [q, p] = [num(i.qty), num(i.price)];
    if (q === null || q === 0n) no(`items.${n}.qty`, 'Menge wie 2 oder 1,5 eintragen.');
    if (p === null || p < 0n) no(`items.${n}.price`, p === null ? 'Preis wie 49,90 eintragen.' : 'Preise dürfen nicht negativ sein. Für eine Gutschrift die Menge negativ eintragen.');
  });
  return out;
}

// ---------- Schreiben ----------
export const PROFILE = { zugferd: 'urn:cen.eu:en16931:2017', xrechnung: 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0' };
/** Nur Zeichen, die in XML erlaubt sind */
const x = (s: string) => s.trim().replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const base64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
export function cii(d: Draft) {
  const t = totals(d);
  const notes = [d.note, ...Object.values(remarks(d))].filter((n) => n.trim());
  const { seller: s, buyer: b } = d;
  const el = (tag: string, content: string, attr = '') => (content ? `<ram:${tag}${attr}>${content}</ram:${tag}>` : '');
  const when = (iso: string) => (iso ? `<udt:DateTimeString format="102">${iso.replace(/-/g, '')}</udt:DateTimeString>` : '');
  const bare = (id: string) => x(id.replace(/\s/g, '').toUpperCase());
  const address = (p: Draft['buyer'] | Draft['seller']) => el('PostalTradeAddress', el('PostcodeCode', x(p.zip)) + el('LineOne', x(p.street)) + el('CityName', x(p.city)) + el('CountryID', 'DE'));
  const reach = (mail: string, ref = '') => (!mail.trim() && routing(ref) ? el('URIUniversalCommunication', el('URIID', x(ref), ' schemeID="0204"')) : mail.trim() ? el('URIUniversalCommunication', el('URIID', x(mail), ' schemeID="EM"')) : '');
  const reg = (id: string, scheme: string) => el('SpecifiedTaxRegistration', el('ID', id, ` schemeID="${scheme}"`));
  const contact = el('DefinedTradeContact', el('PersonName', x(s.person)) + el('TelephoneUniversalCommunication', el('CompleteNumber', x(s.phone))) + el('EmailURIUniversalCommunication', el('URIID', x(s.mail))));
  const category = (r: { cat: string; rate: string }) => el('CategoryCode', r.cat) + el('RateApplicablePercent', r.rate);
  const period = d.to && d.to !== d.from;
  // Ohne Umsatzsteuer-ID verlangt BR-CO-26 eine andere Kennung des Verkäufers: die Steuernummer steht dann auch in BT-29
  const lines = d.items.map((i, n) => {
    const rate = d.mode === 'normal' ? i.rate : '0';
    const r = t.rates.find((g) => g.rate === rate)!;
    return el('IncludedSupplyChainTradeLineItem', el('AssociatedDocumentLineDocument', el('LineID', String(n + 1))) + el('SpecifiedTradeProduct', el('Name', x(i.name)))
      + el('SpecifiedLineTradeAgreement', el('NetPriceProductTradePrice', el('ChargeAmount', plain(num(i.price) ?? 0n)))) + el('SpecifiedLineTradeDelivery', el('BilledQuantity', plain(num(i.qty) ?? 0n), ` unitCode="${i.unit}"`))
      + el('SpecifiedLineTradeSettlement', el('ApplicableTradeTax', el('TypeCode', 'VAT') + category(r)) + el('SpecifiedTradeSettlementLineMonetarySummation', el('LineTotalAmount', two(t.lines[n])))));
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
<rsm:ExchangedDocumentContext>${d.format === 'xrechnung' ? el('BusinessProcessSpecifiedDocumentContextParameter', el('ID', 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0')) : ''}${el('GuidelineSpecifiedDocumentContextParameter', el('ID', PROFILE[d.format]))}</rsm:ExchangedDocumentContext>
<rsm:ExchangedDocument>${el('ID', x(d.number))}${el('TypeCode', code(d))}${el('IssueDateTime', when(d.date))}${notes.map((n) => el('IncludedNote', el('Content', x(n)))).join('')}</rsm:ExchangedDocument>
<rsm:SupplyChainTradeTransaction>
${lines.join('\n')}
${el('ApplicableHeaderTradeAgreement', `${el('BuyerReference', x(b.ref))}
${el('SellerTradeParty', (s.vatId.trim() ? '' : el('ID', x(s.taxNo))) + el('Name', x(s.name)) + contact + address(s) + reach(s.mail) + reg(x(s.taxNo), 'FC') + reg(bare(s.vatId), 'VA'))}
${el('BuyerTradeParty', el('Name', x(b.name)) + address(b) + reach(b.mail, b.ref) + reg(bare(b.vatId), 'VA'))}
${el('BuyerOrderReferencedDocument', el('IssuerAssignedID', x(d.order)))}${el('ContractReferencedDocument', el('IssuerAssignedID', x(d.contract)))}
${d.files.map((f, n) => el('AdditionalReferencedDocument', el('IssuerAssignedID', `Anlage ${n + 1}`) + el('TypeCode', '916') + el('Name', x(f.name)) + el('AttachmentBinaryObject', base64(f.bytes), ` mimeCode="${mime(f.name)}" filename="${x(f.name)}"`))).join('\n')}`)}
<ram:ApplicableHeaderTradeDelivery>${period ? '' : el('ActualDeliverySupplyChainEvent', el('OccurrenceDateTime', when(d.from)))}</ram:ApplicableHeaderTradeDelivery>
${el('ApplicableHeaderTradeSettlement', `${el('PaymentReference', x(d.number))}${el('InvoiceCurrencyCode', 'EUR')}
${el('SpecifiedTradeSettlementPaymentMeans', el('TypeCode', '58') + el('PayeePartyCreditorFinancialAccount', el('IBANID', bare(s.iban)) + el('AccountName', x(s.holder.trim() || s.name))))}
${t.rates.map((r) => el('ApplicableTradeTax', el('CalculatedAmount', two(r.tax)) + el('TypeCode', 'VAT') + el('ExemptionReason', x(r.reason)) + el('BasisAmount', two(r.base)) + el('CategoryCode', r.cat) + el('ExemptionReasonCode', r.cat === 'AE' ? 'VATEX-EU-AE' : '') + el('DueDateTypeCode', remarks(d).ist ? '72' : '') + el('RateApplicablePercent', r.rate))).join('\n')}
${period ? el('BillingSpecifiedPeriod', el('StartDateTime', when(d.from)) + el('EndDateTime', when(d.to))) : ''}
${t.rates.filter((r) => r.discount).map((r) => el('SpecifiedTradeAllowanceCharge', '<ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator>' + el('CalculationPercent', plain(t.percent)) + el('BasisAmount', two(r.lines)) + el('ActualAmount', two(r.discount)) + el('ReasonCode', '95') + el('Reason', 'Rabatt') + el('CategoryTradeTax', el('TypeCode', 'VAT') + category(r)))).join('\n')}
${el('SpecifiedTradePaymentTerms', el('Description', `Zahlbar bis ${day(d.due)}`) + el('DueDateDateTime', when(d.due)))}
${el('SpecifiedTradeSettlementHeaderMonetarySummation', el('LineTotalAmount', two(t.sum)) + (t.discount ? el('AllowanceTotalAmount', two(t.discount)) : '') + el('TaxBasisTotalAmount', two(t.net)) + el('TaxTotalAmount', two(t.tax), ' currencyID="EUR"') + el('GrandTotalAmount', two(t.gross)) + (t.prepaid ? el('TotalPrepaidAmount', two(t.prepaid)) : '') + el('DuePayableAmount', two(t.due)))}
${d.kind === 'fix' ? el('InvoiceReferencedDocument', el('IssuerAssignedID', x(d.fixes)) + (d.fixesDate ? `<ram:FormattedIssueDateTime><qdt:DateTimeString xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" format="102">${d.fixesDate.replace(/-/g, '')}</qdt:DateTimeString></ram:FormattedIssueDateTime>` : '')) : ''}`)}
</rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>
`.replace(/\n{2,}/g, '\n');
}
/** Nächste Nummer: die letzte Zahl eins weiter, führende Nullen bleiben */
export const next = (n: string) => n.replace(/\d+(?=\D*$)/, (x) => String(BigInt(x) + 1n).padStart(x.length, '0'));
