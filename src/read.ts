/** Liest die beiden zugelassenen Schreibweisen der europäischen Norm (CII und UBL) in ein gemeinsames Modell. */
import { say, type Said } from './lang.ts';

export type Party = { name: string; street: string; zip: string; city: string; country: string; vatId: string; taxNo: string; mail: string; person: string; phone: string };
export type Line = { id: string; name: string; note: string; qty: string; unit: string; price: string; base: string; net: string; cat: string; rate: string; counts: boolean };
export type Vat = { cat: string; rate: string; base: string; amount: string; reason: string };
export type Extra = { charge: boolean; amount: string; reason: string };
/** Anlage: entweder eingebettet (`data`, Base64) oder nur ein Verweis ins Netz (`link`) */
export type Attached = { name: string; mime: string; data: string; link: string };
export type Invoice = {
  syntax: 'CII' | 'UBL'; profile: string; type: string; number: string; date: string; due: string; delivery: string; currency: string; buyerRef: string; order: string;
  seller: Party; buyer: Party; lines: Line[]; extras: Extra[]; vat: Vat[];
  sum: { lines: string; allowances: string; charges: string; net: string; tax: string; gross: string; prepaid: string; rounding: string; due: string };
  pay: { code: string; iban: string; bic: string; name: string; ref: string }; terms: string; notes: string[]; files: Attached[];
  /** Zeitraum der Leistung */
  from: string; to: string;
  /** Weitere Angaben, die nur angezeigt werden: Vertrag, Projekt, Lieferanschrift und so weiter */
  more: [label: string, value: string][];
};
export class NotAnInvoice extends Error {
  said: Said;
  constructor(said: Said) { super(said.de); this.said = said; }
}

/** Folgt einem Pfad ohne Rücksicht auf Namensraumkürzel, die jedes Programm anders wählt */
function all(from: Element | undefined, path: string): Element[] {
  return path.split('/').reduce<Element[]>((nodes, name) => nodes.flatMap((n) => [...n.children].filter((c) => c.localName === name)), from ? [from] : []);
}
const one = (from: Element | undefined, path: string) => all(from, path)[0] as Element | undefined;
const text = (from: Element | undefined, path: string) => one(from, path)?.textContent?.trim() ?? '';
const byScheme = (from: Element | undefined, path: string, scheme: string) => all(from, path).find((e) => e.getAttribute('schemeID') === scheme)?.textContent?.trim() ?? '';
const join = (...parts: string[]) => parts.filter(Boolean).join(', ');
const filled = (rows: [string, string][]) => rows.filter(([, v]) => v);
/** 20261222 und 2026-12-22 werden beide zu 2026-12-22 */
const date = (s: string) => (/^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : s.slice(0, 10));

export function readXml(source: string): Invoice {
  const doc = new DOMParser().parseFromString(source.replace(/^\uFEFF/, ''), 'application/xml');
  if (doc.querySelector('parsererror')) throw new NotAnInvoice(say('Die Datei ist kein lesbares XML. Sie ist beschädigt oder unvollständig.'));
  const root = doc.documentElement;
  if (root.localName === 'CrossIndustryInvoice') return cii(root);
  if (root.localName === 'Invoice' || root.localName === 'CreditNote') return ubl(root);
  if (root.localName === 'CrossIndustryDocument') throw new NotAnInvoice(say('Das ist das alte Format ZUGFeRD 1.0. Es gilt nicht als E-Rechnung, der Lieferant muss auf eine neuere Fassung umstellen.'));
  throw new NotAnInvoice(say('Das ist XML, aber keine Rechnung (gefunden: {name}).', { name: root.localName }));
}

