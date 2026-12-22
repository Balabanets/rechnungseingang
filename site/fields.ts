// Wo ein Feld der Norm EN 16931 in den beiden Schreibweisen steht. Pfade gekürzt um das Wurzelelement.
const T = 'SupplyChainTradeTransaction/ApplicableHeaderTrade';
const L = 'IncludedSupplyChainTradeLineItem/';
const SUM = `${T}Settlement/SpecifiedTradeSettlementHeaderMonetarySummation/`;
const SELL = `${T}Agreement/SellerTradeParty/`;
const BUY = `${T}Agreement/BuyerTradeParty/`;
const TAX = `${T}Settlement/ApplicableTradeTax/`;
const PAY = `${T}Settlement/SpecifiedTradeSettlementPaymentMeans/`;
const S = 'AccountingSupplierParty/Party/';
const B = 'AccountingCustomerParty/Party/';

/** Feld → [Bezeichnung, Pfad in UBL, Pfad in CII (ZUGFeRD)] */
export const FIELDS: Record<string, [string, string, string]> = {
  'BT-1': ['Rechnungsnummer', 'ID', 'ExchangedDocument/ID'],
  'BT-2': ['Ausstellungsdatum', 'IssueDate', 'ExchangedDocument/IssueDateTime/DateTimeString'],
  'BT-3': ['Art des Belegs', 'InvoiceTypeCode', 'ExchangedDocument/TypeCode'],
  'BT-5': ['Währung', 'DocumentCurrencyCode', `${T}Settlement/InvoiceCurrencyCode`],
  'BT-8': ['Zeitpunkt der Besteuerung', 'InvoicePeriod/DescriptionCode', `${T}Settlement/ApplicableTradeTax/DueDateTypeCode`],
  'BT-9': ['Fälligkeitsdatum', 'DueDate', `${T}Settlement/SpecifiedTradePaymentTerms/DueDateDateTime`],
  'BT-10': ['Käuferreferenz, Leitweg-ID', 'BuyerReference', `${T}Agreement/BuyerReference`],
  'BT-20': ['Zahlungsbedingungen', 'PaymentTerms/Note', `${T}Settlement/SpecifiedTradePaymentTerms/Description`],
  'BT-22': ['Freitext', 'Note', 'ExchangedDocument/IncludedNote/Content'],
  'BT-23': ['Geschäftsprozess', 'ProfileID', 'ExchangedDocumentContext/BusinessProcessSpecifiedDocumentContextParameter/ID'],
  'BT-24': ['Kennung des Standards', 'CustomizationID', 'ExchangedDocumentContext/GuidelineSpecifiedDocumentContextParameter/ID'],
  'BT-25': ['Nummer der früheren Rechnung', 'BillingReference/InvoiceDocumentReference/ID', `${T}Settlement/InvoiceReferencedDocument/IssuerAssignedID`],
  'BT-27': ['Name des Verkäufers', `${S}PartyLegalEntity/RegistrationName`, `${SELL}Name`],
  'BT-31': ['Umsatzsteuer-ID des Verkäufers', `${S}PartyTaxScheme/CompanyID (TaxScheme/ID = VAT)`, `${SELL}SpecifiedTaxRegistration/ID[@schemeID="VA"]`],
  'BT-32': ['Steuernummer des Verkäufers', `${S}PartyTaxScheme/CompanyID (TaxScheme/ID = FC)`, `${SELL}SpecifiedTaxRegistration/ID[@schemeID="FC"]`],
  'BT-34': ['Elektronische Adresse des Verkäufers', `${S}EndpointID`, `${SELL}URIUniversalCommunication/URIID`],
  'BT-35': ['Straße des Verkäufers', `${S}PostalAddress/StreetName`, `${SELL}PostalTradeAddress/LineOne`],
  'BT-37': ['Ort des Verkäufers', `${S}PostalAddress/CityName`, `${SELL}PostalTradeAddress/CityName`],
  'BT-38': ['Postleitzahl des Verkäufers', `${S}PostalAddress/PostalZone`, `${SELL}PostalTradeAddress/PostcodeCode`],
  'BT-40': ['Land des Verkäufers', `${S}PostalAddress/Country/IdentificationCode`, `${SELL}PostalTradeAddress/CountryID`],
  'BT-41': ['Ansprechpartner', `${S}Contact/Name`, `${SELL}DefinedTradeContact/PersonName`],
  'BT-42': ['Telefon des Ansprechpartners', `${S}Contact/Telephone`, `${SELL}DefinedTradeContact/TelephoneUniversalCommunication/CompleteNumber`],
  'BT-43': ['E-Mail des Ansprechpartners', `${S}Contact/ElectronicMail`, `${SELL}DefinedTradeContact/EmailURIUniversalCommunication/URIID`],
  'BT-44': ['Name des Käufers', `${B}PartyLegalEntity/RegistrationName`, `${BUY}Name`],
  'BT-48': ['Umsatzsteuer-ID des Käufers', `${B}PartyTaxScheme/CompanyID`, `${BUY}SpecifiedTaxRegistration/ID[@schemeID="VA"]`],
  'BT-49': ['Elektronische Adresse des Käufers', `${B}EndpointID`, `${BUY}URIUniversalCommunication/URIID`],
  'BT-50': ['Straße des Käufers', `${B}PostalAddress/StreetName`, `${BUY}PostalTradeAddress/LineOne`],
  'BT-52': ['Ort des Käufers', `${B}PostalAddress/CityName`, `${BUY}PostalTradeAddress/CityName`],
  'BT-53': ['Postleitzahl des Käufers', `${B}PostalAddress/PostalZone`, `${BUY}PostalTradeAddress/PostcodeCode`],
  'BT-55': ['Land des Käufers', `${B}PostalAddress/Country/IdentificationCode`, `${BUY}PostalTradeAddress/CountryID`],
  'BT-72': ['Lieferdatum', 'Delivery/ActualDeliveryDate', `${T}Delivery/ActualDeliverySupplyChainEvent/OccurrenceDateTime`],
  'BT-73': ['Beginn des Zeitraums', 'InvoicePeriod/StartDate', `${T}Settlement/BillingSpecifiedPeriod/StartDateTime`],
  'BT-74': ['Ende des Zeitraums', 'InvoicePeriod/EndDate', `${T}Settlement/BillingSpecifiedPeriod/EndDateTime`],
  'BT-81': ['Zahlungsart', 'PaymentMeans/PaymentMeansCode', `${PAY}TypeCode`],
  'BT-84': ['IBAN', 'PaymentMeans/PayeeFinancialAccount/ID', `${PAY}PayeePartyCreditorFinancialAccount/IBANID`],
  'BT-89': ['Mandatsreferenz', 'PaymentMeans/PaymentMandate/ID', `${T}Settlement/SpecifiedTradePaymentTerms/DirectDebitMandateID`],
  'BT-90': ['Gläubiger-ID', `${S}PartyIdentification/ID[@schemeID="SEPA"]`, `${T}Settlement/CreditorReferenceID`],
  'BT-91': ['IBAN für die Lastschrift', 'PaymentMeans/PaymentMandate/PayerFinancialAccount/ID', `${PAY}PayerPartyDebtorFinancialAccount/IBANID`],
  'BT-92': ['Nachlass', 'AllowanceCharge/Amount (ChargeIndicator = false)', `${T}Settlement/SpecifiedTradeAllowanceCharge/ActualAmount`],
  'BT-95': ['Umsatzsteuerart des Nachlasses', 'AllowanceCharge/TaxCategory/ID', `${T}Settlement/SpecifiedTradeAllowanceCharge/CategoryTradeTax/CategoryCode`],
  'BT-97': ['Grund des Nachlasses', 'AllowanceCharge/AllowanceChargeReason', `${T}Settlement/SpecifiedTradeAllowanceCharge/Reason`],
  'BT-99': ['Zuschlag', 'AllowanceCharge/Amount (ChargeIndicator = true)', `${T}Settlement/SpecifiedTradeAllowanceCharge/ActualAmount`],
  'BT-104': ['Grund des Zuschlags', 'AllowanceCharge/AllowanceChargeReason', `${T}Settlement/SpecifiedTradeAllowanceCharge/Reason`],
  'BT-106': ['Summe der Positionen', 'LegalMonetaryTotal/LineExtensionAmount', `${SUM}LineTotalAmount`],
  'BT-107': ['Summe der Nachlässe', 'LegalMonetaryTotal/AllowanceTotalAmount', `${SUM}AllowanceTotalAmount`],
  'BT-108': ['Summe der Zuschläge', 'LegalMonetaryTotal/ChargeTotalAmount', `${SUM}ChargeTotalAmount`],
  'BT-109': ['Nettosumme', 'LegalMonetaryTotal/TaxExclusiveAmount', `${SUM}TaxBasisTotalAmount`],
  'BT-110': ['Umsatzsteuer gesamt', 'TaxTotal/TaxAmount', `${SUM}TaxTotalAmount`],
  'BT-112': ['Bruttosumme', 'LegalMonetaryTotal/TaxInclusiveAmount', `${SUM}GrandTotalAmount`],
  'BT-113': ['Schon gezahlt', 'LegalMonetaryTotal/PrepaidAmount', `${SUM}TotalPrepaidAmount`],
  'BT-115': ['Zahlbetrag', 'LegalMonetaryTotal/PayableAmount', `${SUM}DuePayableAmount`],
  'BT-116': ['Grundlage je Steuersatz', 'TaxTotal/TaxSubtotal/TaxableAmount', `${TAX}BasisAmount`],
  'BT-117': ['Steuerbetrag je Steuersatz', 'TaxTotal/TaxSubtotal/TaxAmount', `${TAX}CalculatedAmount`],
  'BT-118': ['Umsatzsteuerart', 'TaxTotal/TaxSubtotal/TaxCategory/ID', `${TAX}CategoryCode`],
  'BT-119': ['Steuersatz', 'TaxTotal/TaxSubtotal/TaxCategory/Percent', `${TAX}RateApplicablePercent`],
  'BT-120': ['Grund der Befreiung', 'TaxTotal/TaxSubtotal/TaxCategory/TaxExemptionReason', `${TAX}ExemptionReason`],
  'BT-126': ['Nummer der Position', 'InvoiceLine/ID', `${L}AssociatedDocumentLineDocument/LineID`],
  'BT-129': ['Menge', 'InvoiceLine/InvoicedQuantity', `${L}SpecifiedLineTradeDelivery/BilledQuantity`],
  'BT-130': ['Mengeneinheit', 'InvoiceLine/InvoicedQuantity/@unitCode', `${L}SpecifiedLineTradeDelivery/BilledQuantity/@unitCode`],
  'BT-131': ['Nettobetrag der Position', 'InvoiceLine/LineExtensionAmount', `${L}SpecifiedLineTradeSettlement/SpecifiedTradeSettlementLineMonetarySummation/LineTotalAmount`],
  'BT-146': ['Einzelpreis netto', 'InvoiceLine/Price/PriceAmount', `${L}SpecifiedLineTradeAgreement/NetPriceProductTradePrice/ChargeAmount`],
  'BT-151': ['Umsatzsteuerart der Position', 'InvoiceLine/Item/ClassifiedTaxCategory/ID', `${L}SpecifiedLineTradeSettlement/ApplicableTradeTax/CategoryCode`],
  'BT-152': ['Steuersatz der Position', 'InvoiceLine/Item/ClassifiedTaxCategory/Percent', `${L}SpecifiedLineTradeSettlement/ApplicableTradeTax/RateApplicablePercent`],
  'BT-153': ['Bezeichnung', 'InvoiceLine/Item/Name', `${L}SpecifiedTradeProduct/Name`],
};

