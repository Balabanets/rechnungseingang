// Prüft Englisch und Russisch: nichts Deutsches übrig, gleiche Rechnung und Tabelle wie auf den deutschen Seiten
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { iban } from '../samples.ts';
import { base, close, look, outside, problems, visit } from './browser.mjs';

/** Text eines PDFs. Die Dateien selbst unterscheiden sich durch ihre Kennung. */
const words = async (pdf) => { const d = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise; let s = ''; for (let i = 1; i <= d.numPages; i++) s += (await (await d.getPage(i)).getTextContent()).items.map((x) => x.str).join(' '); assert.ok(s.length > 500); return s; };
/** Sichtbarer Text und Beschriftungen, die in dieser Sprache keinen passenden Buchstaben enthalten */
const german = /[äöüß]|\b(der|die|das|und|nicht|ist|oder|eine?|mit|fehlt|Rechnung|Betrag|Datum|Sie|Ihre?)\b/;
const odd = (p, lang) => p.evaluate(([l, re]) => {
  const out = [];
  const add = (s, el) => {
    s = s.replace(/\s+/g, ' ').trim();
    // Deutsch bleiben: ausgezeichnete Stellen, Firmennamen und Inhalte der Rechnung
    if (!s || !/\p{L}{3}/u.test(s) || el.closest('[lang]:not(html), script, style, code, pre, .langs, dd, td, .file, b')) return;
    const own = s.replace(/[„“][^“”]*[“”]|\([^)]*\)/g, '');
    if (l === 'ru' ? !/[а-яё]/i.test(s) : new RegExp(re).test(own)) out.push(`${el.tagName.toLowerCase()}: ${s.slice(0, 120)}`);
  };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) if (w.currentNode.parentElement.checkVisibility()) add(w.currentNode.data, w.currentNode.parentElement);
  for (const el of document.querySelectorAll('[aria-label], [placeholder], [title]')) for (const a of ['aria-label', 'placeholder', 'title']) add(el.getAttribute(a) ?? '', el);
  return [...new Set(out)];
}, [lang, german.source]);
const FINE = /Baden-Württemberg$|, [A-Z]{0,2}-?[\d/-]+,$|Stadt Musterstadt,$|elster\.de$|XRechnung$|ZUGFeRD|Leitweg-ID$|^\w+: (IBAN|E-Mail|UBL|CII|Kleinunternehmer|Impressum|Valerii Balabanets, Witten|Schema|Peppol|SHA-256|EN 16931.*|BR-.*|§.*|PEPPOL.*|UBL.*|CVD.*)$/;
const report = [];
const scan = async (p, lang, where) => report.push(...(await odd(p, lang)).filter((x) => !FINE.test(x)).map((x) => `${lang} ${where} | ${x}`));
const save = async (p, button) => { const [d] = await Promise.all([p.waitForEvent('download'), button.click()]); return fs.readFileSync(await d.path()); };
try {
  const tables = {}, invoices = {}, reports = {};
  await Promise.all(['de', 'en', 'ru'].map(async (lang) => {
    const at = lang === 'de' ? '' : `${lang}/`;
    // Mit der Sicherheitsregel der Seite, wie im Betrieb, und überall zur selben Zeit
    const p = await visit(1280, 900, { bypassCSP: false }, 'lizenzen/');
    await p.clock.setFixedTime(new Date('2027-01-20T09:00:00Z'));
    await p.goto(base + at);
    p.setDefaultTimeout(9000);
    if (lang !== 'de') await scan(p, lang, 'Prüfen');
    for (const s of await p.locator('[data-sample]').evaluateAll((l) => l.map((x) => x.dataset.sample))) {
      await p.evaluate(() => document.querySelector('#view').replaceChildren());
      await p.locator(`[data-sample="${s}"]`).click();
      await p.locator('#view .verdict').waitFor();
      await p.waitForFunction(() => !document.querySelector('#progress').textContent);
      if (await p.locator('#keep-on').isVisible()) await p.locator('#keep-on').click();
      if (lang !== 'de') await scan(p, lang, s);
      if (lang !== 'de' && s === 'abgefangen.eml') await look(p, `${lang}-abgefangen`);
    }
    tables[lang] = (await save(p, p.locator('#book button').nth(1))).toString('utf8');
    reports[lang] = await save(p, p.locator('#book button').nth(2));
    if (lang !== 'de') await look(p, `${lang}-liste`);
    // Eine Rechnung an eine Behörde
    const w = await visit(1280, 900, { bypassCSP: false }, 'lizenzen/');
    w.setDefaultTimeout(9000);
    await w.clock.setFixedTime(new Date('2027-01-20T09:00:00Z'));
    await w.goto(`${base}${at}schreiben/`);
    await w.locator('#create').click();
    await w.locator('.f em').first().waitFor();
    if (lang !== 'de') { await scan(w, lang, 'Schreiben, leer'); await look(w, `${lang}-schreiben`); }
    await w.locator('[name="format"][value="xrechnung"]').check();
    const values = { 'seller.name': 'Werkstatt Kolbe', 'seller.street': 'Beispielweg 27', 'seller.zip': '12345', 'seller.city': 'Musterstadt', 'seller.taxNo': '123/4567/8901', 'seller.iban': iban('4711001234'), 'seller.person': 'Jana Kolbe', 'seller.phone': '+49 123 456', 'seller.mail': 'a@b.example', 'buyer.name': 'Stadt Musterstadt', 'buyer.street': 'Rathausplatz 1', 'buyer.zip': '12345', 'buyer.city': 'Musterstadt', 'buyer.ref': '04011000-1234512345-06', number: '2027-001', from: '2027-01-15' };
    for (const [k, v] of Object.entries(values)) await w.locator(`[name="${k}"]`).fill(v);
    const item = w.locator('#items li').first();
    await item.locator('textarea, input').first().fill('Inspektion');
    await item.locator('input').last().fill('199');
    await w.locator('#create').click();
    await w.locator('#done h2').first().waitFor().catch(async () => assert.fail(`${lang}: ${await w.locator('#missing').textContent()} ${await w.locator('.f em').allTextContents()} ${await w.locator('#done').textContent()}`));
    if (lang !== 'de') { await scan(w, lang, 'Schreiben, fertig'); await look(w, `${lang}-fertig`); }
    invoices[lang] = (await save(w, w.locator('#done button').first())).toString('utf8');
  }));
  for (const lang of ['en', 'ru']) {
    assert.equal(tables[lang], tables.de, `${lang}: Tabelle bleibt deutsch`);
    assert.equal(invoices[lang], invoices.de, `${lang}: gleiche Rechnung`);
    assert.equal(await words(reports[lang]), await words(reports.de), `${lang}: Bericht bleibt deutsch`);
  }
  // ---------- Übrige Seiten ----------
  await Promise.all(['en', 'ru'].map(async (lang) => {
    const p = await visit(375, 780, { isMobile: true, hasTouch: true }, `${lang}/`);
    for (const at of ['', 'schreiben/', 'fehler/', 'fehler/br-de-15/', 'fehler/br-co-10/', 'ab-2027/', 'handwerk/', 'xrechnung-oeffnen/', 'leitweg-id/', 'gefaelschte-rechnung/', 'datenschutz/']) {
      await p.goto(`${base}${lang}/${at}`);
      assert.equal(await p.locator('html').getAttribute('lang'), lang);
      await scan(p, lang, at || 'Start');
      await look(p, `${lang}-${at.replaceAll('/', '-') || 'start-'}375`);
    }
  }));
} finally { await close(); }
const found = [...new Set([...report, ...problems, ...outside])];
console.log(found.join('\n') || '✓ Englisch und Russisch: nichts Deutsches übrig, Rechnung, Tabelle und Bericht bleiben gleich');
if (found.length) process.exitCode = 1;
