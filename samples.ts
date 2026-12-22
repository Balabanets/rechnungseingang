// Erzeugt die Beispielrechnungen. Firmen, Kontonummern und Steuernummern sind erfunden (Bankleitzahl 00000000 gibt es nicht).
import { AFRelationship, PDFDocument, rgb, StandardFonts } from 'pdf-lib';

type Item = { name: string; qty: number; unit: string; price: number };
export type Data = {
  number: string; date: string; due: string; delivery: string; profile: string; iban: string; vatId: string; seller: string; items: Item[]; rate: number; tax?: number; gross?: number;
  street: string; city: string; mail: string;
  /** Käuferreferenz, nur in UBL */
  ref?: string;
};
const cent = (n: number) => Math.round(n * 100 + 1e-7) / 100;
const two = (n: number) => n.toFixed(2);
const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function sums(d: Data) {
  const net = cent(d.items.reduce((a, i) => a + cent(i.qty * i.price), 0));
  const tax = d.tax ?? cent((net * d.rate) / 100);
  return { net, tax, gross: d.gross ?? cent(net + tax) };
}
export function iban(account: string) {
  const bban = account.padStart(18, '0');
  let r = 0;
  for (const c of `${bban}131400`) r = (r * 10 + Number(c)) % 97;
  return `DE${String(98 - r).padStart(2, '0')}${bban}`;
}
export function vatId(eight: string) {
  let p = 10;
  for (const c of eight) p = (((Number(c) + p) % 10 || 10) * 2) % 11;
  return `DE${eight}${(11 - p) % 10}`;
}
const BUYER = { name: 'Werkstatt Kolbe & Tochter', street: 'Beispielweg 27', zip: '12345', city: 'Musterstadt', mail: 'rechnung@werkstatt-kolbe.example' };

