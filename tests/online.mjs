// Prüft die veröffentlichte Seite von außen: node tests/online.mjs [Adresse]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { HOST } from '../src/host.ts';

const base = `${(process.argv[2] ?? HOST).replace(/\/$/, '')}/`;
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
page.on('pageerror', (e) => problems.push(e.message));
page.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) problems.push(`fremde Adresse: ${r.url()}`); });
try {
  const start = Date.now();
  await page.goto(base);
  for (const [name, verdict] of [['eine richtige', 'In Ordnung'], ['eine gefälschte', 'Erst klären, dann bezahlen'], ['eine abgefangene E-Mail', 'Erst klären, dann bezahlen'], ['eine falsch gerechnete', 'Erst klären, dann bezahlen'], ['eine mit harmlosem Fehler', 'Kurz ansehen, dann buchen'], ['eine mit Anlage und Skonto', 'In Ordnung'], ['eine, die nicht als E-Rechnung zählt', 'Keine E-Rechnung']]) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.waitForFunction((n) => document.querySelectorAll('.book tbody tr').length === n && !document.body.classList.contains('busy'), (await page.locator('.book tbody tr').count()) + 1);
    assert.equal(await page.locator('#verdict').textContent(), verdict, name);
    if (name === 'eine richtige') console.log(`Erstes Ergebnis nach ${((Date.now() - start) / 1000).toFixed(1)} s`);
  }
  const [report] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Prüfbericht für alle' }).click()]);
  assert.ok(fs.statSync(await report.path()).size > 20_000);
  await page.getByRole('button', { name: 'ohne Internet ablegen' }).click();
  await page.getByText('Fertig. Prüfen und Schreiben gehen jetzt auch ohne Internet.').waitFor({ timeout: 90_000 });
  await context.setOffline(true);
  await page.goto(`${base}schreiben/`);
  await page.getByRole('heading', { name: 'E-Rechnung schreiben' }).waitFor();
  await context.setOffline(false);
  assert.deepEqual(await context.cookies(), []);
  assert.deepEqual(problems, []);
  console.log(`✓ ${base} arbeitet, keine Cookies, keine fremden Adressen`);
} finally {
  await browser.close();
}
