// Baut alle Seiten außer der Prüfung und dem Schreiben selbst. Aufruf aus build.mjs.
import type { RuleSet } from '../rules/compile.ts';
import { DUTIES, explained, meaning } from '../src/meaning.ts';
import { DUTY_FIELDS, FIELDS } from './fields.ts';

export const HOST = 'https://rechnung.balabanets.uk';
const STAND = '22. Dezember 2026';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NAV: [string, string][] = [['', 'Prüfen'], ['schreiben/', 'Schreiben'], ['fehler/', 'Fehler nachschlagen'], ['ab-2027/', 'Was ab 2027 gilt']];
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'";

export type Page = { path: string; title: string; description: string; body: string; script?: string; data?: object; hidden?: boolean };
export function render(p: Page) {
  const body = p.body.replace(/(§|Abs\.|Nr\.) (?=\d)/g, '$1\u00a0');
  const up = '../'.repeat(p.path.split('/').length - 1);
  const section = NAV.findIndex(([href]) => (href ? p.path.startsWith(href) : p.path === ''));
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
${p.hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${HOST}/${p.path}">`}
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:locale" content="de_DE">
<meta name="theme-color" content="#20303d">
<link rel="icon" href="${up}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}app.css">
${p.data ? `<script type="application/ld+json">${JSON.stringify(p.data).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<a class="skip" href="#inhalt">Zum Inhalt</a>
<nav class="nav" aria-label="Seiten"><ul>${NAV.map(([href, name], i) => `<li><a href="${up || './'}${href}"${i === section ? ` aria-current="${href === p.path ? 'page' : 'true'}"` : ''}>${name}</a></li>`).join('')}</ul></nav>
${body}
<footer class="foot">
  <p>Ein Angebot von <a href="https://balabanets.uk/de">Valerii Balabanets, Witten</a>. Kostenlos, ohne Anmeldung.</p>
  <p><a href="https://balabanets.uk/de/impressum">Impressum</a> <a href="${up}datenschutz/">Datenschutz</a> <a href="${up}lizenzen/">Lizenzen</a></p>
</footer>
${p.script ? `<script type="module" src="${up}${p.script}"></script>` : ''}
</body>
</html>
`;
}
const head = (h1: string, lead: string) => `<header class="top"><h1>${h1}</h1><div class="intro">${lead}</div></header>`;

// ---------- Fehlerlexikon ----------
/** Umsatzsteuerarten, die in Deutschland vorkommen. Nur für sie lohnt sich je Regel eine eigene Seite. */
const KINDS = ['S', 'E', 'AE', 'IC', 'O', 'G'];
type Official = { text: string; flag: string; sets: string[] };
export function officialRules(sets: Record<string, RuleSet>) {
  const out = new Map<string, Official>();
  for (const [name, set] of Object.entries(sets)) for (const a of set.patterns.flat().flatMap((r) => r.asserts)) {
    const hit = out.get(a.id) ?? { text: a.text, flag: a.flag, sets: [] };
    if (!hit.sets.includes(name)) hit.sets.push(name);
    out.set(a.id, hit);
  }
  return out;
}
/** Regeln mit eigener Seite, in lesbarer Reihenfolge */
export const listed = (rules: Map<string, Official>) => [...new Set([...explained, ...[...rules.keys()].filter((id) => new RegExp(`^BR-(${KINDS.join('|')})-\\d+$`).test(id))])].filter((id) => rules.has(id) || id === 'BR-CO-25').sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));

