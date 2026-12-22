// Ratgeber: Fristen und Pflichtangaben, Handwerk, XRechnung öffnen, Leitweg-ID. Jede Aussage zum Recht stammt aus den Quellen am Ende der Seite.
import { DUTY_FIELDS, FIELDS } from './fields.ts';
import { head, HOST, sources, STAND, table, type Page } from './frame.ts';
import { checker } from './tools.ts';

const BMF = 'https://www.bundesfinanzministerium.de/Content/DE/';
const VAT = `${BMF}Downloads/BMF_Schreiben/Steuerarten/Umsatzsteuer/Umsatzsteuer-Anwendungserlass/`;
const FAQ: [string, string] = ['Bundesfinanzministerium: Fragen und Antworten zur E-Rechnung, Stand 30. November 2026', `${BMF}FAQ/e-rechnung.html`];
const LETTER26: [string, string] = ['Bundesfinanzministerium: Schreiben vom 15. Oktober 2026', `${VAT}2026-10-15-obligatorische-elektronische-rechnung.html`];
const LETTER25: [string, string] = ['Bundesfinanzministerium: Schreiben vom 15. Oktober 2025', `${VAT}2025-10-15-einfuehrung-obligatorische-e-rechnung.html`];
const BUND: [string, string] = ['Bund: Häufige Fragen zur E-Rechnung an Behörden', 'https://www.e-rechnung-bund.de/faq'];
const law = (n: string, text: string, book = 'ustg_1980'): [string, string] => [text, `https://www.gesetze-im-internet.de/${book}/__${n}.html`];
const faq = (rows: [string, string][]) => rows.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('');
const stand = `<p class="small">Stand ${STAND}. Allgemeine Information, keine Steuerberatung.</p>`;

const choice = (name: string, title: string, list: [string, string][]) => `<fieldset><legend>${title}</legend>${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"> ${t}</label>`).join('')}</fieldset>`;
const deadlines: Page = {
  path: 'ab-2027/', title: 'E-Rechnung ab 2027: Wer muss, wer nicht, und was in die Rechnung gehört', script: 'duty.js',
  description: 'Drei Fragen, eine Antwort: Ab wann müssen Sie E-Rechnungen schreiben? Dazu alle Pflichtangaben mit Feldnummer und was bei fehlerhaften Rechnungen gilt.',
  body: `${head('Ab wann müssen Sie E-Rechnungen schreiben?', `<p>Empfangen müssen Sie sie schon seit 2025, auch als Kleinunternehmer.</p>${stand}`)}
<main id="inhalt">
<form class="quiz" id="quiz">
  ${choice('to', 'An wen schreiben Sie Rechnungen?', [['firm', 'Auch an Firmen in Deutschland'], ['private', 'Nur an Privatleute'], ['abroad', 'Nur an Privatleute oder Kunden im Ausland']])}
  ${choice('small', 'Sind Sie Kleinunternehmer nach § 19 UStG?', [['yes', 'Ja'], ['no', 'Nein']])}
  ${choice('sales', 'Wie hoch ist Ihr Gesamtumsatz im Jahr 2026?', [['more', 'Mehr als 800.000 €'], ['less', 'Höchstens 800.000 €']])}
  <div class="answer" id="answer" aria-live="polite"><p>Beantworten Sie die drei Fragen.</p></div>
</form>
<article class="text">
<h2>Die Fristen</h2>
${table([
    ['Seit 1. Januar 2025', 'Jede Firma muss E-Rechnungen empfangen können. Ein E-Mail-Postfach genügt.'],
    ['Bis 31. Dezember 2026', 'Papier und, mit Zustimmung des Kunden, PDF sind für alle noch erlaubt.'],
    ['Ab 1. Januar 2027', 'Wer 2026 mehr als 800.000 € umgesetzt hat, muss an Firmen in Deutschland E-Rechnungen schreiben.'],
    ['Bis 30. Juni 2027', 'Für Leistungen, die vor 2027 erbracht wurden, genügen Papier oder PDF trotzdem noch.'],
    ['Ab 1. Januar 2028', 'Alle anderen müssen es auch. Wer nach vereinnahmten Entgelten versteuert, muss das außerdem auf die Rechnung schreiben.'],
  ])}
