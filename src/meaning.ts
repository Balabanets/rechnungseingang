import { say } from './lang.ts';

/**
 * Was eine amtliche Regel für den Empfänger bedeutet.
 * `duty`: Nummer der Pflichtangabe in § 14 Abs. 4 UStG, die betroffen ist. Fehlt sie, ist der Fehler technisch: Nach den
 * BMF-Schreiben vom 15.10.2025 und 15.10.2026 bleibt die Datei eine E-Rechnung, und die Vorsteuer hängt nicht daran.
 */
/** `here` und `hereFix`: dasselbe in der Sprache der Seite */
export type Meaning = { text: string; fix: string; here: string; hereFix: string; duty?: number };
export const DUTIES: Record<number, string> = {
  1: 'Name und Anschrift beider Seiten', 2: 'Steuernummer oder Umsatzsteuer-ID', 3: 'Ausstellungsdatum', 4: 'Rechnungsnummer', 5: 'Menge und Art der Leistung',
  6: 'Zeitpunkt der Leistung', 7: 'Entgelt nach Steuersätzen', 8: 'Steuersatz, Steuerbetrag oder Grund der Befreiung',
};

export const M: Record<string, [string, string, number?]> = {
  'BR-01': ['Die Datei nennt nicht, nach welchem Standard sie geschrieben ist.', 'Kennung des Standards eintragen (BT-24), zum Beispiel die der XRechnung.'],
  'BR-02': ['Die Rechnungsnummer fehlt.', 'Rechnungsnummer eintragen (BT-1).', 4],
  'BR-03': ['Das Rechnungsdatum fehlt.', 'Ausstellungsdatum eintragen (BT-2).', 3],
  'BR-04': ['Es fehlt die Angabe, ob es eine Rechnung, Korrektur oder Gutschrift ist.', 'Art des Belegs eintragen (BT-3), bei einer gewöhnlichen Rechnung 380.'],
  'BR-05': ['Die Währung fehlt.', 'Währung eintragen (BT-5), zum Beispiel EUR.', 7],
  'BR-06': ['Der Name des Lieferanten fehlt.', 'Vollständigen Namen des Rechnungsstellers eintragen (BT-27).', 1],
  'BR-07': ['Der Name des Empfängers fehlt.', 'Vollständigen Namen des Kunden eintragen (BT-44).', 1],
  'BR-08': ['Die Anschrift des Lieferanten fehlt.', 'Anschrift des Rechnungsstellers eintragen (BG-5).', 1],
  'BR-09': ['In der Anschrift des Lieferanten fehlt das Land.', 'Ländercode eintragen (BT-40), zum Beispiel DE.'],
  'BR-10': ['Die Anschrift des Empfängers fehlt.', 'Anschrift des Kunden eintragen (BG-8).', 1],
  'BR-11': ['In der Anschrift des Empfängers fehlt das Land.', 'Ländercode eintragen (BT-55), zum Beispiel DE.'],
  'BR-12': ['Die Summe der Positionen fehlt.', 'Summe der Nettobeträge aller Positionen eintragen (BT-106).'],
  'BR-13': ['Die Nettosumme fehlt.', 'Gesamtbetrag ohne Umsatzsteuer eintragen (BT-109).', 7],
  'BR-14': ['Die Bruttosumme fehlt.', 'Gesamtbetrag mit Umsatzsteuer eintragen (BT-112).'],
  'BR-15': ['Der Zahlbetrag fehlt.', 'Fälligen Betrag eintragen (BT-115).'],
  'BR-16': ['Es gibt keine einzige Position. Was geliefert wurde, steht nicht in den Daten.', 'Mindestens eine Position mit Bezeichnung, Menge und Betrag eintragen (BG-25).', 5],
  'BR-17': ['Bezahlt werden soll an jemand anderen, dessen Name fehlt.', 'Namen des abweichenden Zahlungsempfängers eintragen (BT-59).'],
  'BR-18': ['Der Name des Steuervertreters fehlt.', 'Namen des Steuervertreters eintragen (BT-62).', 1],
  'BR-19': ['Die Anschrift des Steuervertreters fehlt.', 'Anschrift des Steuervertreters eintragen (BG-12).', 1],
  'BR-20': ['In der Anschrift des Steuervertreters fehlt das Land.', 'Ländercode des Steuervertreters eintragen (BT-69).'],
  'BR-21': ['Eine Position hat keine Nummer.', 'Jede Position nummerieren (BT-126).'],
  'BR-22': ['Eine Position hat keine Menge.', 'Menge eintragen (BT-129).', 5],
  'BR-23': ['Bei einer Menge fehlt die Einheit.', 'Einheit als Code eintragen (BT-130), zum Beispiel H87 für Stück oder HUR für Stunden.', 5],
  'BR-24': ['Eine Position hat keinen Betrag.', 'Nettobetrag der Position eintragen (BT-131).', 7],
  'BR-25': ['Eine Position hat keine Bezeichnung.', 'Bezeichnung der Ware oder Leistung eintragen (BT-153).', 5],
  'BR-26': ['Bei einer Position fehlt der Einzelpreis.', 'Nettoeinzelpreis eintragen (BT-146).'],
  'BR-27': ['Ein Einzelpreis ist negativ. Das ist nicht erlaubt.', 'Bei Rückgaben die Menge negativ setzen, nicht den Preis (BT-129 statt BT-146).'],
  'BR-28': ['Ein Bruttoeinzelpreis ist negativ. Das ist nicht erlaubt.', 'Preis positiv angeben (BT-148), Nachlässe gesondert ausweisen.'],
  'BR-29': ['Der Leistungszeitraum endet, bevor er beginnt.', 'Beginn und Ende des Zeitraums berichtigen (BT-73, BT-74).', 6],
  'BR-30': ['Der Zeitraum einer Position endet, bevor er beginnt.', 'Beginn und Ende des Zeitraums berichtigen (BT-134, BT-135).', 6],
  'BR-31': ['Bei einem Nachlass fehlt der Betrag.', 'Betrag des Nachlasses eintragen (BT-92).', 7],
  'BR-32': ['Bei einem Nachlass fehlt die Umsatzsteuerart.', 'Umsatzsteuerart des Nachlasses eintragen (BT-95).', 8],
  'BR-33': ['Bei einem Nachlass fehlt der Grund.', 'Grund des Nachlasses eintragen (BT-97), zum Beispiel „Rabatt“.'],
  'BR-36': ['Bei einem Zuschlag fehlt der Betrag.', 'Betrag des Zuschlags eintragen (BT-99).', 7],
  'BR-37': ['Bei einem Zuschlag fehlt die Umsatzsteuerart.', 'Umsatzsteuerart des Zuschlags eintragen (BT-102).', 8],
  'BR-38': ['Bei einem Zuschlag fehlt der Grund.', 'Grund des Zuschlags eintragen (BT-104), zum Beispiel „Versand“.'],
  'BR-41': ['Bei einem Nachlass in einer Position fehlt der Betrag.', 'Betrag des Nachlasses eintragen (BT-136).', 7],
  'BR-42': ['Bei einem Nachlass in einer Position fehlt der Grund.', 'Grund des Nachlasses eintragen (BT-139).'],
  'BR-43': ['Bei einem Zuschlag in einer Position fehlt der Betrag.', 'Betrag des Zuschlags eintragen (BT-141).', 7],
  'BR-44': ['Bei einem Zuschlag in einer Position fehlt der Grund.', 'Grund des Zuschlags eintragen (BT-144).'],
  'BR-45': ['In der Steueraufstellung fehlt, worauf die Steuer berechnet wurde.', 'Bemessungsgrundlage je Steuersatz eintragen (BT-116).', 7],
  'BR-46': ['In der Steueraufstellung fehlt der Steuerbetrag.', 'Steuerbetrag je Steuersatz eintragen (BT-117).', 8],
  'BR-47': ['In der Steueraufstellung fehlt die Umsatzsteuerart.', 'Code der Umsatzsteuerart eintragen (BT-118), im Normalfall S.', 8],
  'BR-48': ['In der Steueraufstellung fehlt der Steuersatz.', 'Steuersatz eintragen (BT-119).', 8],
  'BR-49': ['Es steht nicht da, wie bezahlt werden soll.', 'Zahlungsart als Code eintragen (BT-81), für Überweisung 58.'],
  'BR-50': ['Überweisung ist verlangt, aber die IBAN fehlt.', 'IBAN eintragen (BT-84).'],
  'BR-51': ['Die Datei enthält eine vollständige Kartennummer. Das ist ein Sicherheitsrisiko.', 'Nur die ersten sechs und letzten vier Stellen der Kartennummer angeben (BT-87).'],
  'BR-52': ['Eine Anlage hat keine Kennung.', 'Kennung der Anlage eintragen (BT-122).'],
  'BR-53': ['Die Umsatzsteuer in der zweiten Währung fehlt.', 'Steuerbetrag in der Buchungswährung eintragen (BT-111).', 8],
  'BR-54': ['Eine Artikeleigenschaft ist unvollständig.', 'Eigenschaft immer mit Name und Wert angeben (BT-160, BT-161).'],
  'BR-55': ['Beim Verweis auf eine frühere Rechnung fehlt deren Nummer.', 'Nummer der früheren Rechnung eintragen (BT-25).'],
  'BR-56': ['Die Umsatzsteuer-ID des Steuervertreters fehlt.', 'Umsatzsteuer-ID des Steuervertreters eintragen (BT-63).', 2],
  'BR-57': ['In der Lieferanschrift fehlt das Land.', 'Ländercode der Lieferanschrift eintragen (BT-80).'],
  'BR-61': ['Überweisung ist verlangt, aber es steht keine IBAN in den Daten.', 'IBAN eintragen (BT-84).'],
  'BR-62': ['Bei der elektronischen Adresse des Lieferanten fehlt, um welche Art Adresse es sich handelt.', 'Kennung der Adressart ergänzen (BT-34), für E-Mail EM.'],
  'BR-63': ['Bei der elektronischen Adresse des Empfängers fehlt, um welche Art Adresse es sich handelt.', 'Kennung der Adressart ergänzen (BT-49), für E-Mail EM.'],
  'BR-64': ['Bei einer Artikelnummer fehlt die Art der Nummer.', 'Kennung ergänzen (BT-157), für GTIN/EAN 0160.'],
  'BR-65': ['Bei einer Artikelklasse fehlt, aus welchem Verzeichnis sie stammt.', 'Kennung des Verzeichnisses ergänzen (BT-158).'],
  'BR-CO-03': ['Der Zeitpunkt der Steuer ist doppelt angegeben, als Datum und als Code.', 'Nur eine der beiden Angaben verwenden (BT-7 oder BT-8).'],
  'BR-CO-04': ['Bei einer Position fehlt die Umsatzsteuerart.', 'Umsatzsteuerart der Position eintragen (BT-151).', 8],
  'BR-CO-09': ['Die Umsatzsteuer-ID beginnt nicht mit einem Länderkürzel.', 'Umsatzsteuer-ID mit Länderkürzel schreiben, zum Beispiel DE123456789 (BT-31, BT-48).', 2],
  'BR-CO-10': ['Die Beträge der Positionen ergeben nicht die angegebene Summe.', 'Summe der Positionen neu berechnen (BT-106).', 7],
  'BR-CO-11': ['Die Nachlässe ergeben nicht die angegebene Summe.', 'Summe der Nachlässe neu berechnen (BT-107).', 7],
  'BR-CO-12': ['Die Zuschläge ergeben nicht die angegebene Summe.', 'Summe der Zuschläge neu berechnen (BT-108).', 7],
  'BR-CO-13': ['Die Nettosumme ist falsch gerechnet.', 'Positionen minus Nachlässe plus Zuschläge rechnen (BT-109).', 7],
  'BR-CO-14': ['Die Umsatzsteuer ist nicht die Summe der einzelnen Steuerbeträge.', 'Steuerbeträge neu addieren (BT-110).', 8],
  'BR-CO-15': ['Netto plus Umsatzsteuer ergibt nicht Brutto.', 'Bruttosumme neu berechnen (BT-112).', 7],
  'BR-CO-16': ['Der Zahlbetrag passt nicht zur Bruttosumme und den Anzahlungen.', 'Brutto minus Anzahlungen plus Rundung rechnen (BT-115).'],
  'BR-CO-17': ['Der Steuerbetrag passt nicht zum Steuersatz.', 'Steuerbetrag neu berechnen: Grundlage mal Steuersatz (BT-117).', 8],
  'BR-CO-18': ['Es fehlt die Aufstellung der Umsatzsteuer nach Steuersätzen.', 'Mindestens eine Zeile der Steueraufstellung eintragen (BG-23).', 8],
  'BR-CO-19': ['Ein Leistungszeitraum ist angelegt, aber leer.', 'Beginn oder Ende eintragen (BT-73, BT-74).', 6],
  'BR-CO-20': ['Der Zeitraum einer Position ist angelegt, aber leer.', 'Beginn oder Ende eintragen (BT-134, BT-135).', 6],
  'BR-CO-21': ['Bei einem Nachlass fehlt der Grund.', 'Grund des Nachlasses eintragen (BT-97), zum Beispiel „Rabatt“.'],
  'BR-CO-22': ['Bei einem Zuschlag fehlt der Grund.', 'Grund des Zuschlags eintragen (BT-104), zum Beispiel „Versand“.'],
  'BR-CO-23': ['Bei einem Nachlass in einer Position fehlt der Grund.', 'Grund des Nachlasses eintragen (BT-139).'],
  'BR-CO-24': ['Bei einem Zuschlag in einer Position fehlt der Grund.', 'Grund des Zuschlags eintragen (BT-144).'],
  'BR-CO-25': ['Es steht nirgends, bis wann zu zahlen ist.', 'Fälligkeitsdatum oder Zahlungsbedingungen eintragen (BT-9, BT-20).'],
  'BR-CO-26': ['Der Lieferant ist nicht eindeutig zu erkennen: Umsatzsteuer-ID, Registernummer und Lieferantennummer fehlen alle.', 'Umsatzsteuer-ID eintragen (BT-31). Wer keine hat, schreibt seine Steuernummer zusätzlich als Kennung des Verkäufers hinein (BT-29).'],
  'BR-CL-01': ['Die Art des Belegs ist mit einem unbekannten Code angegeben.', 'Zulässigen Code verwenden (BT-3), zum Beispiel 380 für Rechnung.'],
  'BR-CL-04': ['Die Währung ist mit einem unbekannten Code angegeben.', 'Dreistelligen Code nach ISO 4217 verwenden (BT-5), zum Beispiel EUR.', 7],
  'BR-CL-14': ['Ein Land ist mit einem unbekannten Code angegeben.', 'Zweistelligen Ländercode nach ISO 3166-1 verwenden, zum Beispiel DE.'],
  'BR-CL-16': ['Die Zahlungsart ist mit einem unbekannten Code angegeben.', 'Zulässigen Code verwenden (BT-81), für Überweisung 58.'],
  'BR-CL-17': ['Die Umsatzsteuerart ist mit einem unbekannten Code angegeben.', 'Zulässigen Code verwenden (BT-118), im Normalfall S.', 8],
  'BR-CL-18': ['Die Umsatzsteuerart einer Position ist mit einem unbekannten Code angegeben.', 'Zulässigen Code verwenden (BT-151), im Normalfall S.', 8],
  'BR-CL-23': ['Eine Mengeneinheit ist mit einem unbekannten Code angegeben.', 'Code nach UN/ECE verwenden (BT-130), zum Beispiel H87 für Stück, HUR für Stunden.'],
  'BR-CL-25': ['Die Art der elektronischen Adresse ist mit einem unbekannten Code angegeben.', 'Zulässigen Code verwenden, für E-Mail EM (BT-34, BT-49).'],
  'BR-DE-1': ['Die Zahlungsangaben fehlen.', 'Zahlungsart und Konto eintragen (BG-16).'],
  'BR-DE-2': ['Es fehlt ein Ansprechpartner beim Lieferanten.', 'Name, Telefon und E-Mail eines Ansprechpartners eintragen (BG-6).'],
  'BR-DE-3': ['Der Ort des Lieferanten fehlt.', 'Ort eintragen (BT-37).', 1],
  'BR-DE-4': ['Die Postleitzahl des Lieferanten fehlt.', 'Postleitzahl eintragen (BT-38).', 1],
  'BR-DE-5': ['Der Name des Ansprechpartners fehlt.', 'Ansprechpartner eintragen (BT-41).'],
  'BR-DE-6': ['Die Telefonnummer des Ansprechpartners fehlt.', 'Telefonnummer eintragen (BT-42).'],
  'BR-DE-7': ['Die E-Mail-Adresse des Ansprechpartners fehlt.', 'E-Mail-Adresse eintragen (BT-43).'],
  'BR-DE-8': ['Der Ort des Empfängers fehlt.', 'Ort des Kunden eintragen (BT-52).', 1],
  'BR-DE-9': ['Die Postleitzahl des Empfängers fehlt.', 'Postleitzahl des Kunden eintragen (BT-53).', 1],
  'BR-DE-10': ['In der Lieferanschrift fehlt der Ort.', 'Ort der Lieferanschrift eintragen (BT-77).'],
  'BR-DE-11': ['In der Lieferanschrift fehlt die Postleitzahl.', 'Postleitzahl der Lieferanschrift eintragen (BT-78).'],
  'BR-DE-14': ['In der Steueraufstellung fehlt der Steuersatz.', 'Steuersatz eintragen (BT-119), bei Befreiung 0.', 8],
  'BR-DE-15': ['Die Käuferreferenz fehlt. Für Behörden ist sie die Leitweg-ID und unverzichtbar, zwischen Firmen ohne steuerliche Folge.', 'Käuferreferenz eintragen (BT-10). Zwischen Firmen genügt die Kundennummer oder ein Platzhalter wie „-“.'],
  'BR-DE-16': ['Steuernummer oder Umsatzsteuer-ID des Lieferanten fehlt.', 'Umsatzsteuer-ID (BT-31) oder Steuernummer (BT-32) eintragen.', 2],
  'BR-DE-17': ['Die Art des Belegs ist für eine XRechnung unüblich.', 'Einen der üblichen Codes verwenden (BT-3): 380, 381, 384, 389, 326, 875, 876 oder 877.'],
  'BR-DE-18': ['Das Skonto ist falsch geschrieben, ein Programm kann es nicht auswerten.', 'Skonto genau so schreiben, mit Zeilenumbruch am Ende: #SKONTO#TAGE=14#PROZENT=2.00# (BT-20).'],
  'BR-DE-19': ['Die IBAN des Lieferanten ist ungültig.', 'IBAN berichtigen (BT-84).'],
  'BR-DE-20': ['Die IBAN für die Lastschrift ist ungültig.', 'IBAN des Kunden berichtigen (BT-91).'],
  'BR-DE-21': ['Die Kennung des Standards entspricht nicht der aktuellen XRechnung.', 'Aktuelle Kennung eintragen (BT-24): urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0'],
  'BR-DE-22': ['Zwei Anlagen heißen gleich.', 'Jeder Anlage einen eigenen Dateinamen geben (BT-125).'],
  'BR-DE-23-a': ['Überweisung ist verlangt, aber die Kontodaten fehlen.', 'Kontodaten eintragen (BG-17).'],
  'BR-DE-23-b': ['Überweisung ist verlangt, zugleich stehen Karte oder Lastschrift in den Daten.', 'Nur die Angaben zur gewählten Zahlungsart eintragen.'],
  'BR-DE-24-a': ['Kartenzahlung ist angegeben, aber die Kartendaten fehlen.', 'Angaben zur Karte eintragen (BG-18).'],
  'BR-DE-24-b': ['Kartenzahlung ist angegeben, zugleich stehen Konto oder Lastschrift in den Daten.', 'Nur die Angaben zur gewählten Zahlungsart eintragen.'],
  'BR-DE-25-a': ['Lastschrift ist angegeben, aber die Angaben dazu fehlen.', 'Angaben zur Lastschrift eintragen (BG-19).'],
  'BR-DE-25-b': ['Lastschrift ist angegeben, zugleich stehen Konto oder Karte in den Daten.', 'Nur die Angaben zur gewählten Zahlungsart eintragen.'],
  'BR-DE-26': ['Es ist eine Korrektur, aber die ursprüngliche Rechnung ist nicht genannt.', 'Nummer der ursprünglichen Rechnung eintragen (BT-25).'],
  'BR-DE-27': ['Die Telefonnummer des Ansprechpartners ist keine.', 'Telefonnummer mit mindestens drei Ziffern eintragen (BT-42).'],
  'BR-DE-28': ['Die E-Mail-Adresse des Ansprechpartners ist keine.', 'Gültige E-Mail-Adresse eintragen (BT-43).'],
  'BR-DE-30': ['Bei der Lastschrift fehlt die Gläubiger-ID.', 'Gläubiger-Identifikationsnummer eintragen (BT-90).'],
  'BR-DE-31': ['Bei der Lastschrift fehlt die IBAN, von der abgebucht wird.', 'IBAN des Kunden eintragen (BT-91).'],
  'BR-DE-TMP-32': ['Der Zeitpunkt der Lieferung oder Leistung fehlt in den Daten.', 'Liefer- oder Leistungsdatum (BT-72) oder Zeitraum (BG-14) eintragen.', 6],
  'BR-TMP-6': ['Ein Datum ist falsch geschrieben.', 'Datum als JJJJ-MM-TT schreiben.'],
  'BR-TMP-7': ['Ein Datum ist falsch geschrieben.', 'Datum als JJJJMMTT schreiben, mit format="102".'],
  'PEPPOL-EN16931-R001': ['Die Kennung des Geschäftsprozesses fehlt.', 'Eintragen (BT-23): urn:fdc:peppol.eu:2017:poacc:billing:01:1.0'],
  'PEPPOL-EN16931-R008': ['Die Datei enthält ein leeres Feld.', 'Leere Felder ganz weglassen.'],
  'PEPPOL-EN16931-R010': ['Die elektronische Adresse des Empfängers fehlt.', 'E-Mail-Adresse oder Leitweg-ID des Kunden eintragen (BT-49).'],
  'PEPPOL-EN16931-R020': ['Die elektronische Adresse des Lieferanten fehlt.', 'Eigene E-Mail-Adresse eintragen (BT-34).'],
  'PEPPOL-EN16931-R040': ['Ein Nachlass oder Zuschlag passt nicht zu seinem Prozentsatz.', 'Betrag neu berechnen: Grundbetrag mal Prozentsatz.', 7],
  'PEPPOL-EN16931-R041': ['Ein Nachlass oder Zuschlag nennt einen Prozentsatz, aber nicht wovon.', 'Grundbetrag eintragen (BT-93, BT-100).'],
  'PEPPOL-EN16931-R042': ['Ein Nachlass oder Zuschlag nennt einen Grundbetrag, aber keinen Prozentsatz.', 'Prozentsatz eintragen (BT-94, BT-101).'],
  'PEPPOL-EN16931-R046': ['Der Einzelpreis passt nicht zum Preis vor Rabatt.', 'Preis vor Rabatt minus Rabatt rechnen (BT-146, BT-147, BT-148).'],
  'PEPPOL-EN16931-R061': ['Bei der Lastschrift fehlt die Mandatsreferenz.', 'Mandatsreferenz eintragen (BT-89).'],
  'PEPPOL-EN16931-R110': ['Der Zeitraum einer Position beginnt vor dem der ganzen Rechnung.', 'Zeiträume aufeinander abstimmen (BT-134, BT-73).', 6],
  'PEPPOL-EN16931-R111': ['Der Zeitraum einer Position endet nach dem der ganzen Rechnung.', 'Zeiträume aufeinander abstimmen (BT-135, BT-74).', 6],
  'PEPPOL-EN16931-R120': ['Bei einer Position ergeben Menge mal Preis nicht den angegebenen Betrag.', 'Betrag der Position neu berechnen (BT-131).', 7],
  'PEPPOL-EN16931-R121': ['Ein Preis bezieht sich auf eine Menge von null oder weniger.', 'Bezugsmenge größer als null angeben (BT-149).'],
  'PEPPOL-EN16931-R130': ['Menge und Preis verwenden verschiedene Einheiten.', 'Gleiche Einheit verwenden (BT-130, BT-150).'],
};