function cii(root: Element): Invoice {
  const doc = one(root, 'ExchangedDocument');
  const deal = one(root, 'SupplyChainTradeTransaction');
  const [agree, ship, settle] = ['ApplicableHeaderTradeAgreement', 'ApplicableHeaderTradeDelivery', 'ApplicableHeaderTradeSettlement'].map((n) => one(deal, n));
  const sum = one(settle, 'SpecifiedTradeSettlementHeaderMonetarySummation');
  const means = one(settle, 'SpecifiedTradeSettlementPaymentMeans');
  const currency = text(settle, 'InvoiceCurrencyCode');
  const party = (p: Element | undefined): Party => {
    const a = one(p, 'PostalTradeAddress');
    return {
      name: text(p, 'Name'), street: text(a, 'LineOne'), zip: text(a, 'PostcodeCode'), city: text(a, 'CityName'), country: text(a, 'CountryID'),
      vatId: byScheme(p, 'SpecifiedTaxRegistration/ID', 'VA'), taxNo: byScheme(p, 'SpecifiedTaxRegistration/ID', 'FC'), mail: text(p, 'DefinedTradeContact/EmailURIUniversalCommunication/URIID') || text(p, 'URIUniversalCommunication/URIID'),
      person: text(p, 'DefinedTradeContact/PersonName'), phone: text(p, 'DefinedTradeContact/TelephoneUniversalCommunication/CompleteNumber'),
    };
  };
  const extra = (e: Element): Extra => ({ charge: text(e, 'ChargeIndicator/Indicator') === 'true', amount: text(e, 'ActualAmount'), reason: text(e, 'Reason') });
  const taxes = all(sum, 'TaxTotalAmount');
  const [from, to] = ['Start', 'End'].map((n) => date(text(settle, `BillingSpecifiedPeriod/${n}DateTime/DateTimeString`)));
  const place = one(ship, 'ShipToTradeParty');
  return {
    syntax: 'CII', profile: text(root, 'ExchangedDocumentContext/GuidelineSpecifiedDocumentContextParameter/ID'), type: text(doc, 'TypeCode'), number: text(doc, 'ID'),
    date: date(text(doc, 'IssueDateTime/DateTimeString')), due: date(text(settle, 'SpecifiedTradePaymentTerms/DueDateDateTime/DateTimeString')),
    delivery: date(text(ship, 'ActualDeliverySupplyChainEvent/OccurrenceDateTime/DateTimeString') || text(settle, 'BillingSpecifiedPeriod/EndDateTime/DateTimeString')
      || text(deal, 'IncludedSupplyChainTradeLineItem/SpecifiedLineTradeSettlement/BillingSpecifiedPeriod/EndDateTime/DateTimeString')),
    currency, buyerRef: text(agree, 'BuyerReference'), order: text(agree, 'BuyerOrderReferencedDocument/IssuerAssignedID'),
    seller: party(one(agree, 'SellerTradeParty')), buyer: party(one(agree, 'BuyerTradeParty')),
    lines: all(deal, 'IncludedSupplyChainTradeLineItem').map((l) => {
      const [product, price, qty, s] = [one(l, 'SpecifiedTradeProduct'), one(l, 'SpecifiedLineTradeAgreement/NetPriceProductTradePrice'), one(l, 'SpecifiedLineTradeDelivery/BilledQuantity'), one(l, 'SpecifiedLineTradeSettlement')];
      return {
        id: text(l, 'AssociatedDocumentLineDocument/LineID'), name: text(product, 'Name'), note: [text(product, 'Description'), ...all(l, 'AssociatedDocumentLineDocument/IncludedNote/Content').map((n) => n.textContent!.trim()), ...all(product, 'ApplicableProductCharacteristic').map((c) => `${text(c, 'Description')}: ${text(c, 'Value')}`)].filter(Boolean).join('\n'), qty: qty?.textContent?.trim() ?? '', unit: qty?.getAttribute('unitCode') ?? '',
        price: text(price, 'ChargeAmount'), base: text(price, 'BasisQuantity'), net: text(s, 'SpecifiedTradeSettlementLineMonetarySummation/LineTotalAmount'),
        cat: text(s, 'ApplicableTradeTax/CategoryCode'), rate: text(s, 'ApplicableTradeTax/RateApplicablePercent'),
        // ZUGFeRD Extended kennt Zwischensummen und reine Hinweiszeilen, die nicht mitgezählt werden
        counts: !['GROUP', 'INFORMATION'].includes(text(l, 'AssociatedDocumentLineDocument/LineStatusReasonCode')),
      };
    }),
    extras: all(settle, 'SpecifiedTradeAllowanceCharge').map(extra),
    vat: all(settle, 'ApplicableTradeTax').map((t) => ({ cat: text(t, 'CategoryCode'), rate: text(t, 'RateApplicablePercent'), base: text(t, 'BasisAmount'), amount: text(t, 'CalculatedAmount'), reason: text(t, 'ExemptionReason') })),
    sum: {
      lines: text(sum, 'LineTotalAmount'), allowances: text(sum, 'AllowanceTotalAmount'), charges: text(sum, 'ChargeTotalAmount'), net: text(sum, 'TaxBasisTotalAmount'),
      tax: (taxes.find((t) => t.getAttribute('currencyID') === currency) ?? taxes[0])?.textContent?.trim() ?? '',
      gross: text(sum, 'GrandTotalAmount'), prepaid: text(sum, 'TotalPrepaidAmount'), rounding: text(sum, 'RoundingAmount'), due: text(sum, 'DuePayableAmount'),
    },
    pay: {
      code: text(means, 'TypeCode'), iban: text(means, 'PayeePartyCreditorFinancialAccount/IBANID'), bic: text(means, 'PayeeSpecifiedCreditorFinancialInstitution/BICID'),
      name: text(means, 'PayeePartyCreditorFinancialAccount/AccountName'), ref: text(settle, 'PaymentReference'),
    },
    terms: all(settle, 'SpecifiedTradePaymentTerms/Description').map((n) => n.textContent!.trim()).join('\n'), notes: all(doc, 'IncludedNote/Content').map((n) => n.textContent!.trim()).filter(Boolean), from, to,
    files: all(agree, 'AdditionalReferencedDocument').map((a) => {
      const f = one(a, 'AttachmentBinaryObject');
      return { name: f?.getAttribute('filename') || text(a, 'Name') || text(a, 'IssuerAssignedID'), mime: f?.getAttribute('mimeCode') ?? '', data: f?.textContent ?? '', link: text(a, 'URIID') };
    }).filter((f) => f.data || f.link),
    more: filled([
      ['Vertrag', text(agree, 'ContractReferencedDocument/IssuerAssignedID')], ['Projekt', join(text(agree, 'SpecifiedProcuringProject/ID'), text(agree, 'SpecifiedProcuringProject/Name'))], ['Lieferschein', text(ship, 'DespatchAdviceReferencedDocument/IssuerAssignedID')],
      ['Bezug auf Rechnung', all(settle, 'InvoiceReferencedDocument').map((r) => join(text(r, 'IssuerAssignedID'), date(text(r, 'FormattedIssueDateTime/DateTimeString')))).join('; ')],
      ['Geliefert an', join(text(place, 'Name'), text(place, 'PostalTradeAddress/LineOne'), `${text(place, 'PostalTradeAddress/PostcodeCode')} ${text(place, 'PostalTradeAddress/CityName')}`.trim())],
      ['Zahlung an', text(settle, 'PayeeTradeParty/Name')], ['Steuervertreter', text(agree, 'SellerTaxRepresentativeTradeParty/Name')],
    ]),
  };
}