<p>Ausgenommen bleiben Kleinunternehmer, Rechnungen bis 250 €, Fahrausweise, viele steuerfreie Umsätze und Rechnungen an Privatleute. Ein Meldesystem, das Rechnungsdaten an das Finanzamt überträgt, ist geplant. Ein Gesetz dafür gibt es noch nicht.</p>
<h2>Was in jede Rechnung gehört, und in welches Feld</h2>
<p>Alle Pflichtangaben müssen in den Daten stehen. Es reicht nicht, wenn sie nur im PDF oder in einer Anlage zu lesen sind. Stundenzettel und ähnliche Nachweise dürfen als Anlage in die Rechnung eingebettet werden.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Pflichtangaben"><table class="fields"><thead><tr><th scope="col">§ 14 Abs. 4 UStG</th><th scope="col">Angabe</th><th scope="col">Felder der E-Rechnung</th></tr></thead><tbody>${DUTY_FIELDS.map(([n, name, f]) => `<tr><td>Nr. ${n}</td><td>${name}</td><td>${f.map((x) => `${x} ${FIELDS[x][0]}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
<p>Bis 250 € genügen: Name und Anschrift des Verkäufers, Datum, was geliefert wurde, Betrag und Steuersatz.</p>
<h2>Die Rechnung ist fehlerhaft. Was nun?</h2>
${table([
    ['Formatfehler', 'Die Datei hält das vorgeschriebene Format nicht ein. Sie ist keine E-Rechnung. Fordern Sie eine neue an, wenn der Lieferant schon verpflichtet ist.'],
    ['Fehler in einer Pflichtangabe', 'Zum Beispiel fehlt die Steuernummer, oder die Steuer ist falsch gerechnet. Die Rechnung muss berichtigt werden, sonst ist der Vorsteuerabzug gefährdet.'],
    ['Technischer Fehler ohne Pflichtangabe', 'Zum Beispiel fehlt die Käuferreferenz. Die Datei bleibt eine E-Rechnung, Sie können buchen.'],
    ['PDF und Daten sagen Verschiedenes', 'Für das Finanzamt zählen die Daten. Klären Sie die Abweichung, bevor Sie zahlen. Steht eine andere IBAN im PDF, kann die Rechnung gefälscht sein.'],
  ])}
<p class="cta"><a class="btn" href="../">Rechnung prüfen</a> <span>Das Ergebnis nennt Ihnen, welcher Fall vorliegt. Den Prüfbericht können Sie als Nachweis ablegen.</span></p>
<h2>Fragen aus der Praxis</h2>
${faq([
    ['Die Arbeit war 2026, die Rechnung schreibe ich 2027. Reicht ein PDF?', 'Ja, bis 30. Juni 2027. Das gilt auch, wenn Sie mehr als 800.000 € umsetzen.'],
    ['Muss mein Kunde zustimmen?', 'E-Rechnungen muss jede Firma annehmen können. Ein einfaches PDF dürfen Sie nur mit seiner Zustimmung schicken, Papier immer, solange die Übergangsfrist läuft.'],
    ['Was droht, wenn ich trotzdem ein PDF schicke?', 'Ein Bußgeld gibt es dafür nach Auffassung der Finanzverwaltung derzeit nicht. Ihr Kunde kann die E-Rechnung aber verlangen, denn ohne sie ist sein Vorsteuerabzug gefährdet.'],
    ['Mein Lieferant schickt 2027 ein PDF. Verliere ich die Vorsteuer?', 'Nicht, solange Sie davon ausgehen durften, dass für ihn noch die Übergangsfrist gilt. Wissen Sie, dass er mehr als 800.000 € umsetzt, fordern Sie die E-Rechnung an.'],
    ['Ich kaufe im Baumarkt bar ein. Was dann?', 'Bis 250 € genügt der Kassenbon. Darüber brauchen Sie eine E-Rechnung, sobald der Händler verpflichtet ist. Üblich ist, dass sie nachträglich per E-Mail kommt.'],
    ['Gilt das für Vereine, Vermieter und Ärzte?', 'Wohnungsvermietung, Heilbehandlungen und viele andere steuerfreie Umsätze brauchen keine E-Rechnung. Empfangen können müssen sie aber alle, die unternehmerisch tätig sind.'],
    ['Reicht ein Hinweis auf eine Anlage oder einen Link?', 'Für Pflichtangaben nicht. Eine Ausnahme gilt für <a href="../handwerk/">Bauleistungen</a>.'],
    ['Was heißt „Versteuerung nach vereinnahmten Entgelten“?', 'Viele kleine Firmen führen die Umsatzsteuer erst ab, wenn der Kunde gezahlt hat. Ab 2028 muss das auf ihren Rechnungen stehen. Ihr Kunde darf die Vorsteuer dann auch erst nach der Zahlung abziehen.'],
  ])}
