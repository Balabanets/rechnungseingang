// Baut alle Seiten außer der Prüfung und dem Schreiben selbst. Aufruf aus build.mjs.
import type { RuleSet } from '../rules/compile.ts';
import { t } from '../src/lang.ts';
import { DUTIES, explained, meaning } from '../src/meaning.ts';
import { FIELDS } from './fields.ts';
import { esc, folder, head, HOST, type Lang, type Page } from './frame.ts';
import { guides } from './guides.ts';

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
    ? `<p><strong>${t('Erst klären.')}</strong> ${t('Betroffen ist eine Pflichtangabe nach § 14 Abs. 4 Nr. {n} UStG: {duty}. Ohne Berichtigung ist der Vorsteuerabzug gefährdet.', { n: m.duty, duty: t(DUTIES[m.duty]) })} ${[2, 4, 6].includes(m.duty) ? t('Bei Rechnungen bis 250 € und bei Kleinunternehmern schreibt das Gesetz weniger vor.') : ''}</p>`
    : `<p><strong>${t('Ja, in der Regel.')}</strong> ${t('Der Fehler ist technisch und trifft keine Pflichtangabe nach § 14 Abs. 4 UStG. Die Datei bleibt umsatzsteuerlich eine E-Rechnung, der Vorsteuerabzug hängt nicht daran. So hat es das Bundesfinanzministerium am 15. Oktober 2026 klargestellt.')}</p>${/BT-10\b/.test(m.fix) ? `<p>${t('Behörden dürfen eine Rechnung ohne Leitweg-ID trotzdem zurückweisen, für sie gelten eigene Vorschriften.')}</p>` : ''}`;
  return {
    path: `fehler/${id.toLowerCase()}/`,
    title: `${id}: ${m.here.replace(/\.$/, '').split('. ')[0]}`.slice(0, 110),
    description: `${m.here} ${t('Was der Fehler {id} in einer E-Rechnung bedeutet, ob Sie trotzdem buchen dürfen und wie man ihn behebt.', { id })}`,
    body: `${head(id, `<p class="lead">${esc(m.here)}</p>`)}
<main id="inhalt"><article class="text">
<h2>${t('Darf ich die Rechnung trotzdem buchen?')}</h2>${book}
<h2>${t('So behebt es der Rechnungssteller')}</h2><p>${esc(m.hereFix)}</p>
${fields.length ? `<div class="scroll" tabindex="0" role="region" aria-label="${t('Felder')}"><table class="fields"><thead><tr><th scope="col">${t('Feld')}</th><th scope="col">${t('XRechnung in UBL')}</th><th scope="col">${t('ZUGFeRD und XRechnung in CII')}</th></tr></thead><tbody>${fields.map((f) => `<tr><th scope="row">${f}<br><span>${t(FIELDS[f][0])}</span></th><td data-kind="UBL"><code>${esc(FIELDS[f][1]).replace(/\//g, '/<wbr>')}</code></td><td data-kind="CII"><code>${esc(FIELDS[f][2]).replace(/\//g, '/<wbr>')}</code></td></tr>`).join('')}</tbody></table></div>` : ''}
${official ? `<h2>${t('Amtlicher Wortlaut')}</h2><blockquote lang="${/[äöüß]| muss | soll /.test(official.text) ? 'de' : 'en'}">${esc(official.text)}</blockquote><p class="small">${warning ? `${t('Amtlich nur eine Warnung.')} ` : ''}${official.sets.some((s) => s.startsWith('en')) ? t('Regel aus: EN 16931, Prüfregeln der EU-Kommission, Fassung 1.3.17.') : t('Regel aus: XRechnung 3.0, Prüfregeln der KoSIT, Fassung 2.6.0.')}</p>` : ''}
<p class="cta"><a class="btn" href="../../">${t('Eigene Rechnung prüfen')}</a> <span>${t('Die Datei bleibt auf Ihrem Rechner.')}</span></p>
<h2>${t('Benachbarte Fehler')}</h2><ul class="plain">${near.map((x) => `<li><a href="../${x.toLowerCase()}/">${x}</a> ${esc(meaning(x)!.here)}</li>`).join('')}</ul>
</article></main>`,
  };
}
function lexicon(all: string[]): Page {
  const row = (id: string) => `<li data-find="${esc(`${id} ${meaning(id)!.here}`.toLowerCase())}"><a href="${id.toLowerCase()}/">${id}</a> <span>${esc(meaning(id)!.here)}</span></li>`;
  const [duty, tech] = [all.filter((id) => meaning(id)!.duty), all.filter((id) => !meaning(id)!.duty)];
  return {
    path: 'fehler/', title: t('Fehler in E-Rechnungen nachschlagen: BR-DE-15, BR-CO-10 und alle anderen'), script: 'find.js',
    description: t('{n} Fehlermeldungen aus XRechnung und ZUGFeRD auf Deutsch erklärt: was sie bedeuten, ob Sie trotzdem buchen dürfen und wie man sie behebt.', { n: all.length }),
    body: `${head(t('Was heißt BR-CO-10?'), `<p>${t('{n} Fehlermeldungen aus XRechnung und ZUGFeRD, auf Deutsch erklärt.', { n: all.length })}</p><p>${t('Nicht jeder Fehler ist ein Grund, die Rechnung zurückzuschicken.')}</p>`)}
<main id="inhalt"><p class="find"><label for="find">${t('Nummer oder Stichwort')}</label><input id="find" type="search" autocomplete="off" placeholder="${t('BR-DE-15 oder Steuernummer')}"></p><p id="none" class="small" hidden>${t('Dazu gibt es keinen Eintrag. {link} und die Meldung dort lesen.', { link: `<a href="../">${t('Rechnung prüfen')}</a>` })}</p>
<section class="group"><h2>${t('Erst klären: eine Pflichtangabe ist betroffen')}</h2><p>${t('Hier hängt der Vorsteuerabzug daran.')}</p><ul class="rules bad">${duty.map(row).join('')}</ul></section>
<section class="group"><h2>${t('Meist harmlos: technische Fehler')}</h2><p>${t('Die Datei bleibt eine E-Rechnung. Der Lieferant sollte es trotzdem beim nächsten Mal richtig machen.')}</p><ul class="rules">${tech.map(row).join('')}</ul></section></main>`,
  };
}

