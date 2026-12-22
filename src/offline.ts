/** Auf Wunsch legt der Browser die Seite bei sich ab. Dann laufen Prüfen und Schreiben auch ohne Internet. */
export async function offline() {
  const button = document.querySelector<HTMLButtonElement>('#offline');
  if (!button || !('serviceWorker' in navigator)) return;
  const say = document.querySelector('#offline-state')!;
  const scope = new URL('.', import.meta.url).href;
  let kept = await navigator.serviceWorker.getRegistration(scope).catch(() => undefined);
  const name = () => { button.textContent = kept ? 'Abgelegte Seite wieder löschen' : 'Seite für die Nutzung ohne Internet ablegen'; button.hidden = false; };
  name();
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (kept) {
        await kept.unregister();
        for (const k of await caches.keys()) await caches.delete(k);
        kept = undefined;
        say.textContent = 'Gelöscht.';
      } else {
        say.textContent = 'Wird abgelegt';
        const reg = await navigator.serviceWorker.register(new URL('sw.js', import.meta.url));
        const worker = reg.installing ?? reg.waiting ?? reg.active!;
        await new Promise<void>((ok, no) => {
          const look = () => { if (worker.state === 'activated') ok(); if (worker.state === 'redundant') no(new Error('Installation abgebrochen')); };
          worker.addEventListener('statechange', look);
          look();
        });
        kept = reg;
        say.textContent = 'Fertig. Prüfen und Schreiben gehen jetzt auch ohne Internet.';
      }
    } catch (e) {
      console.warn(e);
      say.textContent = 'Das hat nicht geklappt. Vielleicht ist zu wenig Speicher frei.';
    }
    button.disabled = false;
    name();
  });
}