export function cii(d: Data) {
  const s = sums(d);
  const dt = (iso: string) => `<udt:DateTimeString format="102">${iso.replace(/-/g, '')}</udt:DateTimeString>`;
  const small = d.profile.includes('minimum');
  const party = (tag: string, p: { name: string; street: string; zip: string; city: string }, tax = '') =>
    `<ram:${tag}><ram:Name>${x(p.name)}</ram:Name><ram:PostalTradeAddress><ram:PostcodeCode>${p.zip}</ram:PostcodeCode><ram:LineOne>${x(p.street)}</ram:LineOne><ram:CityName>${p.city}</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>${tax}</ram:${tag}>`;
  const [zip, city] = d.city.split(' ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
<rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>${d.profile}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>
<rsm:ExchangedDocument><ram:ID>${d.number}</ram:ID><ram:TypeCode>380</ram:TypeCode><ram:IssueDateTime>${dt(d.date)}</ram:IssueDateTime></rsm:ExchangedDocument>
<rsm:SupplyChainTradeTransaction>
${small ? '' : d.items.map((i, n) => `<ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>${n + 1}</ram:LineID></ram:AssociatedDocumentLineDocument><ram:SpecifiedTradeProduct><ram:Name>${x(i.name)}</ram:Name></ram:SpecifiedTradeProduct><ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${two(i.price)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement><ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${i.unit}">${i.qty}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery><ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>${d.rate}</ram:RateApplicablePercent></ram:ApplicableTradeTax><ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${two(cent(i.qty * i.price))}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement></ram:IncludedSupplyChainTradeLineItem>`).join('\n')}
<ram:ApplicableHeaderTradeAgreement>${party('SellerTradeParty', { name: d.seller, street: d.street, zip, city }, `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${d.vatId}</ram:ID></ram:SpecifiedTaxRegistration>`)}${party('BuyerTradeParty', BUYER)}</ram:ApplicableHeaderTradeAgreement>
<ram:ApplicableHeaderTradeDelivery>${d.delivery ? `<ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime>${dt(d.delivery)}</ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>` : ''}</ram:ApplicableHeaderTradeDelivery>
<ram:ApplicableHeaderTradeSettlement>${small ? '' : `<ram:PaymentReference>${d.number}</ram:PaymentReference>`}<ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>${small ? '' : `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${d.iban}</ram:IBANID><ram:AccountName>${x(d.seller)}</ram:AccountName></ram:PayeePartyCreditorFinancialAccount></ram:SpecifiedTradeSettlementPaymentMeans><ram:ApplicableTradeTax><ram:CalculatedAmount>${two(s.tax)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode><ram:BasisAmount>${two(s.net)}</ram:BasisAmount><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>${d.rate}</ram:RateApplicablePercent></ram:ApplicableTradeTax><ram:SpecifiedTradePaymentTerms><ram:DueDateDateTime>${dt(d.due)}</ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>`}
<ram:SpecifiedTradeSettlementHeaderMonetarySummation>${small ? '' : `<ram:LineTotalAmount>${two(s.net)}</ram:LineTotalAmount>`}<ram:TaxBasisTotalAmount>${two(s.net)}</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">${two(s.tax)}</ram:TaxTotalAmount><ram:GrandTotalAmount>${two(s.gross)}</ram:GrandTotalAmount><ram:DuePayableAmount>${two(s.gross)}</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation></ram:ApplicableHeaderTradeSettlement>
</rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;
}

export function ubl(d: Data) {
  const s = sums(d);
  const eur = (tag: string, n: number) => `<cbc:${tag} currencyID="EUR">${two(n)}</cbc:${tag}>`;
  const [zip, city] = d.city.split(' ');
  const cat = (tag: string) => `<cac:${tag}><cbc:ID>S</cbc:ID><cbc:Percent>${d.rate}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:${tag}>`;
  const party = (name: string, street: string, z: string, c: string, mail: string, vat = '') => `<cac:Party><cbc:EndpointID schemeID="EM">${mail}</cbc:EndpointID><cac:PostalAddress><cbc:StreetName>${street}</cbc:StreetName><cbc:CityName>${c}</cbc:CityName><cbc:PostalZone>${z}</cbc:PostalZone><cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>${vat ? `<cac:PartyTaxScheme><cbc:CompanyID>${vat}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}<cac:PartyLegalEntity><cbc:RegistrationName>${x(name)}</cbc:RegistrationName></cac:PartyLegalEntity>${vat ? `<cac:Contact><cbc:Name>Buchhaltung</cbc:Name><cbc:Telephone>+49 1234 000000</cbc:Telephone><cbc:ElectronicMail>${mail}</cbc:ElectronicMail></cac:Contact>` : ''}</cac:Party>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
<cbc:CustomizationID>${d.profile}</cbc:CustomizationID><cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID><cbc:ID>${d.number}</cbc:ID><cbc:IssueDate>${d.date}</cbc:IssueDate>${d.due ? `<cbc:DueDate>${d.due}</cbc:DueDate>` : ''}<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>${d.ref === '' ? '' : `<cbc:BuyerReference>${d.ref ?? 'Kolbe'}</cbc:BuyerReference>`}
<cac:AccountingSupplierParty>${party(d.seller, d.street, zip, city, d.mail, d.vatId)}</cac:AccountingSupplierParty><cac:AccountingCustomerParty>${party(BUYER.name, BUYER.street, BUYER.zip, BUYER.city, BUYER.mail)}</cac:AccountingCustomerParty>
${d.delivery ? `<cac:Delivery><cbc:ActualDeliveryDate>${d.delivery}</cbc:ActualDeliveryDate></cac:Delivery>` : ''}
<cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cbc:PaymentID>${d.number}</cbc:PaymentID><cac:PayeeFinancialAccount><cbc:ID>${d.iban}</cbc:ID><cbc:Name>${x(d.seller)}</cbc:Name></cac:PayeeFinancialAccount></cac:PaymentMeans>
<cac:TaxTotal>${eur('TaxAmount', s.tax)}<cac:TaxSubtotal>${eur('TaxableAmount', s.net)}${eur('TaxAmount', s.tax)}${cat('TaxCategory')}</cac:TaxSubtotal></cac:TaxTotal>
<cac:LegalMonetaryTotal>${eur('LineExtensionAmount', s.net)}${eur('TaxExclusiveAmount', s.net)}${eur('TaxInclusiveAmount', s.gross)}${eur('PayableAmount', s.gross)}</cac:LegalMonetaryTotal>
${d.items.map((i, n) => `<cac:InvoiceLine><cbc:ID>${n + 1}</cbc:ID><cbc:InvoicedQuantity unitCode="${i.unit}">${i.qty}</cbc:InvoicedQuantity>${eur('LineExtensionAmount', cent(i.qty * i.price))}<cac:Item><cbc:Name>${x(i.name)}</cbc:Name>${cat('ClassifiedTaxCategory')}</cac:Item><cac:Price>${eur('PriceAmount', i.price)}</cac:Price></cac:InvoiceLine>`).join('\n')}
</ubl:Invoice>`;
}

/** `shown` ist, was im PDF steht; `xml` darf davon abweichen */
export async function pdf(shown: Data, xml: string | null) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const [font, bold] = [await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold)];
  const put = (s: string, left: number, top: number, o: { size?: number; b?: boolean; right?: boolean } = {}) => {
    const f = o.b ? bold : font;
    page.drawText(s, { x: o.right ? left - f.widthOfTextAtSize(s, o.size ?? 10) : left, y: 842 - top, size: o.size ?? 10, font: f, color: rgb(0.1, 0.12, 0.16) });
  };
  const eur = (n: number) => `${n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const de = (iso: string) => iso.split('-').reverse().join('.');
  const line = (top: number) => page.drawLine({ start: { x: 56, y: 842 - top }, end: { x: 539, y: 842 - top }, thickness: 0.7, color: rgb(0.4, 0.43, 0.48) });
  const s = sums(shown);
  put(shown.seller, 56, 70, { size: 17, b: true });
  put(`${shown.street}, ${shown.city}`, 56, 88);
  put(BUYER.name, 56, 150); put(BUYER.street, 56, 164); put(`${BUYER.zip} ${BUYER.city}`, 56, 178);
  put('Rechnung', 56, 240, { size: 20, b: true });
  [['Rechnungsnummer', shown.number], ['Rechnungsdatum', de(shown.date)], ['Lieferdatum', de(shown.delivery || shown.date)], ['Zahlbar bis', de(shown.due || shown.date)]].forEach(([a, b], i) => { put(a, 340, 150 + i * 15); put(b, 539, 150 + i * 15, { right: true }); });
  put('Menge', 56, 280, { b: true }); put('Bezeichnung', 110, 280, { b: true }); put('Einzelpreis', 450, 280, { b: true, right: true }); put('Summe', 539, 280, { b: true, right: true });
  line(287);
  shown.items.forEach((i, n) => { const y = 305 + n * 19; put(`${i.qty}`.replace('.', ','), 56, y); put(i.name, 110, y); put(eur(i.price), 450, y, { right: true }); put(eur(cent(i.qty * i.price)), 539, y, { right: true }); });
  const y = 322 + shown.items.length * 19;
  line(y - 12);
  put('Nettobetrag', 340, y + 6); put(eur(s.net), 539, y + 6, { right: true });
  put(`Umsatzsteuer ${shown.rate} %`, 340, y + 22); put(eur(s.tax), 539, y + 22, { right: true });
  put('Rechnungsbetrag', 340, y + 42, { b: true, size: 12 }); put(eur(s.gross), 539, y + 42, { b: true, size: 12, right: true });
  put(`Bitte überweisen Sie auf das Konto ${shown.iban.replace(/(.{4})(?=.)/g, '$1 ')}.`, 56, y + 90);
  line(760); put(`Umsatzsteuer-ID ${shown.vatId}`, 56, 775, { size: 8.5 }); put(shown.mail, 539, 775, { size: 8.5, right: true });
  doc.setTitle(`Rechnung ${shown.number}`);
  if (xml) await doc.attach(new TextEncoder().encode(xml), 'factur-x.xml', { mimeType: 'text/xml', description: 'Rechnungsdaten', afRelationship: AFRelationship.Alternative });
  return doc.save();
}

const EN = 'urn:cen.eu:en16931:2017';
const base: Data = {
  number: 'TB-2026-0118', date: '2026-12-14', due: '2026-12-28', delivery: '2026-12-11', profile: EN, iban: iban('4711001234'), vatId: vatId('99887766'), seller: 'Teilehandel Brandt GmbH', street: 'Musterring 8', city: '12345 Musterstadt',
  mail: 'rechnung@teilehandel-brandt.example', rate: 19,
  items: [{ name: 'Bremsbeläge Vorderachse, Satz', qty: 2, unit: 'SET', price: 48.9 }, { name: 'Ölfilter', qty: 10, unit: 'H87', price: 7.35 }, { name: 'Motoröl 5W-30, Fass', qty: 60, unit: 'LTR', price: 4.2 }],
};
export async function samples(): Promise<Record<string, Uint8Array | string>> {
  const xr = 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0';
  const reifen: Data = { ...base, number: 'R-88213', date: '2026-12-15', due: '2026-12-29', delivery: '2026-12-15', seller: 'Reifen Nord e.K.', street: 'Beispielkai 3', city: '12345 Musterstadt', mail: 'buero@reifen-nord.example', iban: iban('8150009'), vatId: vatId('99776655'),
    profile: xr, items: [{ name: 'Winterreifen 205/55 R16', qty: 8, unit: 'H87', price: 71.5 }, { name: 'Altreifen entsorgen', qty: 8, unit: 'H87', price: 3 }], tax: 108.68, gross: 704.68 };
  const kasse: Data = { ...base, number: '2026/044', date: '2026-12-16', delivery: '2026-12-16', due: '2026-12-30', seller: 'Bürobedarf Sommer', street: 'Musterplatz 1', mail: 'post@buero-sommer.example', vatId: vatId('99665544'), iban: iban('2300456'), profile: 'urn:factur-x.eu:1p0:minimum', items: [{ name: 'Druckerpapier A4, Karton', qty: 3, unit: 'H87', price: 24.5 }] };
  return {
    'in-ordnung.pdf': await pdf(base, cii(base)),
    'andere-iban.pdf': await pdf({ ...base, number: 'TB-2026-0131' }, cii({ ...base, number: 'TB-2026-0131', iban: iban('99000777') })),
    'falsch-gerechnet.xml': ubl(reifen),
    'ohne-referenz.xml': ubl({ ...reifen, number: 'R-88240', ref: '', tax: undefined, gross: undefined }),
    'nur-minimum.pdf': await pdf(kasse, cii(kasse)),
  };
}
