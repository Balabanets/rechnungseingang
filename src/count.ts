/**
 * Zählt Aufrufe und Handgriffe, ohne Cookies und ohne Kennung eines Besuchers. Übertragen werden nur die Adresse der Seite,
 * der Name der Website davor und der Name des Handgriffs. Nie ein Dateiname, ein Inhalt oder das Ergebnis einer Prüfung.
 */
export type Deed = 'check' | 'unread' | 'sample' | 'create' | 'save' | 'offer' | 'embed';
const OFF = 'nicht-mitzaehlen';
/** In fremden Websites wird der Speicher des Browsers auch nicht gelesen */
const framed = self !== top;
export const silent = () => { try { return !framed && localStorage.getItem(OFF) !== null; } catch { return false; } };
export const silence = (on: boolean) => { if (on) localStorage.setItem(OFF, '1'); else localStorage.removeItem(OFF); };
const send = (what: { a?: Deed; r?: string }) => { if (navigator.onLine && !silent()) navigator.sendBeacon('/z', JSON.stringify({ p: location.pathname, ...what })); };
export const count = (a: Deed) => send({ a });
/** Neu laden und Zurückblättern zählen nicht. Wer von einer anderen Seite dieser Website kommt, ist kein neuer Besuch. */
export function visit() {
  const [nav] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (nav && ['reload', 'back_forward'].includes(nav.type)) return;
  const from = document.referrer ? new URL(document.referrer).host : '';
  send(from === location.host ? {} : { r: from });
}