/** Für jede Umsatzsteuerart gibt es dieselben zehn Regeln */
export const KINDS: Record<string, string> = {
  S: 'mit Umsatzsteuer', Z: 'mit Nullsatz', E: 'steuerfrei', AE: 'mit Umkehr der Steuerschuld (§ 13b UStG)', IC: 'als Lieferung in einen anderen EU-Staat', G: 'als Ausfuhr', O: 'ohne Umsatzsteuer', IG: 'mit kanarischer Steuer IGIC', IP: 'mit Steuer IPSI (Ceuta, Melilla)',
};
/** `{kind}` steht für die Bezeichnung aus KINDS */
export function family(kind: string, n: number): [string, string, number?] | null {
  const taxed = 'S IG IP'.split(' ').includes(kind);
  if (n === 1) return ['Eine Position ist {kind} angegeben, in der Steueraufstellung fehlt die passende Zeile.', 'Zeile für diese Umsatzsteuerart in der Steueraufstellung ergänzen (BG-23).', 8];
  if (n >= 2 && n <= 4) {
    if (kind === 'O') return ['Ohne Umsatzsteuer abgerechnet, trotzdem steht eine Umsatzsteuer-ID in den Daten.', 'Umsatzsteuer-ID weglassen und die Steuernummer angeben (BT-32).'];
    return kind === 'AE' || kind === 'IC'
      ? ['Es wird {kind} abgerechnet, dafür fehlt die Umsatzsteuer-ID einer der beiden Seiten.', 'Umsatzsteuer-ID von Lieferant und Kunde eintragen (BT-31, BT-48).', 2]
      : ['Steuernummer oder Umsatzsteuer-ID des Lieferanten fehlt.', 'Umsatzsteuer-ID (BT-31) oder Steuernummer (BT-32) eintragen.', 2];
  }
  if (n >= 5 && n <= 7) return taxed ? ['Eine Position ist {kind} angegeben, aber der Steuersatz fehlt oder ist null.', 'Steuersatz eintragen (BT-152), in Deutschland meist 19 oder 7.', 8] : ['Eine Position ist {kind} angegeben, aber mit einem Steuersatz versehen.', kind === 'O' ? 'Steuersatz weglassen (BT-152).' : 'Steuersatz auf 0 setzen (BT-152).', 8];
  if (n === 8) return ['Die Grundlage der Umsatzsteuer passt nicht zu den Positionen.', 'Nettobeträge je Steuersatz neu addieren (BT-116).', 7];
  if (n === 9) return [taxed ? 'Der Steuerbetrag passt nicht zum Steuersatz.' : 'Es wird {kind} abgerechnet, trotzdem ist ein Steuerbetrag angegeben.', taxed ? 'Steuerbetrag neu berechnen (BT-117).' : 'Steuerbetrag auf 0 setzen (BT-117).', 8];
  if (n === 10) return taxed || kind === 'Z' ? ['Es ist ein Befreiungsgrund angegeben, obwohl keine Befreiung gilt.', 'Befreiungsgrund weglassen (BT-120, BT-121).'] : ['Es wird {kind} abgerechnet, aber der Grund dafür fehlt.', 'Grund der Befreiung eintragen (BT-120), zum Beispiel „Steuerfrei nach § 19 UStG“.', 8];
  if (kind === 'IC' && n === 11) return ['Bei der Lieferung in einen anderen EU-Staat fehlt der Zeitpunkt.', 'Lieferdatum oder Zeitraum eintragen (BT-72, BG-14).', 6];
  if (kind === 'IC' && n === 12) return ['Bei der Lieferung in einen anderen EU-Staat fehlt das Zielland.', 'Land der Lieferanschrift eintragen (BT-80).'];
  if (kind === 'O') return ['Leistungen ohne Umsatzsteuer sind mit anderen Umsatzsteuerarten vermischt.', 'Getrennte Rechnungen schreiben oder die Umsatzsteuerart berichtigen.', 8];
  return null;
}

