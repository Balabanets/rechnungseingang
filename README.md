# Rechnungseingang

E-Rechnungen prüfen und schreiben, vollständig im Browser. Es gibt keinen Server, der Rechnungen annimmt.

## Was es kann

**Prüfen** (`/`)

- liest XRechnung und ZUGFeRD/Factur-X in beiden zugelassenen Schreibweisen (CII und UBL)
- prüft nach dem amtlichen Schema, den Regeln der EN 16931 und der XRechnung 3.0. Die Regeldateien liegen unverändert in `rules/`
- sortiert die Verstöße nach ihrer Folge: keine E-Rechnung, Pflichtangabe nach § 14 Abs. 4 UStG betroffen, nur technisch. Grundlage sind die Schreiben des Bundesfinanzministeriums vom 15.10.2025 und 15.10.2026, dazu § 33 und § 34a UStDV
- vergleicht PDF und Daten: Nummer, Datum, Beträge, IBAN, Umsatzsteuer-ID. Zwei verschiedene Bankverbindungen gelten als Fälschungsverdacht
- meldet nichtssagende Bezeichnungen, Anlagen, die nur verlinkt sind, und Schlussrechnungen ohne Umsatzsteuer in den Abschlägen
- nimmt neben PDF und XML ganze E-Mails (`.eml`, `.msg` aus Outlook), ZIP-Archive, Ordner und eingefügten XML-Text an. Eine XML-Rechnung und das PDF daneben werden ein Eintrag
- **Merkbuch** (`src/memory.ts`, nur auf Wunsch, nur im Browser): erkennt den Lieferanten wieder und meldet eine andere IBAN, doppelte Rechnungen und Absender, deren Adresse fast stimmt. Eine neue IBAN gilt erst, wenn jemand angerufen und das bestätigt hat. Die IBAN prüft es auch bei PDFs ohne Rechnungsdaten
- schreibt die Rückfrage an den Lieferanten, erzeugt den Zahlcode für die Banking-App, speichert die Liste für Excel
- **Paket für den Steuerberater**: ZIP mit den unveränderten Dateien unter klaren Namen, Liste und Prüfbericht
- speichert einen Prüfbericht als PDF (Ergebnis, Regelwerke, SHA-256 der Datei), eine lesbare Fassung reiner XML-Rechnungen und die eingebetteten Anlagen. Skonto nach dem Muster `#SKONTO#` wird in Klartext mit Betrag und Datum übersetzt

**Schreiben** (`/schreiben/`)

- ZUGFeRD-PDF (Profil EN 16931) für Firmen, XRechnung für Behörden
- 19, 7 und 0 %, Kleinunternehmer, § 13b, Ist-Versteuerung, Rabatt, Anzahlung, Zeitraum, Berichtigung
- Abschlagsrechnung und Schlussrechnung. Abschläge lassen sich aus den eigenen Dateien übernehmen; ihre Umsatzsteuer steht so in den Daten, wie es das BMF-Schreiben vom 15.10.2026 bis Mitte 2030 zulässt. Bauleistungen an Behörden mit den Codes 875 und 877
- Anlagen wie Leistungsverzeichnis oder Stundenzettel, eingebettet und mit dem nötigen Hinweis
- jede Rechnung läuft vor dem Speichern durch dieselbe Prüfung wie fremde. Eine gespeicherte Rechnung dient als Vorlage für die nächste

**Nachschlagen** (`/fehler/`, `/ab-2027/`, `/handwerk/`, `/xrechnung-oeffnen/`, `/leitweg-id/`)

- je Regel eine Seite: was sie bedeutet, ob man trotzdem buchen darf, wie man sie behebt, wo das Feld in UBL und CII steht
- Fristen, Pflichtangaben und ihre Felder, Fragen aus der Praxis, Besonderheiten im Handwerk
- Prüfziffer und Aufbau einer Leitweg-ID

**Deutsch, Englisch, Russisch**: Alle Seiten außer `/einbinden/` und `/lizenzen/` gibt es auch unter `/en/` und `/ru/`. Rechnung, Prüfbericht, Tabelle und die Nachricht an den Lieferanten bleiben immer deutsch.

**Ohne Internet**: Auf Wunsch legt der Browser alle Programmdateien bei sich ab (`src/sw.js`). Ohne diesen Klick, das Merkbuch oder „Meine Firma merken“ speichert die Website nichts.

## Was es nicht kann

Es archiviert nichts, ersetzt keine Steuerberatung und stellt keinen amtlichen Prüfbericht aus. Rechnungen ins Ausland, Differenzbesteuerung und Sicherheitseinbehalte lassen sich hier nicht schreiben. Das PDF ist nach PDF/A-3 aufgebaut, aber noch nicht mit einem Prüfprogramm wie veraPDF bestätigt.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `rules/` | amtliche Regeln, ihre Übersetzung in Daten und die Rechenmaschine dafür |
| `src/` | Lesen, Prüfen, Schreiben, Oberfläche |
| `site/` | Texte und Seiten, daraus baut `build.mjs` das Verzeichnis `dist/` |
| `texts/` | Übersetzungen, je Sprache eine Datei: deutscher Text → Übersetzung |
| `tests/` | amtliche Fälle, selbst geschriebene Rechnungen, Oberfläche, Merkbuch und E-Mails in Chrome |

```sh
npm install
npm run build    # Ergebnis liegt in dist/, jeder Webserver kann es ausliefern
npm test         # Chrome muss installiert sein
docker compose up -d --build    # http://127.0.0.1:3060
node site/preview.mjs           # nur bei neuem Text: Vorschaubild für geteilte Links
node tests/online.mjs           # veröffentlichte Seite von außen prüfen
```

Ein geänderter oder neuer deutscher Text braucht eine Übersetzung in `texts/en.json` und `texts/ru.json`. Fehlt eine, bricht der Bau ab und `texts/fehlt.json` nennt sie.

Neue Fassung der Regeln: siehe `rules/README.md`. Die Beispielrechnungen erzeugt `samples.ts`, Firmen, Konten und Steuernummern darin sind erfunden.
