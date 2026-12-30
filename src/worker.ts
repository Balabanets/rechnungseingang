import { asset } from './asset.ts';
import { inspect, type Inspection } from './inspect.ts';

export type Answer = { id: number; result?: Inspection; error?: string };
const cache = new Map<string, Promise<unknown>>();
const load = <T,>(name: string) => {
  if (!cache.has(name)) cache.set(name, fetch(asset(`regeln/${name}.json`)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${name}: ${r.status}`)))));
  return cache.get(name) as Promise<T>;
};
self.onmessage = async ({ data }: MessageEvent<{ id: number; xml: string; texts?: Record<string, string>; warm?: true }>) => {
  if (data.warm) {
    // Nacheinander, damit eine echte Prüfung nicht hinter dem Vorrat wartet
    for (const x of ['levels', ...['cii', 'ubl'].flatMap((s) => [`schema-${s}`, `en16931-${s}`, `xrechnung-${s}`])]) await load(x).catch(() => cache.delete(x));
    return self.postMessage({ id: data.id } satisfies Answer);
  }
  Object.assign(globalThis, { texts: data.texts });
  let answer: Answer;
  try {
    answer = { id: data.id, result: await inspect(data.xml, load) };
  } catch (e) {
    answer = { id: data.id, error: String(e) };
  }
  self.postMessage(answer);
};
// Das Laden von libxml2 dauert. Was vorher ankäme, ginge verloren, deshalb meldet sich der Prozess, sobald er zuhört.
self.postMessage({ id: 0 } satisfies Answer);