<h2>Aufbewahren</h2>
<p>Acht Jahre lang, unverändert und als Datei. Ein Ausdruck ersetzt das Original nicht. Wer mehrere ZUGFeRD-PDFs zu einer Datei zusammenfügt, verliert dabei meist die Rechnungsdaten.</p>
${sources([law('14', '§ 14 Umsatzsteuergesetz: Ausstellung von Rechnungen'), law('27', '§ 27 Abs. 38 Umsatzsteuergesetz: Übergangsfristen'), law('33', '§ 33 UStDV: Rechnungen über Kleinbeträge', 'ustdv_1980'), law('34a', '§ 34a UStDV: Rechnungen von Kleinunternehmern', 'ustdv_1980'), FAQ, LETTER26, LETTER25,
    ['KoSIT: Pflichtangaben und ihre Felder', 'https://xeinkauf.de/xrechnung/ustg'], ['Jahressteuergesetz 2024, Artikel 27: Angabe ab 2028', 'https://www.buzer.de/27_JStG_2024.htm'], ['Umfrage des Zentralverbands des Deutschen Handwerks, Anfang 2026', 'https://www.zdh.de/ueber-uns/fachbereich-steuern-und-finanzen/umsatzsteuer/umfrageergebnisse-e-rechnung/']])}
</article></main>`,
};

const crafts: Page = {
  path: 'handwerk/', title: 'E-Rechnung im Handwerk: Abschlag, Schlussrechnung, Leistungsverzeichnis',
  description: 'Wie Handwerker Abschläge, Schlussrechnung, Leistungsverzeichnis und § 13b in die E-Rechnung bringen. Nach dem Schreiben des Bundesfinanzministeriums vom 15. Oktober 2026.',
  body: `${head('E-Rechnung im Handwerk', `<p>Abschläge, Schlussrechnung, Leistungsverzeichnis: Für Bauleistungen gelten eigene Erleichterungen.</p>${stand}`)}
<main id="inhalt"><article class="text">
<h2>Leistungsverzeichnis: Gewerke in die Daten, Positionen in die Anlage</h2>
<p>Hunderte Positionen aus dem Leistungsverzeichnis passen nicht in das Format der E-Rechnung. Deshalb genügt es derzeit, wenn in den Daten nur die Gewerke mit ihren Summen stehen. Dazu müssen zwei Dinge kommen:</p>
<ul class="dots"><li>die genaue Aufstellung als lesbare Datei, zum Beispiel PDF, eingebettet in die Rechnung,</li><li>ein deutlicher Hinweis auf diese Anlage in den Rechnungsdaten.</li></ul>
<p>Außerhalb des Baus gilt das in der Regel nicht: Dort muss jede Position verständlich in den Daten stehen. „Diverse Arbeiten laut Angebot“ reicht nie.</p>
<h2>Abschlagsrechnung</h2>
${table([
    ['Ab wann als E-Rechnung', 'Abschläge, die Sie vor Ihrem Stichtag schreiben, dürfen Papier oder PDF sein, auch wenn die Baustelle erst danach fertig wird.'],
    ['Kennzeichnung', 'Aus der Rechnung muss hervorgehen, dass es ein Abschlag ist. An Firmen: Code 326. Behörden verlangen für Bauleistungen Code 875.'],
    ['Zeitpunkt der Leistung', 'Er darf fehlen, solange die Arbeit nicht fertig ist.'],
  ])}
