// Vorschaubild für geteilte Links: node site/preview.mjs. Ergebnis liegt in public/ und wird nur bei neuem Text neu erzeugt.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const font = (n) => `data:font/woff2;base64,${fs.readFileSync(`dist/fonts/${n}.woff2`).toString('base64')}`;
const row = (k, v, wrong = '') => `<div${wrong ? ' class="wrong"' : ''}><dt>${k}</dt><dd>${v}${wrong ? `<em>im PDF: ${wrong}</em>` : ''}</dd></div>`;
const html = `<style>
@font-face { font-family: S; font-weight: 600; src: url(${font('sans-600')}); } @font-face { font-family: S; src: url(${font('sans-400')}); } @font-face { font-family: M; font-weight: 600; src: url(${font('mono-600')}); } @font-face { font-family: M; src: url(${font('mono-400')}); }
* { margin: 0; box-sizing: border-box; } body { width: 1200px; height: 630px; background: #d5dde2; color: #20303d; font: 26px/1.4 S; display: grid; grid-template-columns: 560px 1fr; overflow: hidden; }
.a { padding: 70px 0 0 64px; } h1 { font-size: 82px; line-height: 1.04; letter-spacing: -.02em; } p { margin-top: 30px; max-width: 440px; } .b { margin: 58px 0 0 40px; padding: 48px 60px; width: 760px; height: 700px; font: 25px/44px M;
background: radial-gradient(circle, #d5dde2 0 7px, #fff 8px) 0 0 / 40px 44px repeat-y, repeating-linear-gradient(#fff 0 88px, #dcefe1 0 176px); box-shadow: 0 2px 6px rgb(32 48 61 / .35); }
.b div { display: grid; grid-template-columns: 210px 1fr; } dd { margin: 0; font-weight: 600; white-space: nowrap; } .wrong dd { color: #b71f17; } em { display: block; font-style: normal; text-decoration: underline wavy 3px; text-underline-offset: 7px; }</style>
<div class="a"><h1>Stimmt diese E-Rechnung?</h1><p>XRechnung und ZUGFeRD lesen, prüfen und schreiben. Die Datei bleibt auf Ihrem Rechner.</p></div>
<dl class="b">${row('Nummer', 'TB-2026-0131')}${row('Datum', '14.12.2026')}${row('Netto', '423,30 €')}${row('Steuer', '80,43 € (19 %)')}${row('Brutto', '503,73 €')}<br>${row('IBAN', 'DE65 0000 0000 0099', 'DE40 0000 0000 0047')}</dl>`;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/vorschau.png' });
await browser.close();
