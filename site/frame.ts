// Rahmen, den alle Seiten teilen: Kopf, Navigation, Fuß
import { HOST, SITE } from '../src/host.ts';
import { offerUrl } from '../src/offer.ts';
import { t } from '../src/lang.ts';
import { phrase, translate } from './translate.ts';

/** Adresse der Website. Bei einem Umzug hier und in tests/online.mjs ändern. */
export { HOST, SITE };
export const STAND = '22. Dezember 2026';
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const NAV: [string, string][] = [['', 'Prüfen'], ['schreiben/', 'Schreiben'], ['fehler/', 'Fehler nachschlagen'], ['ab-2027/', 'Was ab 2027 gilt']];
export const MORE: [string, string][] = [['xrechnung-oeffnen/', 'XRechnung öffnen'], ['handwerk/', 'E-Rechnung im Handwerk'], ['leitweg-id/', 'Leitweg-ID prüfen'], ['gefaelschte-rechnung/', 'Gefälschte Rechnung erkennen'], ['einbinden/', 'Auf Ihrer Website einbinden']];
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'";

export type Page = {
  /** Adresse ohne Sprache, zum Beispiel `schreiben/` */
  path: string; title: string; description: string; body: string; script?: string; data?: object; hidden?: boolean;
  /** Ohne Kopf und Fuß, Verweise öffnen ein neues Fenster */
  bare?: boolean;
  /** Gibt es nur auf Deutsch */
  german?: boolean;
};
export type Lang = 'de' | 'en' | 'ru';
export const LANGS: Record<Lang, { name: string; locale: string }> = { de: { name: 'Deutsch', locale: 'de_DE' }, en: { name: 'English', locale: 'en_GB' }, ru: { name: 'Русский', locale: 'ru_RU' } };
export const folder = (lang: Lang) => (lang === 'de' ? '' : `${lang}/`);
const address = (p: Page, lang: Lang) => `${HOST}/${folder(lang)}${p.path}`;
/** Die übrigen Seiten rechnen mit Verweisen, die in jedem Sprachordner gleich sind. Nur Dateien wie `app.css` liegen einmal im Stamm. */
export function render(p: Page, lang: Lang = 'de', version = '') {
  const body = p.body.replace(/(§|Abs\.|Nr\.|Rn\.|№) (?=\d)/g, '$1\u00a0');
  const depth = p.path.split('/').length - 1;
  const [home, up] = ['../'.repeat(depth) || './', '../'.repeat(depth + (lang === 'de' ? 0 : 1))];
  const section = NAV.findIndex(([href]) => (href ? p.path.startsWith(href) : p.path === ''));
  const links = (list: [string, string][], at = -1) => list.map(([href, name], i) => `<li><a href="${home}${href}"${i === at || href === p.path ? ` aria-current="${href === p.path ? 'page' : 'true'}"` : ''}>${t(name)}</a></li>`).join('');
  const all = p.german ? [] : (Object.keys(LANGS) as Lang[]);
  const languages = all.length ? `<ul class="langs" aria-label="${t('Sprache')}">${all.map((l) => `<li><a href="${up || './'}${folder(l)}${p.path}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="true"' : ''}>${LANGS[l].name}</a></li>`).join('')}</ul>` : '';
  const owner = `https://balabanets.uk/${lang}`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
${p.hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${address(p, lang)}">${all.map((l) => `\n<link rel="alternate" hreflang="${l}" href="${address(p, l)}">`).join('')}
<meta property="og:url" content="${address(p, lang)}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:image" content="${HOST}/vorschau.png">
<meta property="og:locale" content="${LANGS[lang].locale}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#20303d">
<link rel="icon" href="${up}icon.svg" type="image/svg+xml">
<link rel="manifest" href="${up}app.webmanifest">
<link rel="stylesheet" href="${up}app.css?v=${version}">${p.bare ? '\n<base target="_blank">' : ''}
${p.data ? `<script type="application/ld+json">${JSON.stringify(p.data).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body${p.bare ? ' class="bare"' : ''}>
${p.bare ? body : `<a class="skip" href="#inhalt">${t('Zum Inhalt')}</a>
<nav class="nav" aria-label="${t('Seiten')}"><ul>${links(NAV, section)}</ul>${languages}</nav>
${body}
<footer class="foot">
  <ul>${links(MORE.filter(([href]) => lang === 'de' || href !== 'einbinden/'))}</ul>
  <p>${t('Kostenlos, ohne Anmeldung. Ein Angebot von {name}. E-Rechnung in Ihrer Firma {link}', { name: `<a href="${owner}">Valerii Balabanets, Witten</a>`, link: `<a href="${offerUrl(lang)}">${t('einrichten lassen')}</a>` })}</p>
  <p><a href="https://balabanets.uk/${lang}/impressum">${t('Impressum')}</a> <a href="${home}datenschutz/">${t('Datenschutz')}</a> <a href="${up}lizenzen/">${t('Lizenzen')}</a></p>
</footer>`}
${lang === 'de' ? '' : `<script defer src="${up}texte-${lang}.js?v=${version}"></script>\n`}${[p.script, p.path !== '404/' && 'besuch.js'].filter(Boolean).map((s) => `<script type="module" src="${up}${s}?v=${version}"></script>`).join('\n')}
</body>
</html>
`;
}
/** Seite in einer anderen Sprache. Vorher legt build.mjs deren Texte an. */
export function localise(p: Page, lang: Lang): Page {
  const data = (x: object): object => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'inLanguage' ? lang : k === 'url' && typeof v === 'string' && v.startsWith(HOST) ? v.replace(HOST, `${HOST}/${lang}`) : ['name', 'description'].includes(k) && v !== 'Balabanets KI & Solution' ? phrase(v as string) : v]));
  return { ...p, title: phrase(p.title), description: phrase(p.description), body: translate(p.body), ...(p.data && { data: data(p.data) }) };
}
export const head = (h1: string, lead: string) => `<header class="top"><h1>${h1}</h1><div class="intro">${lead}</div></header>`;
export const sources = (list: [string, string][]) => `<h2>Quellen</h2><ul class="plain">${list.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul>`;
/** Zweispaltige Tabelle: links worum es geht, rechts was gilt */
export const table = (rows: [string, string][]) => `<table><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
