# Rechnungseingang

E-Rechnungen prüfen und schreiben, vollständig im Browser. Es gibt keinen Server, der Rechnungen annimmt.

## Was es kann

**Prüfen** (`/`)

- liest XRechnung und ZUGFeRD/Factur-X in beiden zugelassenen Schreibweisen (CII und UBL)
- prüft nach dem amtlichen Schema, den Regeln der EN 16931 und der XRechnung 3.0. Die Regeldateien liegen unverändert in `rules/`
- sortiert die Verstöße nach ihrer Folge: keine E-Rechnung, Pflichtangabe nach § 14 Abs. 4 UStG betroffen, nur technisch. Grundlage sind die Schreiben des Bundesfinanzministeriums vom 15.10.2025 und 15.10.2026, dazu § 33 und § 34a UStDV
- vergleicht PDF und Daten: Nummer, Datum, Beträge, IBAN, Umsatzsteuer-ID. Zwei verschiedene Bankverbindungen gelten als Fälschungsverdacht
- erkennt doppelte Rechnungen, schreibt die Rückfrage an den Lieferanten, erzeugt den Zahlcode für die Banking-App, speichert die Liste für Excel

**Schreiben** (`/schreiben/`)

- ZUGFeRD-PDF (Profil EN 16931) für Firmen, XRechnung für Behörden
- 19, 7 und 0 %, Kleinunternehmer, § 13b, Rabatt, Anzahlung, Zeitraum, Berichtigung
- jede Rechnung läuft vor dem Speichern durch dieselbe Prüfung wie fremde. Eine gespeicherte Rechnung dient als Vorlage für die nächste

**Nachschlagen** (`/fehler/`, `/ab-2027/`)

- je Regel eine Seite: was sie bedeutet, ob man trotzdem buchen darf, wie man sie behebt, wo das Feld in UBL und CII steht
- Fristen, Pflichtangaben und ihre Felder

## Was es nicht kann

Es archiviert nichts, ersetzt keine Steuerberatung und stellt keinen amtlichen Prüfbericht aus. Rechnungen ins Ausland, Differenzbesteuerung und Schlussrechnungen über Bauleistungen lassen sich hier nicht schreiben. Das PDF ist nach PDF/A-3 aufgebaut, aber noch nicht mit einem Prüfprogramm wie veraPDF bestätigt.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `rules/` | amtliche Regeln, ihre Übersetzung in Daten und die Rechenmaschine dafür |
| `src/` | Lesen, Prüfen, Schreiben, Oberfläche |
| `site/` | Texte und Seiten, daraus baut `build.mjs` das Verzeichnis `dist/` |
| `tests/` | amtliche Fälle, selbst geschriebene Rechnungen, Oberfläche in Chrome |

```sh
npm install
npm run build    # Ergebnis liegt in dist/, jeder Webserver kann es ausliefern
npm test         # Chrome muss installiert sein
docker compose up -d --build    # http://127.0.0.1:3060
```

Neue Fassung der Regeln: siehe `rules/README.md`. Die Beispielrechnungen erzeugt `samples.ts`, Firmen, Konten und Steuernummern darin sind erfunden.
