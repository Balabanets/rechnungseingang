// Was die Zählung überträgt und was nicht: node tests/count.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { base, close, counted, outside, problems, visit } from './browser.mjs';

const until = async (n) => { for (let i = 0; counted.length < n && i < 100; i++) await new Promise((ok) => setTimeout(ok, 50)); return counted.slice(); };
try {
  const p = await visit(1200, 900);
  assert.deepEqual(await until(1), [{ p: '/', r: '' }]);
  await p.reload();
  await p.getByRole('link', { name: 'Schreiben', exact: true }).click();
  await p.getByRole('heading', { name: 'E-Rechnung schreiben' }).waitFor();
  assert.deepEqual((await until(2)).slice(1), [{ p: '/schreiben/' }], 'Neu laden zählt nicht, die nächste Seite ohne Herkunft');
  await p.goto(base);
  await p.getByRole('button', { name: 'eine richtige' }).click();
  await p.locator('#verdict').waitFor();
  await p.locator('#files').setInputFiles({ name: 'Geheim GmbH.pdf', mimeType: 'application/pdf', buffer: fs.readFileSync('dist/beispiele/in-ordnung.pdf') });
  await p.locator('.book tr', { hasText: 'Teilehandel Brandt' }).waitFor();
  await p.locator('#files').setInputFiles({ name: 'Foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  await p.locator('.book tr', { hasText: 'Foto.jpg' }).waitFor();
  await Promise.all([p.waitForEvent('download'), p.locator('#csv').click()]);
  assert.deepEqual((await until(7)).slice(3), ['sample', 'check', 'unread', 'save'].map((a) => ({ p: '/', a })), 'kein Dateiname, kein Ergebnis');
  await p.goto(`${base}datenschutz/`);
  await until(8);
  await p.getByRole('button', { name: 'In diesem Browser nicht mitzählen' }).click();
  await p.goto(base);
  await p.getByRole('button', { name: 'eine richtige' }).click();
  await p.locator('#verdict').waitFor();
  await p.waitForTimeout(300);
  assert.equal(counted.length, 8, 'abgeschaltet');
  assert.deepEqual([outside, problems, await p.context().cookies()], [[], [], []]);
  console.log('✓ Zählung: nur Seite, Herkunft und Handgriff, lässt sich abschalten');
} finally {
  await close();
}
