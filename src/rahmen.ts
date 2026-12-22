/** Prüfung zum Einbinden: meldet der umgebenden Seite nur, wie hoch der Rahmen sein muss */
import './app.ts';

new ResizeObserver(() => parent.postMessage({ hoehe: document.body.offsetHeight }, '*')).observe(document.body);