/** Pflichtangabe nach § 14 Abs. 4 UStG → Felder, in denen sie steht. Nach der Zuordnungstabelle von KoSIT und FeRD, die das BMF empfiehlt. */
export const DUTY_FIELDS: [number | string, string, string[]][] = [
  [1, 'Vollständiger Name und vollständige Anschrift von Verkäufer und Käufer', ['BT-27', 'BT-35', 'BT-37', 'BT-38', 'BT-40', 'BT-44', 'BT-50', 'BT-52', 'BT-53', 'BT-55']], [2, 'Steuernummer oder Umsatzsteuer-ID des Verkäufers', ['BT-31', 'BT-32']], [3, 'Ausstellungsdatum', ['BT-2']], [4, 'Fortlaufende Rechnungsnummer', ['BT-1']],
  [5, 'Menge und Art der Ware oder Umfang und Art der Leistung', ['BT-129', 'BT-130', 'BT-153']], [6, 'Zeitpunkt der Lieferung oder Leistung. Bei einem Monat: erster und letzter Tag', ['BT-72', 'BT-73', 'BT-74']], ['6a', 'Ab 2028: „Versteuerung nach vereinnahmten Entgelten“, wenn der Verkäufer so versteuert', ['BT-22', 'BT-8']], [7, 'Entgelt, aufgeteilt nach Steuersätzen, und vereinbarte Nachlässe', ['BT-116', 'BT-92', 'BT-20']], [8, 'Steuersatz und Steuerbetrag oder Hinweis auf die Befreiung', ['BT-119', 'BT-117', 'BT-120']],
];
