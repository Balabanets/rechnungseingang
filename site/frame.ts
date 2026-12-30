// Rahmen, den alle Seiten teilen: Kopf, Navigation, Fuß
/** Adresse der Website. Bei einem Umzug hier und in tests/online.mjs ändern. */
export const HOST = 'https://rechnung.balabanets.uk';
export const STAND = '22. Dezember 2026';
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NAV: [string, string][] = [['', 'Prüfen'], ['schreiben/', 'Schreiben'], ['fehler/', 'Fehler nachschlagen'], ['ab-2027/', 'Was ab 2027 gilt']];
const MORE: [string, string][] = [['xrechnung-oeffnen/', 'XRechnung öffnen'], ['handwerk/', 'E-Rechnung im Handwerk'], ['leitweg-id/', 'Leitweg-ID prüfen'], ['gefaelschte-rechnung/', 'Gefälschte Rechnung erkennen'], ['einbinden/', 'Auf Ihrer Website einbinden']];
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'";

export type Page = { path: string; title: string; description: string; body: string; script?: string; data?: object; hidden?: boolean; /** Ohne Kopf und Fuß, Verweise öffnen ein neues Fenster */ bare?: boolean };
export function render(p: Page) {
  const body = p.body.replace(/(§|Abs\.|Nr\.|Rn\.) (?=\d)/g, '$1\u00a0');
  const up = '../'.repeat(p.path.split('/').length - 1);
  const section = NAV.findIndex(([href]) => (href ? p.path.startsWith(href) : p.path === ''));
  const links = (list: [string, string][], at = -1) => list.map(([href, name], i) => `<li><a href="${up || './'}${href}"${i === at || href === p.path ? ` aria-current="${href === p.path ? 'page' : 'true'}"` : ''}>${name}</a></li>`).join('');
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
${p.hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${HOST}/${p.path}">
<meta property="og:url" content="${HOST}/${p.path}">`}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:image" content="${HOST}/vorschau.png">
<meta property="og:locale" content="de_DE">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#20303d">
<link rel="icon" href="${up}icon.svg" type="image/svg+xml">
<link rel="manifest" href="${up}app.webmanifest">
<link rel="stylesheet" href="${up}app.css">${p.bare ? '\n<base target="_blank">' : ''}
${p.data ? `<script type="application/ld+json">${JSON.stringify(p.data).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body${p.bare ? ' class="bare"' : ''}>
${p.bare ? body : `<a class="skip" href="#inhalt">Zum Inhalt</a>
<nav class="nav" aria-label="Seiten"><ul>${links(NAV, section)}</ul></nav>
${body}
<footer class="foot">
  <ul>${links(MORE)}</ul>
  <p>Kostenlos, ohne Anmeldung. Ein Angebot von <a href="https://balabanets.uk/de">Valerii Balabanets, Witten</a>. E-Rechnung in Ihrer Firma <a href="https://balabanets.uk/de#packages">einrichten lassen</a></p>
  <p><a href="https://balabanets.uk/de/impressum">Impressum</a> <a href="${up}datenschutz/">Datenschutz</a> <a href="${up}lizenzen/">Lizenzen</a></p>
</footer>`}
${[p.script, p.path !== '404/' && 'besuch.js'].filter(Boolean).map((s) => `<script type="module" src="${up}${s}"></script>`).join('\n')}
</body>
</html>
`;
}
export const head = (h1: string, lead: string) => `<header class="top"><h1>${h1}</h1><div class="intro">${lead}</div></header>`;
export const sources = (list: [string, string][]) => `<h2>Quellen</h2><ul class="plain">${list.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul>`;
/** Zweispaltige Tabelle: links worum es geht, rechts was gilt */
export const table = (rows: [string, string][]) => `<table><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