const privacy: Page = {
  path: 'datenschutz/', title: 'Datenschutz', description: 'Ihre Rechnungen verlassen Ihren Rechner nicht. Was beim Aufruf der Seite trotzdem anfällt.', hidden: true,
  body: `${head('Datenschutz', '<p><strong>Ihre Rechnungen verlassen Ihren Rechner nicht.</strong></p>')}<main id="inhalt"><article class="text">
<h2>Ihre Dateien</h2><p>Prüfen und Schreiben laufen vollständig in Ihrem Browser. Es gibt keinen Server, der Rechnungen annimmt. Sie können das nachprüfen: Legen Sie die Seite für die Nutzung ohne Internet ab, trennen Sie die Verbindung und arbeiten Sie weiter.</p>
<h2>Was der Browser speichert</h2><p>Von allein nichts. Drei Dinge können Sie selbst einschalten (§ 25 Abs. 2 Nr. 2 TDDDG):</p><ul class="dots"><li>„Meine Firma in diesem Browser merken“ legt Ihre Firmendaten im Speicher dieses Browsers ab (localStorage). Nehmen Sie das Häkchen weg, sind sie gelöscht.</li><li>„Merkbuch einschalten“ legt zu jeder geprüften Rechnung an derselben Stelle ab: Lieferant, Umsatzsteuer-ID oder Steuernummer, IBAN, Nummer, Datum, Betrag, Dateiname, Prüfsumme und die Domain der E-Mail. Die Rechnung selbst nicht. „Vergessen“ löscht einen Lieferanten, „Ausschalten und alles löschen“ das ganze Merkbuch. Wer denselben Browser benutzt, kann es sehen.</li><li>„Seite für die Nutzung ohne Internet ablegen“ speichert die Programmdateien dieser Website, aber keine Rechnungen. Derselbe Knopf löscht sie wieder.</li></ul><p>Es gibt keine Cookies und keine Werbung.</p>
<h2>Was gezählt wird</h2><p>Wie viele Aufrufe es am Tag gibt, von welcher Website sie kommen, ob es ein Telefon oder ein Computer war und welche Werkzeuge benutzt wurden, zum Beispiel „Rechnung geprüft“. Gespeichert werden nur Summen je Tag, auf dem eigenen Server und ohne IP-Adresse. Es gibt keine Kennung, mit der sich ein Besucher wiedererkennen ließe. Namen, Inhalte und Prüfergebnisse Ihrer Dateien werden dabei nicht übertragen, nur ob sich eine Datei lesen ließ. Das dient dazu, die Seite zu verbessern (Art. 6 Abs. 1 lit. f DSGVO).</p><p><button type="button" class="btn quiet" id="uncount" hidden></button></p><p class="small">Der Knopf legt in diesem Browser einen Vermerk ab (localStorage), damit er nicht mehr gezählt wird.</p>
<h2>Was beim Aufruf anfällt</h2><p>Wie bei jeder Website überträgt Ihr Browser die IP-Adresse, die Uhrzeit, die aufgerufene Seite und die Browserkennung. Das ist nötig, um die Seite auszuliefern und Angriffe abzuwehren (Art. 6 Abs. 1 lit. f DSGVO). Die Seite läuft über das Netz von Cloudflare, Inc. auf einem eigenen Server in Deutschland.</p>
<h2>Verantwortlich und Ihre Rechte</h2><p>Name, Anschrift und Kontakt stehen im <a href="https://balabanets.uk/de/impressum">Impressum</a>. Ihre Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Widerspruch und Beschwerde und die Angaben zu Cloudflare stehen in der <a href="https://balabanets.uk/de/privacy">Datenschutzerklärung von balabanets.uk</a>, die auch hier gilt.</p>
</article></main>`,
};
const licences: Page = {
  path: 'lizenzen/', title: 'Lizenzen und Quellen', description: 'Woher die Prüfregeln stammen und welche freie Software hier arbeitet.', hidden: true, german: true,
  body: `${head('Lizenzen und Quellen', '<p>Die Prüfregeln stammen unverändert von den zuständigen Stellen. Dieses Angebot ist nicht amtlich und nicht von ihnen geprüft.</p>')}<main id="inhalt"><article class="text">
<h2>Prüfregeln</h2><ul class="plain">
<li><a href="https://github.com/ConnectingEurope/eInvoicing-EN16931">Prüfregeln zur EN 16931</a>, Europäische Kommission, Fassung 1.3.17, <a href="https://eupl.eu/1.2/de/">EUPL 1.2</a></li>
<li><a href="https://github.com/itplr-kosit/xrechnung-schematron">Prüfregeln zur XRechnung</a>, Koordinierungsstelle für IT-Standards (KoSIT), Fassung 2.6.0, <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache 2.0</a></li>
<li><a href="https://github.com/itplr-kosit/validator-configuration-xrechnung">Prüfkonfiguration zur XRechnung</a>, KoSIT, Fassung vom 31. August 2026, Apache 2.0</li>
<li>Schemadateien: UN/CEFACT Cross Industry Invoice D16B und OASIS Universal Business Language 2.1. Copyright © OASIS Open 2013. All Rights Reserved.</li></ul>
<h2>Software</h2><ul class="plain">
<li><a href="https://github.com/mozilla/pdf.js">pdf.js</a>, Mozilla, Apache 2.0</li><li><a href="https://github.com/FontoXML/fontoxpath">fontoxpath</a>, FontoXML, MIT, für genaue Dezimalrechnung angepasst</li><li><a href="https://github.com/jameslan/libxml2-wasm">libxml2-wasm</a>, MIT, mit libxml2, MIT</li>
<li><a href="https://github.com/xmldom/xmldom">xmldom</a>, MIT</li><li><a href="https://github.com/Hopding/pdf-lib">pdf-lib</a>, MIT</li><li><a href="https://github.com/kazuhikoarase/qrcode-generator">qrcode-generator</a>, MIT</li><li><a href="https://github.com/postalsys/postal-mime">postal-mime</a>, MIT-0</li><li><a href="https://github.com/101arrowz/fflate">fflate</a>, MIT</li><li><a href="https://github.com/SheetJS/js-cfb">js-cfb</a>, SheetJS, Apache 2.0</li><li><a href="https://github.com/IBM/plex">IBM Plex</a>, SIL Open Font License 1.1</li></ul>
<p><a href="../lizenzen.txt">Alle Lizenztexte</a></p></article></main>`,
};
const missing: Page = { path: '404/', title: 'Seite nicht gefunden', description: 'Diese Seite gibt es nicht.', hidden: true, german: true, body: `${head('Diese Seite gibt es nicht', '<p><a href="/">Zur Rechnungsprüfung</a> oder <a href="/fehler/">Fehler nachschlagen</a></p>')}<main id="inhalt"></main>` };

/** Sind schon in der Sprache geschrieben, deren Texte gerade gelten. Alle anderen Seiten übersetzt `localise`. */
export const spoken = (p: Page) => p.path.startsWith('fehler/');
export function pages(sets: Record<string, RuleSet>): Page[] {
  const rules = officialRules(sets);
  const all = listed(rules);
  return [lexicon(all), ...all.map((id) => rulePage(id, rules.get(id), all)), ...guides, privacy, licences, missing];
}
export const sitemap = (list: [Page, Lang][]) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${list.filter(([p]) => !p.hidden).map(([p, lang]) => `<url><loc>${HOST}/${folder(lang)}${p.path}</loc></url>`).join('')}</urlset>\n`;
