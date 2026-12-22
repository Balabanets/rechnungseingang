// Die beiden Seiten, auf denen gearbeitet wird: Prüfen und Schreiben
import { HOST, type Page } from './pages.ts';

const app = (name: string, description: string, path: string) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, description, url: `${HOST}/${path}`, inLanguage: 'de', applicationCategory: 'BusinessApplication', operatingSystem: 'Browser', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, provider: { '@type': 'Organization', name: 'Balabanets KI & Solution', url: 'https://balabanets.uk' } });
const samples: [string, string][] = [['in-ordnung.pdf', 'eine richtige'], ['andere-iban.pdf', 'eine gefälschte'], ['falsch-gerechnet.xml', 'eine falsch gerechnete'], ['ohne-referenz.xml', 'eine mit harmlosem Fehler'], ['nur-minimum.pdf', 'eine, die nicht als E-Rechnung zählt']];
export const home: Page = {
  path: '', title: 'E-Rechnung prüfen: XRechnung und ZUGFeRD lesen, prüfen, mit dem PDF vergleichen', script: 'app.js',
  description: 'Kostenlos und ohne Hochladen: E-Rechnung lesbar anzeigen, nach den amtlichen Regeln prüfen, PDF und Daten vergleichen. Mit klarer Antwort, ob Sie buchen und bezahlen können.',
  data: app('E-Rechnung prüfen', 'Prüft XRechnung und ZUGFeRD im Browser nach Schema, EN 16931 und XRechnung und vergleicht PDF und Daten.', ''),
  body: `<header class="top">
  <h1>Stimmt diese E-Rechnung?</h1>
  <div class="intro">
    <p>Sie sehen die Rechnung lesbar, Fehler in klaren Worten und ob PDF und Daten dasselbe sagen.</p>
    <p><strong>Die Datei verlässt Ihren Rechner nicht.</strong> Geprüft wird in Ihrem Browser.</p>
  </div>
</header>
<main id="inhalt">
  <section class="drop" id="drop" aria-label="Rechnungen öffnen">
    <p><label class="btn" for="files">Rechnungen öffnen</label> <span>oder PDF- und XML-Dateien hierher ziehen, gern mehrere</span></p>
    <input class="sr" type="file" id="files" multiple accept=".pdf,.xml,application/pdf,text/xml,application/xml">
    <p class="samples">Zum Ausprobieren:
      ${samples.map(([f, t]) => `<button type="button" data-sample="${f}">${t}</button>`).join('\n      ')}
    </p>
  </section>
  <div id="view" aria-live="polite"></div>
  <section id="book" class="book" hidden></section>
  <section class="text limits">
    <h2>Was geprüft wird</h2>
    <table><tbody>
      <tr><th scope="row">Amtliche Regeln</th><td>Schema, Regeln der europäischen Norm EN 16931 und der XRechnung 3.0, unverändert von den zuständigen Stellen übernommen.</td></tr>
      <tr><th scope="row">Umsatzsteuer</th><td>Fehlt eine Pflichtangabe, oder ist der Fehler nur technisch? Davon hängt ab, ob Sie buchen können.</td></tr>
      <tr><th scope="row">PDF und Daten</th><td>Betrag, Datum, Nummer und IBAN müssen in beiden gleich sein. Eine andere IBAN ist ein Zeichen für Betrug.</td></tr>
      <tr><th scope="row">Rechnen und Prüfziffern</th><td>Alle Summen, die Umsatzsteuer, die IBAN und die Umsatzsteuer-ID.</td></tr>
    </tbody></table>
    <p>Ob die Ware gekommen ist und der Preis stimmt, wissen nur Sie. Das Ergebnis ist keine Steuerberatung und kein amtlicher Prüfbericht.</p>
    <p>Bewahren Sie die empfangene Datei acht Jahre lang auf, nicht nur einen Ausdruck. <a href="ab-2027/">Was ab 2027 gilt</a></p>
  </section>
</main>`,
};

type Field = { type?: string; wide?: boolean; hint?: string; attrs?: string; cls?: string };
const f = (name: string, label: string, o: Field = {}) => `<label class="f${o.wide ? ' wide' : ''}${o.cls ? ` ${o.cls}` : ''}"><span>${label}</span><input name="${name}" type="${o.type ?? 'text'}" autocomplete="off" ${o.attrs ?? ''}>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
const party = (who: string) => f(`${who}.name`, 'Firma', { wide: true, attrs: 'maxlength="200"' }) + f(`${who}.street`, 'Straße und Hausnummer', { wide: true, attrs: 'maxlength="200"' }) + f(`${who}.zip`, 'PLZ', { attrs: 'inputmode="numeric" maxlength="5"', cls: 'short' }) + f(`${who}.city`, 'Ort', { attrs: 'maxlength="100"' });
export const write: Page = {
  path: 'schreiben/', title: 'E-Rechnung schreiben: ZUGFeRD und XRechnung kostenlos erstellen', script: 'write.js',
  description: 'E-Rechnung im Browser ausfüllen wie auf Papier und als ZUGFeRD-PDF oder XRechnung speichern. Kostenlos, ohne Anmeldung, vor dem Speichern nach den amtlichen Regeln geprüft.',
  data: app('E-Rechnung schreiben', 'Erstellt E-Rechnungen als ZUGFeRD-PDF und XRechnung im Browser.', 'schreiben/'),
  body: `<header class="top"><h1>E-Rechnung schreiben</h1><div class="intro"><p>Ausfüllen wie auf Papier. Vor dem Speichern wird nach den amtlichen Regeln geprüft.</p><p><strong>Ihre Angaben verlassen Ihren Rechner nicht.</strong></p></div></header>
