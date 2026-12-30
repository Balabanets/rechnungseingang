// Hält die Seite für die Nutzung ohne Internet bereit. Läuft nur, wenn jemand das auf der Seite einschaltet.
// Kennung und Dateiliste setzt build.mjs ein. Mit Internet kommt immer die neueste Fassung vom Server.
const CACHE = 'rechnung-VERSION';
const LIST = FILES;
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(LIST.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Hat der Besucher die abgelegte Seite gelöscht, während noch etwas lud, darf sie nicht wieder entstehen
const store = async (request, answer) => { if (await caches.has(CACHE)) await (await caches.open(CACHE)).put(request, answer); };
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.status === 200) { const copy = r.clone(); e.waitUntil(store(e.request, copy)); }
    return r;
  }, async (error) => { const kept = (await caches.match(e.request)) ?? (await caches.match(e.request, { ignoreSearch: true })); if (kept) return kept; throw error; }));
});
