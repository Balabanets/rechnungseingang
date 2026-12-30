// Ratgeber: Fristen und Pflichtangaben, Handwerk, XRechnung öffnen, Leitweg-ID, gefälschte Rechnungen, Einbinden. Jede Aussage zum Recht stammt aus den Quellen am Ende der Seite.
import { DUTY_FIELDS, FIELDS } from './fields.ts';
import { esc, head, HOST, sources, STAND, table, type Page } from './frame.ts';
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
const forged: Page = {
  path: 'gefaelschte-rechnung/', title: 'Andere IBAN auf der Rechnung: Fälschung erkennen und richtig handeln',
  description: 'Betrüger fangen Rechnungen per E-Mail ab und tauschen die IBAN. Woran Sie das merken, was vor dem Überweisen hilft, was danach noch geht und wer den Schaden trägt.',
  body: `${head('Andere IBAN auf der Rechnung?', `<p><strong>Zahlen Sie noch nicht.</strong> Rufen Sie den Lieferanten an, unter einer Nummer, die Sie schon vorher hatten.</p><p class="small">Stand ${STAND}. Allgemeine Information, keine Rechtsberatung.</p>`)}
<main id="inhalt"><article class="text">
<h2>So gehen die Betrüger vor</h2>
<p>Sie lesen ein E-Mail-Postfach mit, Ihres oder das Ihres Lieferanten. Kommt eine echte Rechnung an, tauschen sie die IBAN aus und schicken die Rechnung weiter, oft von einer fast gleichen Adresse. Betrag, Leistung und Aufmachung stimmen. Der Betrug fällt deshalb meist erst auf, wenn die Mahnung kommt.</p>
<p>Eine E-Rechnung schützt davor nicht von allein. Auch ihre Daten lassen sich ändern, ohne dass die Datei danach anders aussieht.</p>
<h2>Daran merken Sie es</h2>
${table([
    ['Die IBAN ist neu', 'Vergleichen Sie mit einer Rechnung, die Sie früher bezahlt haben. Der Satz „Unsere Bankverbindung hat sich geändert“ macht eine neue IBAN nicht glaubwürdiger.'],
    ['Der Absender stimmt nur fast', 'Zum Beispiel <code>kolbe-tochter.example</code> statt <code>kolbe-und-tochter.example</code>. Es zählt, was nach dem @ steht, nicht der angezeigte Name.'],
    ['Dieselbe Rechnung kommt zweimal', 'Erst mit der alten IBAN, kurz danach mit einer neuen.'],
    ['Das Konto liegt in einem anderen Land', 'Die ersten zwei Buchstaben der IBAN nennen das Land. Es gibt Firmen mit Konto im Ausland, aber fragen Sie nach.'],
    ['PDF und Daten nennen zwei Konten', 'In einer ZUGFeRD-Rechnung steht alles zweimal: im PDF und in den Daten. Fälscher ändern oft nur das, was man sieht.'],
  ])}
<p class="cta"><a class="btn" href="../">Rechnung prüfen</a> <span>Öffnen Sie am besten die ganze E-Mail, dann wird auch der Absender verglichen. <a href="../#beispiel=abgefangen.eml">So sieht das Ergebnis bei einer abgefangenen E-Mail aus</a></span></p>
<h2>Bevor Sie überweisen</h2>
<ol class="dots"><li><strong>Anrufen.</strong> Die Nummer nehmen Sie aus einer alten Rechnung oder dem Vertrag. Antworten Sie nicht auf die E-Mail, sonst antwortet der Betrüger.</li><li><strong>Den Namen eingeben, der auf der Rechnung steht,</strong> und lesen, was die Bank dazu meldet.</li><li><strong>Notieren,</strong> wer Ihnen die neue IBAN wann bestätigt hat. Erst dann kommt sie in die Buchhaltung.</li></ol>
<h2>Was Ihre Bank prüft</h2>
<p>Seit dem 9. Oktober 2025 vergleichen alle Banken im Euroraum vor der Überweisung, ob der Name zur IBAN gehört.</p>
${table([
    ['Der Name passt', 'Das Konto gehört dem, dessen Namen Sie eingegeben haben.'],
    ['Er passt fast', 'Die Bank zeigt Ihnen den richtigen Namen. Vergleichen Sie ihn mit der Rechnung.'],
    ['Er passt nicht', 'Nicht freigeben, sondern anrufen.'],
  ])}
<p>Hat die Bank geprüft, haftet sie nicht, wenn das Geld trotzdem beim Falschen landet. Bei Sammelüberweisungen können Firmen die Prüfung abwählen. Sehen Sie nach, ob das bei Ihnen eingestellt ist.</p>
<h2>Sie haben schon überwiesen?</h2>
<ol class="dots"><li><strong>Sofort die Bank anrufen</strong> und die Rückgabe wegen Betrugs verlangen. Das geht bis zu 13 Monate nach der Überweisung, aber ohne Garantie: Zurück kommt nur, was noch auf dem fremden Konto liegt.</li><li><strong>Anzeige bei der Polizei erstatten.</strong> Für Firmen hat jedes Bundesland eine <a href="https://www.polizei.de/zac">Ansprechstelle für Cybercrime</a>.</li><li><strong>Den Lieferanten warnen.</strong> Vielleicht wird sein Postfach mitgelesen, und andere Kunden trifft es auch.</li><li><strong>Das eigene Postfach sichern:</strong> neues Passwort, zweiter Faktor. Sehen Sie nach, ob jemand eine Weiterleitung an eine fremde Adresse eingerichtet hat.</li><li><strong>Die E-Mail aufheben,</strong> mit Anhang. Sie ist das Beweisstück.</li></ol>
<h2>Wer trägt den Schaden?</h2>
<p>Grundsätzlich der, der überweist: Bis das Geld beim Richtigen ankommt, ist es sein Risiko (§ 270 BGB). Der Lieferant kann also noch einmal Geld verlangen. Ob er mithaftet, weil er die Rechnung ungeschützt verschickt hat, sehen die Gerichte verschieden.</p>
${table([
    ['OLG Karlsruhe, 27. Juli 2023', 'Eine Firma kaufte ein Auto und überwies 13.500 € an Betrüger. Sie musste noch einmal zahlen.'],
    ['OLG Schleswig, 18. Dezember 2024', 'Eine Kundin überwies rund 15.000 € an Betrüger. Sie musste nicht noch einmal zahlen, denn der Betrieb hatte die Rechnung ohne Ende-zu-Ende-Verschlüsselung gemailt.'],
    ['LG Paderborn, 10. Februar 2026', 'Ein Autokäufer verlor rund 54.000 €. Das Autohaus haftet nicht. Das Urteil ist rechtskräftig.'],
    ['LG Frankenthal, 3. November 2026', 'Ein Kunde überwies knapp 20.000 € an Betrüger. Der Betrieb muss ihm das Geld ersetzen. Das Urteil ist noch nicht rechtskräftig.'],
  ])}
<h2>Wenn Sie selbst Rechnungen verschicken</h2>
<ul class="dots"><li>Schreiben Sie auf Ihre Rechnungen, dass Sie eine neue Bankverbindung nie per E-Mail mitteilen. <a href="../schreiben/">Beim Schreiben</a> genügt dafür ein Klick.</li><li>Nennen Sie den Kontoinhaber genau so, wie ihn Ihre Bank kennt. Sonst warnt die Bank Ihres Kunden auch vor der echten Rechnung.</li><li>Schützen Sie Ihr Postfach mit einem zweiten Faktor.</li><li>Lassen Sie für Ihre Domain SPF, DKIM und DMARC einrichten. Fremde können dann schlechter in Ihrem Namen schreiben.</li><li>Hohe Rechnungen an Privatkunden: Nach den Urteilen aus Schleswig und Frankenthal ist die Post sicherer als eine gewöhnliche E-Mail.</li></ul>
${sources([
    ['Polizei Paderborn: Warnung vor „Man in the Middle“-Betrug, 15. November 2024', 'https://polizei.nrw/presse/polizei-warnt-vor-man-in-the-middle-betrug'],
    ['Landeskriminalamt NRW: Gefälschte Rechnungen, 17. Juli 2024', 'https://lka.polizei.nrw/presse/fake-im-posteingang-nicht-anklicken-nicht-antworten-nicht-zahlen'],
    ['Polizei Niedersachsen: Manipulierte Rechnungen, mit den Ratschlägen des LKA Baden-Württemberg', 'https://www.polizei-praevention.de/aktuelles/manipulierte-rechnungen.html'],
    ['BaFin: Empfängerüberprüfung bei Überweisungen', 'https://www.bafin.de/DE/verbraucherinnen-verbraucher/themen-finanzprodukte/konten-zahlungen/zahlungen/ueberweisungen-und-lastschriften/empfaengerueberpruefung/empfaengerueberpruefung_node.html'],
    ['Deutsche Kreditwirtschaft: Rechnungen für die Empfängerüberprüfung anpassen, 4. August 2025', 'https://die-dk.de/themen/pressemitteilungen/empfangeruberprufung-bei-uberweisungen-rechnungen-fur-reibungslose-empfangeruberprufung-anpassen/'],
    ['Deutsche Bundesbank: Anfrage zur Rückgabe ausgeführter Überweisungen, Vordruck 4157', 'https://www.bundesbank.de/resource/blob/603854/691cfb8e00284abf1353597f13c74f77/472B63F073F071307366337C94F8C870/4157-sct-recall-data.pdf'],
    ['BSI: Notfallplan gehacktes E-Mail-Konto', 'https://www.bsi.bund.de/DE/Themen/Verbraucherinnen-und-Verbraucher/Cyber-Sicherheitslage/Methoden-der-Cyber-Kriminalitaet/Identitaetsdiebstahl/Hilfe-fuer-Betroffene/hilfe-fuer-betroffene_node.html'],
    ['BSI: E-Mail-Sicherheit in Unternehmen, 26. Mai 2025', 'https://www.allianz-fuer-cybersicherheit.de/dok/6644204'],
    law('270', '§ 270 BGB: Zahlungsort', 'bgb'),
    ['Bundesgerichtshof, 8. Oktober 2025, IV ZR 161/24, Bericht von beck-aktuell', 'https://www.beck-aktuell.de/heute-im-recht/rechtsprechung/bgh-iv-zr-161-24-vergleich-ueberweisung-kontonummer-iban-betrug-manipulation-erfuellung-2025-11-05'],
    ['Oberlandesgericht Karlsruhe, 19 U 83/22, Bericht von beck-aktuell', 'https://www.beck-aktuell.de/heute-im-recht/rechtsprechung/olg-karlsruhe-haendler-mailaccount-gehackt-unternehmer-muss-doppelt-fuer-auto-zahlen-2023-08-03'],
    ['Oberlandesgericht Schleswig, 12 U 9/24, Pressemitteilung', 'https://www.schleswig-holstein.de/DE/justiz/gerichte-und-justizbehoerden/OLG/Presse/PI/202501Werklohnrechnung'],
    ['Landgericht Paderborn, 2 O 341/25, Bericht von heise online, 21. Dezember 2026', 'https://www.heise.de/news/Urteil-Keine-Ende-zu-Ende-Pflicht-bei-Rechnungen-11568622.html'],
    ['Landgericht Frankenthal, 3 O 11/26, Pressemitteilung vom 25. November 2026', 'https://lgft.justiz.rlp.de/presse-aktuelles/detail/entscheidung-des-monats-november-2026'],
  ])}
</article></main>`,
};
const embed: Page = {
  path: 'einbinden/', title: 'E-Rechnungen prüfen auf der eigenen Website: Prüfung kostenlos einbinden', script: 'embed.js', german: true,
  description: 'Für Steuerberater, Innungen und Verbände: Ihre Mandanten und Mitglieder prüfen E-Rechnungen direkt auf Ihrer Website. Kostenlos, ohne Vertrag, die Dateien bleiben im Browser.',
  body: `${head('Die Prüfung auf Ihrer Website', '<p>Ihre Mandanten oder Mitglieder prüfen E-Rechnungen direkt bei Ihnen. Kostenlos und ohne Vertrag.</p><p><strong>Die Dateien verlassen auch dort den Browser nicht.</strong></p>')}
<main id="inhalt"><article class="text">
<h2>Einbinden</h2>
<p>Diesen Code an die Stelle der Seite setzen, an der die Prüfung stehen soll. Die Höhe passt sich von allein an.</p>
<pre class="code" tabindex="0" id="code-frame">${esc(`<iframe id="e-rechnung" src="${HOST}/rahmen/" title="E-Rechnung prüfen" allow="clipboard-write" referrerpolicy="origin" style="width:100%;height:480px;border:0"></iframe>
<script>addEventListener('message', (e) => { if (e.origin === '${HOST}' && e.data.hoehe) document.getElementById('e-rechnung').style.height = e.data.hoehe + 'px'; });</script>`)}</pre>
<p><button type="button" class="btn" data-copy="code-frame">Code kopieren</button></p>
<p>Ohne die zweite Zeile geht es auch, dann hat der Rahmen eine feste Höhe.</p>
<h2>Oder nur verlinken</h2>
<pre class="code" tabindex="0" id="code-link">${esc(`<a href="${HOST}/">E-Rechnung kostenlos prüfen</a>`)}</pre>
<p><button type="button" class="btn quiet" data-copy="code-link">Code kopieren</button></p>
<h2>So sieht es aus</h2>
</article>
<iframe class="preview" src="../rahmen/" title="E-Rechnung prüfen, Vorschau" loading="lazy" allow="clipboard-write"></iframe>
<article class="text">
<h2>Für Ihren Datenschutzbeauftragten</h2>
${table([
    ['Rechnungen', 'Sie werden nur im Browser des Besuchers gelesen und nie übertragen. Es gibt keinen Server, der sie annimmt.'],
    ['Beim Laden', 'Der Browser des Besuchers überträgt wie bei jeder eingebundenen Seite IP-Adresse, Uhrzeit, Browserkennung und den Namen Ihrer Website, aber nicht die genaue Seite. Gezählt wird nur, wie oft die Prüfung am Tag auf Ihrer Website geöffnet und benutzt wurde.'],
    ['Cookies und Speicher', 'Keine. Das Merkbuch für Lieferanten gibt es nur auf der Hauptseite, nicht im Rahmen.'],
    ['Weg', 'Die Seite läuft über das Netz von Cloudflare, Inc. auf einem eigenen Server in Deutschland.'],
  ])}
<p>Ein Satz für Ihre Datenschutzerklärung:</p>
<pre class="code" tabindex="0" id="code-text">Auf dieser Seite ist die Prüfung für E-Rechnungen von Valerii Balabanets (rechnung.balabanets.uk) eingebunden. Beim Laden überträgt Ihr Browser Ihre IP-Adresse an diesen Dienst, der über das Netz von Cloudflare, Inc. ausgeliefert wird. Rechnungen, die Sie dort öffnen, werden nur in Ihrem Browser gelesen und nicht übertragen. Es werden keine Cookies gesetzt.</pre>
<p><button type="button" class="btn quiet" data-copy="code-text">Text kopieren</button></p>
<h2>Bedingungen</h2>
<p>Sie dürfen den Rahmen auf jeder Website einsetzen, auch geschäftlich. Der Hinweis auf die Herkunft unter der Prüfung bleibt stehen. Das Ergebnis ist keine Steuerberatung, und eine Garantie, dass die Seite immer erreichbar ist, gibt es bei einem kostenlosen Angebot nicht.</p>
<h2>Mit Ihrem Namen und unter Ihrer Adresse?</h2>
<p>Die Prüfung lässt sich auch als eigene Seite auf Ihrem Server einrichten, mit Ihrem Logo und Ihren Farben. <a href="https://balabanets.uk/de#contact">Schreiben Sie mir</a>, was Sie brauchen.</p>
</article></main>`,
};
/** Die Prüfung ohne Kopf und Navigation, für fremde Websites. Ohne Merkbuch: Dort gehört der Speicher des Browsers nicht zu dieser Seite. */
const framed: Page = {
  path: 'rahmen/', title: 'E-Rechnung prüfen', description: 'Prüfung für E-Rechnungen zum Einbinden in andere Websites.', script: 'rahmen.js', hidden: true, bare: true, german: true,
  body: `<h1 class="sr">E-Rechnung prüfen</h1><main id="inhalt">${checker([['in-ordnung.pdf', 'eine richtige'], ['andere-iban.pdf', 'eine gefälschte'], ['ohne-referenz.xml', 'eine mit harmlosem Fehler']], false)}</main>
<footer class="foot"><p>Die Datei verlässt Ihren Rechner nicht. Ein Angebot von <a href="../">rechnung.balabanets.uk</a></p><p><a href="https://balabanets.uk/de/impressum">Impressum</a> <a href="../datenschutz/">Datenschutz</a></p></footer>`,
};
export const guides = [deadlines, crafts, open, route, forged, embed, framed];