/** Ein Verstoß gegen eine Schreibregel des Formats, ohne eigene Erklärung */
export const GROUPS: [RegExp, string, string][] = [
  [/^BR-DEC-/, 'Ein Betrag hat mehr als zwei Nachkommastellen.', 'Beträge auf zwei Stellen runden. Nur Einzelpreise dürfen mehr haben.'],
  [/^BR-CL-/, 'Ein Feld enthält einen Code, den die Norm nicht kennt.', 'Code aus der zugehörigen Liste verwenden.'],
  [/^(UBL-CR|CII-SR|UBL-SR|CII-DT|UBL-DT)-/, 'Ein Feld steht an einer Stelle oder in einer Anzahl, die die Norm nicht vorsieht.', 'Feld weglassen oder nur einmal angeben.'],
  [/^BR-B-/, 'Split Payment gibt es nur bei Rechnungen innerhalb Italiens.', 'Andere Umsatzsteuerart verwenden (BT-151).'],
  [/^BR-DE-CVD-|^BR-TMP-CVD-/, 'Eine Angabe zu sauberen Fahrzeugen fehlt oder ist falsch.', 'Angaben nach dem Gesetz über saubere Fahrzeuge ergänzen.'],
  [/^BR-DEX-/, 'Eine Angabe der XRechnung-Erweiterung fehlt oder ist falsch.', 'Angabe nach der Beschreibung der XRechnung Extension berichtigen.'],
];

export function meaning(id: string): Meaning | null {
  const m = id.match(/^BR-(AE|IC|IG|IP|S|Z|E|G|O)-(\d+)$/);
  const hit = M[id] ?? (m && family(m[1], Number(m[2]))) ?? GROUPS.find(([re]) => re.test(id))?.slice(1) as [string, string] | undefined;
  if (!hit) return null;
  const [text, fix] = [hit[0], hit[1]].map((x) => say(x, m ? { kind: say(KINDS[m[1]]) } : {}));
  return { text: text.de, fix: fix.de, here: text.here, hereFix: fix.here, ...(hit[2] && { duty: hit[2] as number }) };
}
export const explained = Object.keys(M);
