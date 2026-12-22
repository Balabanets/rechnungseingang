# Amtliche Regeln

| Dateien | Herkunft | Stand | Lizenz |
|---|---|---|---|
| `en16931-*.sch` | [ConnectingEurope/eInvoicing-EN16931](https://github.com/ConnectingEurope/eInvoicing-EN16931) | validation-1.3.17 | EUPL 1.2 |
| `xrechnung-*.sch`, `common.sch` | [itplr-kosit/xrechnung-schematron](https://github.com/itplr-kosit/xrechnung-schematron) | v2.6.0 | Apache 2.0 |
| `scenarios.xml` | [itplr-kosit/validator-configuration-xrechnung](https://github.com/itplr-kosit/validator-configuration-xrechnung) | 2026-08-31 | Apache 2.0 |
| `xsd/cii` | UN/CEFACT, Fassung D16B, aus demselben Paket | | UN/CEFACT |
| `xsd/common`, `xsd/maindoc` | OASIS UBL 2.1, aus demselben Paket | | OASIS |

Die Dateien sind unverändert. `compile.ts` übersetzt sie beim Bauen in JSON, `src/official.ts` führt sie aus.

`engine.mjs` baut fontoxpath um, weil es Beträge als Gleitkommazahlen rechnet. Ohne das meldet die Prüfung Fehler, die keine sind.

Neue Fassung einspielen: Dateien ersetzen, dann `node tests/official.mts <Ordner mit dem Testpaket der KoSIT>`. Das Testpaket liegt unter [itplr-kosit/xrechnung-testsuite](https://github.com/itplr-kosit/xrechnung-testsuite).