function ubl(root: Element): Invoice {
  const credit = root.localName === 'CreditNote';
  const party = (p: Element | undefined): Party => {
    const a = one(p, 'PostalAddress');
    const tax = all(p, 'PartyTaxScheme').map((t) => [text(t, 'TaxScheme/ID'), text(t, 'CompanyID')]);
    return {
      name: text(p, 'PartyLegalEntity/RegistrationName') || text(p, 'PartyName/Name'), street: text(a, 'StreetName'), zip: text(a, 'PostalZone'), city: text(a, 'CityName'), country: text(a, 'Country/IdentificationCode'),
      vatId: tax.find(([s]) => s === 'VAT')?.[1] ?? '', taxNo: tax.find(([s]) => s !== 'VAT')?.[1] ?? '', mail: text(p, 'Contact/ElectronicMail'), person: text(p, 'Contact/Name'), phone: text(p, 'Contact/Telephone'),
    };
  };
  const sum = one(root, 'LegalMonetaryTotal');
  const means = one(root, 'PaymentMeans');
  const currency = text(root, 'DocumentCurrencyCode');
  const totals = all(root, 'TaxTotal');
  const total = totals.find((t) => one(t, 'TaxAmount')?.getAttribute('currencyID') === currency) ?? totals[0];
  const [from, to] = ['Start', 'End'].map((n) => date(text(root, `InvoicePeriod/${n}Date`)));
  const place = one(root, 'Delivery/DeliveryLocation/Address');
  return {
    syntax: 'UBL', profile: text(root, 'CustomizationID'), type: text(root, credit ? 'CreditNoteTypeCode' : 'InvoiceTypeCode'), number: text(root, 'ID'), date: date(text(root, 'IssueDate')),
    due: date(text(root, 'DueDate') || text(means, 'PaymentDueDate')), delivery: date(text(root, 'Delivery/ActualDeliveryDate') || text(root, 'InvoicePeriod/EndDate') || text(root, `${credit ? 'CreditNoteLine' : 'InvoiceLine'}/InvoicePeriod/EndDate`)), currency,
    buyerRef: text(root, 'BuyerReference'), order: text(root, 'OrderReference/ID'), seller: party(one(root, 'AccountingSupplierParty/Party')), buyer: party(one(root, 'AccountingCustomerParty/Party')),
    lines: all(root, credit ? 'CreditNoteLine' : 'InvoiceLine').map((l) => {
      const qty = one(l, credit ? 'CreditedQuantity' : 'InvoicedQuantity');
      return {
        id: text(l, 'ID'), name: text(l, 'Item/Name'), note: [text(l, 'Item/Description'), text(l, 'Note'), ...all(l, 'Item/AdditionalItemProperty').map((c) => `${text(c, 'Name')}: ${text(c, 'Value')}`)].filter(Boolean).join('\n'), qty: qty?.textContent?.trim() ?? '', unit: qty?.getAttribute('unitCode') ?? '', price: text(l, 'Price/PriceAmount'), base: text(l, 'Price/BaseQuantity'),
        net: text(l, 'LineExtensionAmount'), cat: text(l, 'Item/ClassifiedTaxCategory/ID'), rate: text(l, 'Item/ClassifiedTaxCategory/Percent'), counts: true,
      };
    }),
    extras: all(root, 'AllowanceCharge').map((e) => ({ charge: text(e, 'ChargeIndicator') === 'true', amount: text(e, 'Amount'), reason: text(e, 'AllowanceChargeReason') })),
    vat: all(total, 'TaxSubtotal').map((t) => ({ cat: text(t, 'TaxCategory/ID'), rate: text(t, 'TaxCategory/Percent'), base: text(t, 'TaxableAmount'), amount: text(t, 'TaxAmount'), reason: text(t, 'TaxCategory/TaxExemptionReason') })),
    sum: {
      lines: text(sum, 'LineExtensionAmount'), allowances: text(sum, 'AllowanceTotalAmount'), charges: text(sum, 'ChargeTotalAmount'), net: text(sum, 'TaxExclusiveAmount'), tax: text(total, 'TaxAmount'),
      gross: text(sum, 'TaxInclusiveAmount'), prepaid: text(sum, 'PrepaidAmount'), rounding: text(sum, 'PayableRoundingAmount'), due: text(sum, 'PayableAmount'),
    },
    pay: { code: text(means, 'PaymentMeansCode'), iban: text(means, 'PayeeFinancialAccount/ID'), bic: text(means, 'PayeeFinancialAccount/FinancialInstitutionBranch/ID'), name: text(means, 'PayeeFinancialAccount/Name'), ref: text(means, 'PaymentID') },
    terms: all(root, 'PaymentTerms/Note').map((n) => n.textContent!.trim()).join('\n'), notes: all(root, 'Note').map((n) => n.textContent!.trim()).filter(Boolean), from, to,
    files: all(root, 'AdditionalDocumentReference').map((a) => {
      const f = one(a, 'Attachment/EmbeddedDocumentBinaryObject');
      return { name: f?.getAttribute('filename') || text(a, 'DocumentDescription') || text(a, 'ID'), mime: f?.getAttribute('mimeCode') ?? '', data: f?.textContent ?? '', link: text(a, 'Attachment/ExternalReference/URI') };
    }).filter((f) => f.data || f.link),
    more: filled([
      ['Vertrag', text(root, 'ContractDocumentReference/ID')], ['Projekt', text(root, 'ProjectReference/ID')], ['Lieferschein', text(root, 'DespatchDocumentReference/ID')],
      ['Bezug auf Rechnung', all(root, 'BillingReference/InvoiceDocumentReference').map((r) => join(text(r, 'ID'), text(r, 'IssueDate'))).join('; ')],
      ['Geliefert an', join(text(root, 'Delivery/DeliveryParty/PartyName/Name'), text(place, 'StreetName'), `${text(place, 'PostalZone')} ${text(place, 'CityName')}`.trim())],
      ['Zahlung an', text(root, 'PayeeParty/PartyName/Name')], ['Steuervertreter', text(root, 'TaxRepresentativeParty/PartyName/Name')],
    ]),
  };
}

/** XML nennt seine Kodierung in der ersten Zeile, ältere Programme schreiben ISO-8859-1 */
export function decode(raw: Uint8Array) {
  const utf16 = raw[0] === 0xff && raw[1] === 0xfe ? 'utf-16le' : raw[0] === 0xfe && raw[1] === 0xff ? 'utf-16be' : null;
  const head = new TextDecoder('latin1').decode(raw.slice(0, 200));
  try {
    return new TextDecoder(utf16 ?? head.match(/encoding=["']([\w-]+)["']/i)?.[1] ?? 'utf-8').decode(raw);
  } catch {
    return new TextDecoder().decode(raw);
  }
}