<p class="cta"><a class="btn" href="../schreiben/#art=part">Abschlagsrechnung schreiben</a></p>
<h2>Schlussrechnung</h2>
<p>Sie nennt die ganze Leistung mit der ganzen Umsatzsteuer und zieht dann die Abschläge ab, und zwar mit der Umsatzsteuer, die darin steckt. Fehlt dieser Abzug, schulden Sie die Steuer aus den Abschlägen ein zweites Mal.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Beispiel einer Schlussrechnung"><table class="fields sum"><thead><tr><th scope="col">Beispiel</th><th scope="col">Netto</th><th scope="col">Umsatzsteuer</th><th scope="col">Brutto</th></tr></thead><tbody>
<tr><th scope="row">Hoftor mit Antrieb</th><td>10.550,00 €</td><td>2.004,50 €</td><td>12.554,50 €</td></tr><tr><th scope="row">Abschlag 2026-031</th><td>−3.000,00 €</td><td>−570,00 €</td><td>−3.570,00 €</td></tr><tr><th scope="row">Abschlag 2026-036</th><td>−4.000,00 €</td><td>−760,00 €</td><td>−4.760,00 €</td></tr><tr><th scope="row">Noch zu zahlen</th><td>3.550,00 €</td><td>674,50 €</td><td>4.224,50 €</td></tr></tbody></table></div>
<p>Für die einzelnen Abschläge hat das Format noch kein Feld. Bis 30. Juni 2030 genügt es darum, wenn die Summe im Feld BT-113 steht und die Einzelheiten im Freitext BT-22 oder in einer Anlage. An Behörden trägt die Schlussrechnung über Bauleistungen den Code 877.</p>
<p class="cta"><a class="btn" href="../schreiben/#art=final">Schlussrechnung schreiben</a> <span>Öffnen Sie dort Ihre Abschlagsrechnungen, dann müssen Sie nichts abtippen.</span></p>
<h2>Als Subunternehmer: § 13b</h2>
<p>Arbeiten Sie für eine andere Baufirma, schuldet meist sie die Umsatzsteuer. Ihre Rechnung enthält dann keine Steuer, aber den Satz „Steuerschuldnerschaft des Leistungsempfängers“. In den Daten steht dafür die Steuerart AE. Ob § 13b gilt, klären Sie mit Ihrem Steuerberater.</p>
<h2>Nach der Rechnung ändert sich etwas</h2>
${table([
    ['Skonto oder Nachlass wegen eines Mangels', 'Keine neue Rechnung nötig.'],
    ['Aufmaß oder Umfang der Arbeit ändert sich', 'Die Rechnung muss berichtigt werden, denn die Beschreibung der Leistung stimmt nicht mehr. Auch die Berichtigung ist dann eine E-Rechnung.'],
  ])}
<h2>Privatkunden</h2>
<p>Privatleute bekommen weiter Papier oder PDF. Bei Arbeiten an Haus oder Grundstück müssen Sie innerhalb von sechs Monaten eine Rechnung schreiben und darauf hinweisen, dass der Kunde sie zwei Jahre aufbewahren muss.</p>
${sources([LETTER26, LETTER25, FAQ, BUND, law('14', '§ 14 Umsatzsteuergesetz: Abs. 2 zu Grundstücken, Abs. 4 Nr. 9 zum Hinweis, Abs. 5 zu Endrechnungen'), law('13b', '§ 13b Umsatzsteuergesetz: Leistungsempfänger als Steuerschuldner'), law('14c', '§ 14c Umsatzsteuergesetz: Zu hoher Steuerausweis')])}
</article></main>`,
};

const open: Page = {
  path: 'xrechnung-oeffnen/', title: 'XRechnung öffnen: XML-Rechnung lesen und als PDF speichern', script: 'app.js',
  description: 'XRechnung im Browser öffnen, lesen und als PDF speichern. Kostenlos und ohne Anmeldung, die Datei bleibt auf Ihrem Rechner. Dazu: was Sie mit der XML-Datei tun müssen.',
  data: { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'XRechnung öffnen', description: 'Zeigt XRechnungen lesbar an und speichert sie als PDF.', url: `${HOST}/xrechnung-oeffnen/`, inLanguage: 'de', applicationCategory: 'BusinessApplication', operatingSystem: 'Browser', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } },
  body: `${head('XRechnung öffnen', '<p>Sie haben eine Rechnung als XML-Datei bekommen. Hier wird sie lesbar, und Sie können sie als PDF speichern.</p><p><strong>Die Datei verlässt Ihren Rechner nicht.</strong></p>')}
