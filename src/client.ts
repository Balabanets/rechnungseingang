import { asset } from './asset.ts';
import type { Inspection } from './inspect.ts';
import type { Answer } from './worker.ts';

/** Die amtliche Prüfung läuft in einem eigenen Prozess des Browsers, damit die Seite bedienbar bleibt */
let worker: Promise<Worker> | undefined;
const waiting = new Map<number, (a: Answer) => void>();
let last = 0;
const start = () => new Promise<Worker>((ok, no) => {
  const w = new Worker(asset('worker.js'), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<Answer>) => {
    if (!data.id) return ok(w);
    waiting.get(data.id)?.(data);
    waiting.delete(data.id);
  };
  w.onerror = (e) => {
    no(new Error(e.message));
    for (const [id, done] of waiting) done({ id, error: e.message });
    waiting.clear();
    worker = undefined;
  };
});
/** Holt alles für die Prüfung schon, während der Besucher noch liest. Klappt es nicht, versucht es die erste Prüfung noch einmal. */
export const warm = () => (worker ??= start()).then((w) => new Promise<void>((ok) => { const id = ++last; waiting.set(id, () => ok()); w.postMessage({ id, warm: true }); }), () => undefined);
export async function official(xml: string): Promise<Inspection> {
  const w = await (worker ??= start());
  const id = ++last;
  return new Promise((ok, no) => {
    waiting.set(id, (a) => (a.result ? ok(a.result) : no(new Error(a.error))));
    w.postMessage({ id, xml, texts: (globalThis as { texts?: object }).texts });
  });
}
