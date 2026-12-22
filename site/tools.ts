// Die beiden Seiten, auf denen gearbeitet wird: Prüfen und Schreiben
import { HOST, type Page } from './frame.ts';

const app = (name: string, description: string, path: string) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, description, url: `${HOST}/${path}`, inLanguage: 'de', applicationCategory: 'BusinessApplication', operatingSystem: 'Browser', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, provider: { '@type': 'Organization', name: 'Balabanets KI & Solution', url: 'https://balabanets.uk' } });
const OFFLINE = '<p class="small"><button type="button" class="link" id="offline" hidden></button> <span id="offline-state" role="status"></span></p>';
const samples: [string, string][] = [['in-ordnung.pdf', 'eine richtige'], ['andere-iban.pdf', 'eine gefälschte'], ['abgefangen.eml', 'eine abgefangene E-Mail'], ['falsch-gerechnet.xml', 'eine falsch gerechnete'], ['ohne-referenz.xml', 'eine mit harmlosem Fehler'], ['mit-anlage.xml', 'eine mit Anlage und Skonto'], ['nur-minimum.pdf', 'eine, die nicht als E-Rechnung zählt']];
/** Dateien öffnen, Ergebnis und Liste. Gehört zu app.js. Ohne `memory` gibt es kein Merkbuch. */
export const checker = (list: [string, string][], memory = true) => `<section class="drop" id="drop" aria-label="Rechnungen öffnen">
    <p><label class="btn" for="files">Rechnungen öffnen</label> <span>oder hierher ziehen: PDF, XML, ganze E-Mails, ZIP-Archive und Ordner</span></p>
    <input class="sr" type="file" id="files" multiple accept=".pdf,.xml,.eml,.msg,.zip,.dat,.bin,application/pdf,text/xml,application/xml,message/rfc822,application/zip">
    <p class="samples">Zum Ausprobieren:
      ${list.map(([f, t]) => `<button type="button" data-sample="${f}">${t}</button>`).join('\n      ')}
    </p>
    <p id="progress" role="status"></p>
  </section>
  <div id="view" aria-live="polite"></div>
  <section id="book" class="book" hidden></section>${memory ? '\n  <section id="memory" class="book" hidden></section>' : ''}`;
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
  ${checker(samples)}
  <section class="text limits">
    <h2>Was geprüft wird</h2>
    <table><tbody>
      <tr><th scope="row">Amtliche Regeln</th><td>Schema, Regeln der europäischen Norm EN 16931 und der XRechnung 3.0, unverändert von den zuständigen Stellen übernommen.</td></tr>
      <tr><th scope="row">Umsatzsteuer</th><td>Fehlt eine Pflichtangabe, oder ist der Fehler nur technisch? Davon hängt ab, ob Sie buchen können. Auch nichtssagende Bezeichnungen wie „Diverses“ fallen auf.</td></tr>
      <tr><th scope="row">PDF und Daten</th><td>Betrag, Datum, Nummer und IBAN müssen in beiden gleich sein. Eine andere IBAN ist ein Zeichen für Betrug.</td></tr>
      <tr><th scope="row">Frühere Rechnungen</th><td>Auf Wunsch führt Ihr Browser ein Merkbuch. Dann fällt auf, wenn ein Lieferant plötzlich eine andere IBAN nennt, seine E-Mail von einer fremden Adresse kommt oder eine Rechnung zum zweiten Mal da ist. Die IBAN prüft es auch bei gewöhnlichen PDFs.</td></tr>
      <tr><th scope="row">Rechnen und Prüfziffern</th><td>Alle Summen, die Umsatzsteuer, die IBAN und die Umsatzsteuer-ID.</td></tr>
    </tbody></table>
    <p>Ob die Ware gekommen ist und der Preis stimmt, wissen nur Sie. Das Ergebnis ist keine Steuerberatung. Den Prüfbericht können Sie als PDF ablegen: als Nachweis, dass Sie sorgfältig geprüft haben. Das Paket für den Steuerberater enthält alles zusammen: die unveränderten Rechnungen, eine Liste und den Bericht.</p>
    <p>Bewahren Sie die empfangene Datei acht Jahre lang auf, nicht nur einen Ausdruck. <a href="ab-2027/">Was ab 2027 gilt</a></p>
    ${OFFLINE}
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
    <p class="old"><span class="pick"><label class="link" for="template">Frühere E-Rechnung als Vorlage öffnen</label><input class="sr" type="file" id="template" accept=".pdf,.xml,application/pdf,text/xml,application/xml"></span> <span id="from-template" role="status"></span></p>
  </div>
  <div class="paper">
    <fieldset class="grid"><legend>Ihre Firma</legend>${party('seller')}${f('seller.taxNo', 'Steuernummer', { attrs: 'maxlength="30"' })}${f('seller.vatId', 'oder Umsatzsteuer-ID', { attrs: 'maxlength="20" placeholder="DE"' })}${f('seller.iban', 'IBAN', { wide: true, attrs: 'maxlength="42"' })}${f('seller.holder', 'Kontoinhaber, falls er anders heißt', { wide: true, hint: 'Genau wie bei Ihrer Bank. Sonst wird Ihr Kunde beim Überweisen gewarnt.', attrs: 'maxlength="70"' })}${f('seller.person', 'Ansprechpartner', { wide: true, attrs: 'maxlength="100"' })}${f('seller.phone', 'Telefon', { attrs: 'inputmode="tel" maxlength="40"' })}${f('seller.mail', 'E-Mail', { type: 'email', attrs: 'maxlength="200"' })}
      <label class="tick wide no-small"><input type="checkbox" name="ist"> <span>Ich versteuere nach vereinnahmten Entgelten (Ist-Versteuerung). <small>Ab 2028 muss das auf jeder Rechnung stehen.</small></span></label>
      <label class="tick wide"><input type="checkbox" id="keep"> Meine Firma in diesem Browser merken</label></fieldset>
    <div>
      <fieldset class="grid"><legend>Kunde</legend>${party('buyer')}${f('buyer.ref', 'Referenz des Kunden', { wide: true, hint: '<span class="only-xr">Leitweg-ID aus dem Auftrag. </span>Zum Beispiel eine Kostenstelle.', attrs: 'maxlength="100"' })}${f('buyer.vatId', 'Umsatzsteuer-ID', { attrs: 'maxlength="20" placeholder="DE"' })}${f('buyer.mail', 'E-Mail', { type: 'email', attrs: 'maxlength="200"' })}${f('order', 'Bestellnummer', { attrs: 'maxlength="60"' })}${f('contract', 'Vertragsnummer', { attrs: 'maxlength="60"' })}</fieldset>
      <fieldset class="grid"><legend>Rechnung</legend><label class="f wide"><span>Art</span><select name="kind"><option value="invoice">Rechnung</option><option value="part">Abschlagsrechnung</option><option value="final">Schlussrechnung, zieht Abschläge ab</option><option value="fix">Berichtigung einer Rechnung</option></select></label><label class="tick wide only-works"><input type="checkbox" name="works"> <span>Es geht um Bauleistungen. <small>Behörden verlangen dafür eine eigene Kennzeichnung.</small></span></label>${f('fixes', 'Berichtigt Rechnung Nr.', { attrs: 'maxlength="60"', cls: 'only-fix' })}${f('fixesDate', 'vom', { type: 'date', cls: 'only-fix' })}${f('number', 'Rechnungsnummer', { attrs: 'maxlength="60"' })}${f('date', 'Rechnungsdatum', { type: 'date' })}${f('from', 'Geliefert oder geleistet am', { type: 'date', hint: '<span class="only-part">Leer lassen, wenn die Arbeit noch nicht begonnen hat.</span>' })}${f('to', 'bis, wenn es länger dauerte', { type: 'date' })}${f('due', 'Zahlbar bis', { type: 'date' })}<label class="f"><span>Umsatzsteuer</span><select name="mode"><option value="normal">mit Umsatzsteuer</option><option value="small">Kleinunternehmer (§ 19)</option><option value="reverse">Kunde schuldet die Steuer (§ 13b)</option></select></label></fieldset>
    </div>
    <fieldset class="rows"><legend>Leistungen</legend><ol id="items"></ol><button type="button" id="add" class="link">Position hinzufügen</button></fieldset>
    <fieldset class="rows only-final"><legend>Abschläge, die abgezogen werden</legend><ol id="paid"></ol><p class="old"><button type="button" id="add-paid" class="link">Abschlag hinzufügen</button><span class="pick"><label class="link" for="paid-files">Abschlagsrechnungen öffnen statt abtippen</label><input class="sr" type="file" id="paid-files" multiple accept=".pdf,.xml,application/pdf,text/xml,application/xml"></span> <span id="from-paid" role="status"></span></p></fieldset>
    <div class="more"><div><label class="f"><span>Hinweis auf der Rechnung</span><textarea name="note" rows="3" maxlength="2000"></textarea></label><button type="button" class="link" id="guard">Satz gegen gefälschte Rechnungen einfügen</button></div>
      <div class="f attach"><span class="pick"><label class="link" for="attach">Anlage hinzufügen</label><input class="sr" type="file" id="attach" multiple accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx,.ods"></span><small>Leistungsverzeichnis, Aufmaß oder Stundenzettel. Der nötige Hinweis darauf kommt von allein auf die Rechnung.</small><ul id="attached"></ul></div>
      <details><summary>Rabatt<span class="no-paid">, schon gezahlt</span></summary><div class="grid">${f('discount', 'Rabatt in Prozent', { attrs: 'inputmode="decimal"' })}${f('prepaid', 'Schon gezahlt, brutto', { attrs: 'inputmode="decimal"', cls: 'no-paid', hint: 'Nur ohne eigene Rechnung darüber. Gab es eine, wählen Sie oben „Schlussrechnung“.' })}</div></details></div>
    <dl id="sums" class="sums" aria-live="polite"></dl>
  </div>
  <p class="go"><button class="btn" id="create">Rechnung erstellen</button> <span id="missing" role="alert"></span></p>
</form>
<div id="done"></div>
<section class="text limits"><h2>Wofür diese Seite nicht gedacht ist</h2><p>Kunden im Ausland, Differenzbesteuerung und Sicherheitseinbehalte brauchen weitere Angaben. Dafür nehmen Sie besser ein Rechnungsprogramm.</p><p>Fortlaufende Rechnungsnummern führen Sie selbst. <a href="../ab-2027/">Welche Angaben Pflicht sind</a>, <a href="../handwerk/">Abschlag und Schlussrechnung im Handwerk</a></p>${OFFLINE}</section>
</main>`,
};
