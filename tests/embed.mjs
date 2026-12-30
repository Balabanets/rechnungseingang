// Die Prüfung in einer fremden Website, mit genau dem Code, den die Seite „Einbinden“ anbietet: node tests/embed.mjs
import { HOST } from '../src/host.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { base, close, outside, problems, visit } from './browser.mjs';

const text = (id) => fs.readFileSync('dist/einbinden/index.html', 'utf8').match(new RegExp(`id="${id}">([^]*?)</pre>`))[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const code = text('code-frame').replaceAll(HOST, base.slice(0, -1));
const foreign = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><html lang="de"><title>Kanzlei</title><h1>Kanzlei Beispiel</h1>${code}</html>`)).listen(0, '127.0.0.1');
await new Promise((ok) => foreign.on('listening', ok));
try {
  // Auf der Hauptseite ist ein Merkbuch eingeschaltet. Der Rahmen darf davon nichts wissen.
  const p = await visit(1200, 900);
  const book = '{"bills":[],"sure":[]}';
  await p.evaluate((x) => localStorage.setItem('rechnung-merkbuch', x), book);
  const at = `http://127.0.0.1:${foreign.address().port}/`;
  await p.goto(at);
  const f = p.frameLocator('#e-rechnung');
  const height = () => p.locator('#e-rechnung').evaluate((x) => x.offsetHeight);
  await f.getByRole('button', { name: 'eine mit harmlosem Fehler' }).click();
  await f.getByRole('heading', { name: 'Kurz ansehen, dann buchen' }).waitFor();
  await p.waitForFunction(() => document.querySelector('#e-rechnung').offsetHeight > 900);
  const tall = await height();
  assert.ok(await p.frames()[1].evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'der Rahmen braucht keine eigene Bildlaufleiste');
  assert.equal(await f.locator('#memory').count(), 0);
  // Je nach Browser sieht der Rahmen den Speicher der Hauptseite. Er darf ihn nicht anrühren.
  await f.locator('#files').setInputFiles({ name: 'eigene.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync('dist/beispiele/in-ordnung.pdf') });
  await f.locator('.book tr', { hasText: 'Teilehandel Brandt' }).waitFor();
  assert.ok([book, null].includes(await p.frames()[1].evaluate(() => { try { return localStorage.getItem('rechnung-merkbuch'); } catch { return null; } })), 'im Rahmen wird nichts gespeichert');
  await f.getByRole('button', { name: 'eine mit harmlosem Fehler' }).click();
  await f.getByRole('heading', { name: 'Kurz ansehen, dann buchen' }).waitFor();
  await f.getByRole('button', { name: 'Nachricht kopieren' }).click();
  await f.getByText(/^(Kopiert|Markiert, jetzt mit Strg\+C kopieren)$/).waitFor();
  const [tab] = await Promise.all([p.context().waitForEvent('page'), f.getByRole('link', { name: 'BR-DE-15' }).click()]);
  await tab.waitForLoadState();
  assert.equal(tab.url(), `${base}fehler/br-de-15/`, 'Verweise öffnen ein neues Fenster');
  await p.screenshot({ path: 'shots/eingebunden.png', fullPage: true });
  assert.deepEqual(outside.filter((x) => !x.startsWith(at)), []);
  // Kopieren und Vorschau auf der Seite selbst
  const q = await visit(1200, 900, {}, 'einbinden/');
  await q.getByRole('button', { name: 'Code kopieren' }).first().click();
  assert.equal((await q.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'), text('code-frame'));
  await q.frameLocator('.preview').getByRole('button', { name: 'eine richtige' }).click();
  await q.frameLocator('.preview').getByRole('heading', { name: 'In Ordnung' }).waitFor();
  await q.waitForFunction(() => document.querySelector('.preview').offsetHeight > 900);
  console.log(`✓ Einbinden: fremde Website, Höhe ${tall} px, nichts gespeichert, Verweise im neuen Fenster`);
} finally {
  await close();
  foreign.close();
}
console.log(problems.join('\n') || 'Keine Auffälligkeiten.');