<main id="inhalt">${checker([['ohne-referenz.xml', 'eine XRechnung'], ['mit-anlage.xml', 'eine mit Anlage und Skonto']])}
<article class="text">
<h2>Was ist das für eine Datei?</h2>
<p>Eine XRechnung besteht nur aus Daten, ohne Bild. Buchhaltungsprogramme übernehmen sie ohne Abtippen. Menschen brauchen eine Anzeige wie diese.</p>
<h2>Was muss ich damit tun?</h2>
<ol class="dots"><li>Öffnen und das Ergebnis der Prüfung lesen.</li><li>Vergleichen, ob die Leistung stimmt, und bezahlen. Den Code dafür gibt es unter der Rechnung.</li><li>Die XML-Datei acht Jahre lang aufbewahren. Sie ist das Original, das PDF ist nur eine lesbare Fassung.</li><li>Ihrem Steuerberater die XML-Datei schicken, nicht den Ausdruck.</li></ol>
<h2>Kann ich wieder ein PDF verlangen?</h2>
<p>Empfangen müssen Firmen E-Rechnungen seit 2025, auch Kleinunternehmer. Sie können Ihren Lieferanten aber um ZUGFeRD bitten. Das ist ein PDF, in dem dieselben Daten stecken.</p>
<h2>Die Datei lässt sich nicht öffnen</h2>
<p>Nicht jede XML-Datei ist eine Rechnung. Es gibt zum Beispiel auch Bestellungen und Lieferscheine in diesem Format. Das alte ZUGFeRD 1.0 zählt nicht als E-Rechnung. In beiden Fällen steht oben, was los ist.</p>
<h2>Gibt es das auch vom Finanzamt?</h2>
<p>Ja, die Finanzverwaltung zeigt E-Rechnungen unter <a href="https://www.e-rechnung.elster.de">e-rechnung.elster.de</a> an. Hier bekommen Sie zusätzlich die Fehler erklärt, den Prüfbericht und den Zahlcode.</p>
${sources([FAQ, ['KoSIT: Der Standard XRechnung', 'https://xeinkauf.de/xrechnung/']])}
</article></main>`,
};

const route: Page = {
  path: 'leitweg-id/', title: 'Leitweg-ID prüfen: Aufbau und Prüfziffer', script: 'route.js',
  description: 'Leitweg-ID eingeben und sofort sehen, ob Aufbau und Prüfziffer stimmen und zu welchem Land oder zum Bund sie gehört. Mit Erklärung, wo Sie die richtige finden.',
  body: `${head('Stimmt diese Leitweg-ID?', '<p>Ein Zahlendreher genügt, und die Behörde bekommt Ihre Rechnung nicht.</p>')}
<main id="inhalt">
<form class="find big" id="route"><label for="id">Leitweg-ID</label><input id="id" autocomplete="off" spellcheck="false" maxlength="60" placeholder="04011000-1234512345-06"><div class="answer" id="answer" aria-live="polite"><p>Die Prüfung beginnt beim Tippen.</p></div></form>
<article class="text">
<h2>So ist sie aufgebaut</h2>
${table([
    ['Grobadresse', 'Zwei bis zwölf Ziffern. Die ersten beiden nennen das Bundesland, 99 steht für den Bund.'],
    ['Feinadresse', 'Bis zu 30 Buchstaben und Ziffern, vom Empfänger festgelegt. Sie kann fehlen.'],
    ['Prüfziffer', 'Zwei Ziffern. Sie werden aus allen anderen Zeichen berechnet, daher fallen Tippfehler auf.'],
  ])}
<h2>Woher bekomme ich sie?</h2>
<p>Die Behörde nennt sie im Auftrag oder in der Bestellung. Eine eigene Leitweg-ID brauchen Sie als Rechnungssteller nicht. Eine richtige Prüfziffer heißt nicht, dass es die Stelle gibt: Im Zweifel fragen Sie Ihren Auftraggeber.</p>
<h2>Und bei Rechnungen an Firmen?</h2>
<p>Zwischen Firmen gibt es keine Leitweg-ID. In das Feld BT-10 kommt dann eine Referenz des Kunden, zur Not ein Platzhalter wie „-“.</p>
<p class="cta"><a class="btn" href="../schreiben/">XRechnung an eine Behörde schreiben</a></p>
${sources([BUND, FAQ])}
</article></main>`,
};
export const guides = [deadlines, crafts, open, route];