function rulePage(id: string, official: Official | undefined, all: string[]): Page {
  const m = meaning(id)!;
  const fields = [...new Set(m.fix.match(/BT-\d+/g) ?? [])].filter((f) => FIELDS[f]);
  const warning = official?.flag !== 'fatal';
  const at = all.indexOf(id);
  const near = all.slice(Math.max(0, at - 2), at + 3).filter((x) => x !== id);
  const book = m.duty
    ? `<p><strong>Erst klären.</strong> Betroffen ist eine Pflichtangabe nach § 14 Abs. 4 Nr. ${m.duty} UStG: ${DUTIES[m.duty]}. Ohne Berichtigung ist der Vorsteuerabzug gefährdet. ${[2, 4, 6].includes(m.duty) ? 'Bei Rechnungen bis 250 € und bei Kleinunternehmern schreibt das Gesetz weniger vor.' : ''}</p>`
    : `<p><strong>Ja, in der Regel.</strong> Der Fehler ist technisch und trifft keine Pflichtangabe nach § 14 Abs. 4 UStG. Die Datei bleibt umsatzsteuerlich eine E-Rechnung, der Vorsteuerabzug hängt nicht daran. So hat es das Bundesfinanzministerium am 15. Oktober 2026 klargestellt.</p>${/BT-10\b/.test(m.fix) ? '<p>Behörden dürfen eine Rechnung ohne Leitweg-ID trotzdem zurückweisen, für sie gelten eigene Vorschriften.</p>' : ''}`;
  return {
    path: `fehler/${id.toLowerCase()}/`,
    title: `${id}: ${m.text.replace(/\.$/, '').split('. ')[0]}`.slice(0, 110),
    description: `${m.text} Was der Fehler ${id} in einer E-Rechnung bedeutet, ob Sie trotzdem buchen dürfen und wie man ihn behebt.`,
    body: `${head(id, `<p class="lead">${esc(m.text)}</p>`)}
<main id="inhalt"><article class="text">
<h2>Darf ich die Rechnung trotzdem buchen?</h2>${book}
<h2>So behebt es der Rechnungssteller</h2><p>${esc(m.fix)}</p>
${fields.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Felder"><table class="fields"><thead><tr><th scope="col">Feld</th><th scope="col">XRechnung in UBL</th><th scope="col">ZUGFeRD und XRechnung in CII</th></tr></thead><tbody>${fields.map((f) => `<tr><th scope="row">${f}<br><span>${FIELDS[f][0]}</span></th><td><code>${esc(FIELDS[f][1]).replace(/\//g, '/<wbr>')}</code></td><td><code>${esc(FIELDS[f][2]).replace(/\//g, '/<wbr>')}</code></td></tr>`).join('')}</tbody></table></div>` : ''}
${official ? `<h2>Amtlicher Wortlaut</h2><blockquote lang="${/[äöüß]| muss | soll /.test(official.text) ? 'de' : 'en'}">${esc(official.text)}</blockquote><p class="small">${warning ? 'Amtlich nur eine Warnung. ' : ''}Regel aus: ${official.sets.some((s) => s.startsWith('en')) ? 'EN 16931, Prüfregeln der EU-Kommission, Fassung 1.3.17' : 'XRechnung 3.0, Prüfregeln der KoSIT, Fassung 2.6.0'}.</p>` : ''}
<p class="cta"><a class="btn" href="../../">Eigene Rechnung prüfen</a> <span>Die Datei bleibt auf Ihrem Rechner.</span></p>
<h2>Benachbarte Fehler</h2><ul class="plain">${near.map((x) => `<li><a href="../${x.toLowerCase()}/">${x}</a> ${esc(meaning(x)!.text)}</li>`).join('')}</ul>
</article></main>`,
  };
}
function lexicon(all: string[]): Page {
  const row = (id: string) => `<li data-find="${esc(`${id} ${meaning(id)!.text}`.toLowerCase())}"><a href="${id.toLowerCase()}/">${id}</a> <span>${esc(meaning(id)!.text)}</span></li>`;
  const [duty, tech] = [all.filter((id) => meaning(id)!.duty), all.filter((id) => !meaning(id)!.duty)];
  return {
    path: 'fehler/', title: 'Fehler in E-Rechnungen nachschlagen: BR-DE-15, BR-CO-10 und alle anderen', script: 'find.js',
    description: `${all.length} Fehlermeldungen aus XRechnung und ZUGFeRD auf Deutsch erklärt: was sie bedeuten, ob Sie trotzdem buchen dürfen und wie man sie behebt.`,
    body: `${head('Was heißt BR-CO-10?', `<p>${all.length} Fehlermeldungen aus XRechnung und ZUGFeRD, auf Deutsch erklärt.</p><p>Nicht jeder Fehler ist ein Grund, die Rechnung zurückzuschicken.</p>`)}
<main id="inhalt"><p class="find"><label for="find">Nummer oder Stichwort</label><input id="find" type="search" autocomplete="off" placeholder="BR-DE-15 oder Steuernummer"></p><p id="none" class="small" hidden>Dazu gibt es keinen Eintrag. <a href="../">Rechnung prüfen</a> und die Meldung dort lesen.</p>
<section class="group"><h2>Erst klären: eine Pflichtangabe ist betroffen</h2><p>Hier hängt der Vorsteuerabzug daran.</p><ul class="rules bad">${duty.map(row).join('')}</ul></section>
<section class="group"><h2>Meist harmlos: technische Fehler</h2><p>Die Datei bleibt eine E-Rechnung. Der Lieferant sollte es trotzdem beim nächsten Mal richtig machen.</p><ul class="rules">${tech.map(row).join('')}</ul></section></main>`,
  };
}

// ---------- Was ab 2027 gilt ----------
const SOURCES: [string, string][] = [
  ['§ 14 Umsatzsteuergesetz: Ausstellung von Rechnungen', 'https://www.gesetze-im-internet.de/ustg_1980/__14.html'], ['§ 27 Abs. 38 Umsatzsteuergesetz: Übergangsfristen', 'https://www.gesetze-im-internet.de/ustg_1980/__27.html'],
  ['§ 33 UStDV: Rechnungen über Kleinbeträge', 'https://www.gesetze-im-internet.de/ustdv_1980/__33.html'], ['§ 34a UStDV: Rechnungen von Kleinunternehmern', 'https://www.gesetze-im-internet.de/ustdv_1980/__34a.html'],
  ['IHK Köln zum Schreiben des Bundesfinanzministeriums vom 15. Oktober 2026', 'https://www.ihk.de/koeln/hauptnavigation/recht-steuern/steuern/bmf-schreiben-zur-e-rechnung-vom-15-10-2025-6774012'],
  ['Umfrage des Zentralverbands des Deutschen Handwerks, Anfang 2026', 'https://www.zdh.de/ueber-uns/fachbereich-steuern-und-finanzen/umsatzsteuer/umfrageergebnisse-e-rechnung/'],
];
const guide: Page = {
  path: 'ab-2027/', title: 'E-Rechnung ab 2027: Wer muss, wer nicht, und was in die Rechnung gehört', script: 'duty.js',
  description: 'Drei Fragen, eine Antwort: Ab wann müssen Sie E-Rechnungen schreiben? Dazu alle Pflichtangaben mit Feldnummer und was bei fehlerhaften Rechnungen gilt.',
  body: `${head('Ab wann müssen Sie E-Rechnungen schreiben?', `<p>Empfangen müssen Sie sie schon seit 2025, auch als Kleinunternehmer.</p><p class="small">Stand ${STAND}. Allgemeine Information, keine Steuerberatung.</p>`)}
<main id="inhalt">
<form class="quiz" id="quiz">
  <fieldset><legend>An wen schreiben Sie Rechnungen?</legend>${[['firm', 'Auch an Firmen in Deutschland'], ['private', 'Nur an Privatleute'], ['abroad', 'Nur an Privatleute oder Kunden im Ausland']].map(([v, t]) => `<label><input type="radio" name="to" value="${v}"> ${t}</label>`).join('')}</fieldset>
  <fieldset><legend>Sind Sie Kleinunternehmer nach § 19 UStG?</legend>${[['yes', 'Ja'], ['no', 'Nein']].map(([v, t]) => `<label><input type="radio" name="small" value="${v}"> ${t}</label>`).join('')}</fieldset>
  <fieldset><legend>Wie hoch ist Ihr Gesamtumsatz im Jahr 2026?</legend>${[['more', 'Mehr als 800.000 €'], ['less', 'Höchstens 800.000 €']].map(([v, t]) => `<label><input type="radio" name="sales" value="${v}"> ${t}</label>`).join('')}</fieldset>
  <div class="answer" id="answer" aria-live="polite"><p>Beantworten Sie die drei Fragen.</p></div>
</form>
<article class="text">
<h2>Die Fristen</h2>
<table><tbody><tr><th scope="row">Seit 1. Januar 2025</th><td>Jede Firma muss E-Rechnungen empfangen können. Ein E-Mail-Postfach genügt.</td></tr><tr><th scope="row">Bis 31. Dezember 2026</th><td>Papier und, mit Zustimmung des Kunden, PDF sind für alle noch erlaubt.</td></tr><tr><th scope="row">Ab 1. Januar 2027</th><td>Wer 2026 mehr als 800.000 € umgesetzt hat, muss an Firmen in Deutschland E-Rechnungen schreiben.</td></tr><tr><th scope="row">Ab 1. Januar 2028</th><td>Alle anderen müssen es auch.</td></tr></tbody></table>
<p>Ausgenommen bleiben Kleinunternehmer, Rechnungen bis 250 €, Fahrausweise, bestimmte steuerfreie Umsätze und Rechnungen an Privatleute.</p>
<h2>Was in jede Rechnung gehört, und in welches Feld</h2>
<p>Alle Pflichtangaben müssen in den Daten stehen. Es reicht nicht, wenn sie nur im PDF zu lesen sind. Stundenzettel und ähnliche Nachweise dürfen als Anlage in die Rechnung eingebettet werden.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Pflichtangaben"><table class="fields"><thead><tr><th scope="col">§ 14 Abs. 4 UStG</th><th scope="col">Angabe</th><th scope="col">Felder der E-Rechnung</th></tr></thead><tbody>${DUTY_FIELDS.map(([n, name, f]) => `<tr><td>Nr. ${n}</td><td>${name}</td><td>${f.map((x) => `${x} ${FIELDS[x][0]}`).join('<br>')}</td></tr>`).join('')}</tbody></table></div>
<p>Bis 250 € genügen: Name und Anschrift des Verkäufers, Datum, was geliefert wurde, Betrag und Steuersatz.</p>
<h2>Die Rechnung ist fehlerhaft. Was nun?</h2>
<table><tbody><tr><th scope="row">Formatfehler</th><td>Die Datei hält das vorgeschriebene Format nicht ein. Sie ist keine E-Rechnung. Fordern Sie eine neue an, wenn der Lieferant schon verpflichtet ist.</td></tr><tr><th scope="row">Fehler in einer Pflichtangabe</th><td>Zum Beispiel fehlt die Steuernummer, oder die Steuer ist falsch gerechnet. Die Rechnung muss berichtigt werden, sonst ist der Vorsteuerabzug gefährdet.</td></tr><tr><th scope="row">Technischer Fehler ohne Pflichtangabe</th><td>Zum Beispiel fehlt die Käuferreferenz. Die Datei bleibt eine E-Rechnung, Sie können buchen.</td></tr><tr><th scope="row">PDF und Daten sagen Verschiedenes</th><td>Für das Finanzamt zählen die Daten. Klären Sie die Abweichung, bevor Sie zahlen. Steht eine andere IBAN im PDF, kann die Rechnung gefälscht sein.</td></tr></tbody></table>
<p class="cta"><a class="btn" href="../">Rechnung prüfen</a> <span>Das Ergebnis nennt Ihnen, welcher Fall vorliegt.</span></p>
<h2>Aufbewahren</h2>
<p>Acht Jahre lang, unverändert und als Datei. Ein Ausdruck ersetzt das Original nicht. Wer mehrere ZUGFeRD-PDFs zu einer Datei zusammenfügt, verliert dabei meist die Rechnungsdaten.</p>
<h2>Quellen</h2><ul class="plain">${SOURCES.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul>
</article></main>`,
};

const privacy: Page = {
  path: 'datenschutz/', title: 'Datenschutz', description: 'Ihre Rechnungen verlassen Ihren Rechner nicht. Was beim Aufruf der Seite trotzdem anfällt.', hidden: true,
  body: `${head('Datenschutz', '<p><strong>Ihre Rechnungen verlassen Ihren Rechner nicht.</strong></p>')}<main id="inhalt"><article class="text">
<h2>Ihre Dateien</h2><p>Prüfen und Schreiben laufen vollständig in Ihrem Browser. Es gibt keinen Server, der Rechnungen annimmt. Sie können die Seite laden, die Internetverbindung trennen und danach weiterarbeiten, wenn Sie vorher ein Beispiel geöffnet haben.</p>
<h2>Was der Browser speichert</h2><p>Nur auf der Seite „Schreiben“ und nur, wenn Sie „Meine Firma merken“ ankreuzen: Dann liegen Ihre Firmendaten im Speicher dieses Browsers (localStorage). Mit „Vergessen“ sind sie gelöscht. Es gibt keine Cookies, keine Statistik und keine Werbung.</p>
<h2>Was beim Aufruf anfällt</h2><p>Wie bei jeder Website überträgt Ihr Browser die IP-Adresse, die Uhrzeit, die aufgerufene Seite und die Browserkennung. Das ist nötig, um die Seite auszuliefern und Angriffe abzuwehren (Art. 6 Abs. 1 lit. f DSGVO). Die Seite läuft über das Netz von Cloudflare, Inc. auf einem eigenen Server in Deutschland.</p>
<h2>Verantwortlich und Ihre Rechte</h2><p>Name, Anschrift und Kontakt stehen im <a href="https://balabanets.uk/de/impressum">Impressum</a>. Ihre Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch und Beschwerde und die Angaben zu Cloudflare stehen in der <a href="https://balabanets.uk/de/privacy">Datenschutzerklärung von balabanets.uk</a>, die auch hier gilt.</p>
</article></main>`,
};
const licences: Page = {
  path: 'lizenzen/', title: 'Lizenzen und Quellen', description: 'Woher die Prüfregeln stammen und welche freie Software hier arbeitet.', hidden: true,
  body: `${head('Lizenzen und Quellen', '<p>Die Prüfregeln stammen unverändert von den zuständigen Stellen. Dieses Angebot ist nicht amtlich und nicht von ihnen geprüft.</p>')}<main id="inhalt"><article class="text">
<h2>Prüfregeln</h2><ul class="plain">
<li><a href="https://github.com/ConnectingEurope/eInvoicing-EN16931">Prüfregeln zur EN 16931</a>, Europäische Kommission, Fassung 1.3.17, <a href="https://eupl.eu/1.2/de/">EUPL 1.2</a></li>
<li><a href="https://github.com/itplr-kosit/xrechnung-schematron">Prüfregeln zur XRechnung</a>, Koordinierungsstelle für IT-Standards (KoSIT), Fassung 2.6.0, <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache 2.0</a></li>
<li><a href="https://github.com/itplr-kosit/validator-configuration-xrechnung">Prüfkonfiguration zur XRechnung</a>, KoSIT, Fassung vom 31. August 2026, Apache 2.0</li>
<li>Schemadateien: UN/CEFACT Cross Industry Invoice D16B und OASIS Universal Business Language 2.1. Copyright © OASIS Open 2013. All Rights Reserved.</li></ul>
<h2>Software</h2><ul class="plain">
<li><a href="https://github.com/mozilla/pdf.js">pdf.js</a>, Mozilla, Apache 2.0</li><li><a href="https://github.com/FontoXML/fontoxpath">fontoxpath</a>, FontoXML, MIT, für genaue Dezimalrechnung angepasst</li><li><a href="https://github.com/jameslan/libxml2-wasm">libxml2-wasm</a>, MIT, mit libxml2, MIT</li>
<li><a href="https://github.com/xmldom/xmldom">xmldom</a>, MIT</li><li><a href="https://github.com/Hopding/pdf-lib">pdf-lib</a>, MIT</li><li><a href="https://github.com/kazuhikoarase/qrcode-generator">qrcode-generator</a>, MIT</li><li><a href="https://github.com/IBM/plex">IBM Plex</a>, SIL Open Font License 1.1</li></ul>
<p><a href="../lizenzen.txt">Alle Lizenztexte</a></p></article></main>`,
};
const missing: Page = { path: '404/', title: 'Seite nicht gefunden', description: 'Diese Seite gibt es nicht.', hidden: true, body: `${head('Diese Seite gibt es nicht', '<p><a href="/">Zur Rechnungsprüfung</a> oder <a href="/fehler/">Fehler nachschlagen</a></p>')}<main id="inhalt"></main>` };

export function pages(sets: Record<string, RuleSet>): Page[] {
  const rules = officialRules(sets);
  const all = listed(rules);
  return [lexicon(all), ...all.map((id) => rulePage(id, rules.get(id), all)), guide, privacy, licences, missing];
}
export const sitemap = (list: Page[]) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${list.filter((p) => !p.hidden).map((p) => `<url><loc>${HOST}/${p.path}</loc></url>`).join('')}</urlset>\n`;