<main id="inhalt">
<form id="bill" class="bill" novalidate>
  <div class="before">
    <fieldset class="choice"><legend>Wer bekommt die Rechnung?</legend><label><input type="radio" name="format" value="zugferd" checked> Eine Firma <small>PDF mit Rechnungsdaten (ZUGFeRD)</small></label><label><input type="radio" name="format" value="xrechnung"> Eine Behörde <small>reine Datei (XRechnung)</small></label></fieldset>
    <p class="old"><label class="link" for="template">Frühere E-Rechnung als Vorlage öffnen</label><input class="sr" type="file" id="template" accept=".pdf,.xml,application/pdf,text/xml,application/xml"> <span id="from-template" role="status"></span></p>
  </div>
  <div class="paper">
    <fieldset class="grid"><legend>Ihre Firma</legend>${party('seller')}${f('seller.taxNo', 'Steuernummer', { attrs: 'maxlength="30"' })}${f('seller.vatId', 'oder Umsatzsteuer-ID', { attrs: 'maxlength="20" placeholder="DE"' })}${f('seller.iban', 'IBAN', { wide: true, attrs: 'maxlength="42"' })}${f('seller.person', 'Ansprechpartner', { wide: true, attrs: 'maxlength="100"' })}${f('seller.phone', 'Telefon', { attrs: 'inputmode="tel" maxlength="40"' })}${f('seller.mail', 'E-Mail', { type: 'email', attrs: 'maxlength="200"' })}
      <label class="tick wide"><input type="checkbox" id="keep"> Meine Firma in diesem Browser merken</label></fieldset>
    <div>
      <fieldset class="grid"><legend>Kunde</legend>${party('buyer')}${f('buyer.ref', 'Referenz des Kunden', { wide: true, hint: '<span class="only-xr">Leitweg-ID aus dem Auftrag. </span>Oft eine Bestell- oder Kostenstellennummer.', attrs: 'maxlength="100"' })}${f('buyer.vatId', 'Umsatzsteuer-ID', { attrs: 'maxlength="20" placeholder="DE"' })}${f('buyer.mail', 'E-Mail', { type: 'email', attrs: 'maxlength="200"' })}</fieldset>
      <fieldset class="grid"><legend>Rechnung</legend>${f('number', 'Rechnungsnummer', { attrs: 'maxlength="60"' })}${f('date', 'Rechnungsdatum', { type: 'date' })}${f('from', 'Geliefert oder geleistet am', { type: 'date' })}${f('to', 'bis, wenn es länger dauerte', { type: 'date' })}${f('due', 'Zahlbar bis', { type: 'date' })}<label class="f"><span>Umsatzsteuer</span><select name="mode"><option value="normal">mit Umsatzsteuer</option><option value="small">Kleinunternehmer (§ 19)</option><option value="reverse">Kunde schuldet die Steuer (§ 13b)</option></select></label></fieldset>
    </div>
    <fieldset class="rows"><legend>Leistungen</legend><ol id="items"></ol><button type="button" id="add" class="link">Position hinzufügen</button></fieldset>
    <div class="more"><label class="f"><span>Hinweis auf der Rechnung</span><textarea name="note" rows="3" maxlength="2000"></textarea></label>
      <details><summary>Rabatt, Anzahlung, Berichtigung</summary><div class="grid">${f('discount', 'Rabatt in Prozent', { attrs: 'inputmode="decimal"' })}${f('prepaid', 'Schon gezahlt, brutto', { attrs: 'inputmode="decimal"' })}${f('fixes', 'Berichtigt Rechnung Nr.', { attrs: 'maxlength="60"' })}${f('fixesDate', 'vom', { type: 'date' })}</div></details></div>
    <dl id="sums" class="sums" aria-live="polite"></dl>
  </div>
  <p class="go"><button class="btn" id="create">Rechnung erstellen</button> <span id="missing" role="alert"></span></p>
</form>
<div id="done"></div>
<section class="text limits"><h2>Wofür diese Seite nicht gedacht ist</h2><p>Kunden im Ausland, Differenzbesteuerung und Schlussrechnungen über Bauleistungen mit mehreren Abschlägen brauchen weitere Angaben. Dafür nehmen Sie besser ein Rechnungsprogramm.</p><p>Fortlaufende Rechnungsnummern führen Sie selbst. <a href="../ab-2027/">Welche Angaben Pflicht sind</a></p></section>
</main>`,
};
