// Einzelne Seiten ansehen, am Schreibtisch und am Telefon: node tests/page.mjs gefaelschte-rechnung/ [weitere Pfade]. Vorher bauen.
import { close, look, outside, problems, visit } from './browser.mjs';

try {
  for (const at of process.argv.slice(2)) for (const [size, o] of [[[1280, 900], {}], [[360, 740], { isMobile: true, hasTouch: true }]]) {
    const p = await visit(...size, o, at);
    await p.waitForTimeout(300);
    await look(p, `seite-${at.replace(/\W+/g, '-').replace(/-$/, '') || 'start'}-${size[0]}`);
    await p.context().close();
  }
} finally {
  await close();
}
console.log([...problems, ...outside].join('\n') || 'Keine Auffälligkeiten.');
