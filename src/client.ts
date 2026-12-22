import type { Inspection } from './inspect.ts';
import type { Answer } from './worker.ts';

export const RAN: Record<string, string> = { Schema: 'amtliches Schema', 'EN 16931': 'EN 16931', XRechnung: 'XRechnung 3.0' };

/** Die amtliche Prüfung läuft in einem eigenen Prozess des Browsers, damit die Seite bedienbar bleibt */
let worker: Promise<Worker> | undefined;
const waiting = new Map<number, (a: Answer) => void>();
const start = () => new Promise<Worker>((ok, no) => {
  const w = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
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
let last = 0;
export async function official(xml: string): Promise<Inspection> {
  const w = await (worker ??= start());
  const id = ++last;
  return new Promise((ok, no) => {
    waiting.set(id, (a) => (a.result ? ok(a.result) : no(new Error(a.error))));
    w.postMessage({ id, xml });
  });
}
