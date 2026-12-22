# Rechnungseingang

Prüft E-Rechnungen im Browser, bevor sie bezahlt und gebucht werden. PDF oder XML hineinziehen, fertig. Die Datei wird nirgendwohin geschickt.

Eine E-Rechnung im Format ZUGFeRD besteht aus zwei Teilen: einem PDF für Menschen und Daten für das Buchhaltungsprogramm. Für das Finanzamt zählen die Daten, gelesen wird meist nur das PDF. Das Werkzeug zeigt beides nebeneinander und streicht an, was nicht übereinstimmt.

## Was es kann

- liest XRechnung und ZUGFeRD/Factur-X in beiden zugelassenen Schreibweisen (CII und UBL)
- prüft Pflichtangaben nach § 14 UStG, rechnet Positionen, Umsatzsteuer und Summen nach, prüft IBAN und Umsatzsteuer-ID an der Prüfziffer
- vergleicht PDF und Daten: Nummer, Datum, Beträge, IBAN, Umsatzsteuer-ID. Zwei verschiedene Bankverbindungen gelten als Fälschungsverdacht
- erkennt Dateien, die nicht als E-Rechnung zählen: gewöhnliche PDF, die Profile Minimum und Basic WL, ZUGFeRD 1.0
- erkennt doppelte Rechnungen
- schreibt die Rückfrage an den Lieferanten
- erzeugt den Zahlcode für die Banking-App, sofern nichts dagegen spricht
- führt eine Eingangsliste und speichert sie als Tabelle für Excel

## Was es nicht kann

Es ersetzt nicht die amtliche Prüfung nach allen Regeln der Norm EN 16931 und archiviert nichts. Die Originaldatei muss acht Jahre lang unverändert aufbewahrt werden.

## Benutzen

```sh
npm install
npm run build    # Ergebnis liegt in dist/, jeder Webserver kann es ausliefern
npm test         # Regeln und Oberfläche im Browser (Chrome muss installiert sein)
```

Die Beispielrechnungen erzeugt `samples.ts`. Firmen, Konten und Steuernummern darin sind erfunden.
