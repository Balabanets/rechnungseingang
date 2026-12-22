/** Paket für den Steuerberater: die unveränderten Dateien unter klaren Namen, dazu die Liste und der Prüfbericht. Wird erst geladen, wenn jemand es speichert. */
import { zipSync, type Zippable } from 'fflate';
import { state, type Entry, type Source } from './entry.ts';
import { safeName } from './files.ts';

const FOLDER = { good: 'Rechnungen', look: 'Rechnungen', bad: 'Zu klären', none: 'Keine E-Rechnung' };
/** Datum, Lieferant und Nummer im Namen. Was ohne Rechnungsdaten kam, behält seinen Namen. */
export function places(list: Entry[]) {
  const taken = new Set<string>();
  const out = new Map<Source, string>();
  const put = (s: Source, path: string, ending: string) => {
    let name = `${path}${ending}`;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${path} (${n})${ending}`;
    taken.add(name.toLowerCase());
    out.set(s, name);
  };
  for (const e of list) {
    const v = e.invoice;
    const ending = (file: string) => file.match(/\.\w{2,5}$/)?.[0].toLowerCase() ?? '';
    const path = `${FOLDER[state(e)]}/${v ? safeName([v.date, v.seller.name, v.number].filter(Boolean).join(' '), 'Rechnung') : safeName(e.file.replace(/\.\w{2,5}$/, ''), 'Datei')}`;
    put(e, path, ending(e.file) || (v ? '.xml' : ''));
    if (e.beside) put(e.beside, path, '.pdf');
  }
  return out;
}
export async function pack(at: Map<Source, string>, more: Record<string, Uint8Array>) {
  const files: Zippable = {};
  for (const [s, path] of at) files[path] = [new Uint8Array(await s.blob.arrayBuffer()), { level: path.endsWith('.pdf') ? 0 : 6 }];
  for (const [name, bytes] of Object.entries(more)) files[name] = [bytes, { level: 6 }];
  return zipSync(files);
}
