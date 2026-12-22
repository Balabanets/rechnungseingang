/** Holt Rechnungen aus E-Mails (.eml und .msg von Outlook) und aus ZIP-Archiven. Wird erst geladen, wenn so eine Datei kommt. */
import * as CFB from 'cfb';
import { unzipSync } from 'fflate';
import PostalMime, { type Address, type RawEmail } from 'postal-mime';
import type { Given, Mail } from './entry.ts';
import { kind } from './files.ts';
import { say, t, type Said } from './lang.ts';

const FILES = 500;
const BYTES = 400_000_000;
const name = (path: string) => path.split(/[\\/]/).at(-1)!;
const address = (a?: Address) => a?.address ?? a?.group?.[0]?.address ?? '';

async function mail(raw: RawEmail) {
  const m = await PostalMime.parse(raw);
  // Ganz oben steht, was der eigene Mailserver geprüft hat. Weiter unten kann jeder etwas hineinschreiben.
  const checked = m.headers.find((h) => h.key === 'authentication-results')?.value ?? '';
  const info: Mail = { from: address(m.from), reply: address(m.replyTo?.[0]), date: m.date?.slice(0, 10) ?? '', failed: /\bdmarc=fail\b/i.test(checked) };
  return { info, files: m.attachments.map((a) => ({ name: name(a.filename ?? ''), bytes: typeof a.content === 'string' ? new TextEncoder().encode(a.content) : new Uint8Array(a.content) })) };
}

/** Outlook speichert E-Mails als Verbunddatei [MS-OXMSG]: je Anlage ein Ordner, darin für jede Eigenschaft ein Eintrag */
async function outlook(bytes: Uint8Array) {
  const box = CFB.read(bytes, { type: 'array' });
  const all = new Map(box.FullPaths.map((p, i) => [p.replace(/^[^/]*\//, ''), box.FileIndex[i].content]));
  if (![...all.keys()].some((p) => p.startsWith('__properties_version1.0'))) return null;
  const text = (folder: string, id: string) => {
    for (const [type, encoding] of [['001F', 'utf-16le'], ['001E', 'windows-1252']]) { const hit = all.get(`${folder}__substg1.0_${id}${type}`); if (hit) return new TextDecoder(encoding).decode(Uint8Array.from(hit)).replace(/\0+$/, ''); }
    return '';
  };
  const files = [...all].flatMap(([p, content]) => {
    const folder = p.match(/^(.*__attach_version1\.0_#[0-9A-F]{8}\/)__substg1\.0_37010102$/i)?.[1];
    return folder && content ? [{ name: name(text(folder, '3707') || text(folder, '3704')), bytes: Uint8Array.from(content) }] : [];
  });
  const info = (await mail(`${text('', '007D').trim() || 'X-Leer: 1'}\r\n\r\n`)).info;
  return { info: { ...info, from: info.from || [text('', '5D01'), text('', '0C1F')].find((x) => x.includes('@')) || '' }, files };
}

/** Alles, was eine Rechnung sein kann. Bilder, Signaturen und Ähnliches fallen weg. Ist nichts dabei, kommt die Datei selbst mit dem Grund zurück. */
export async function unpack(file: Given, room = { files: FILES, bytes: BYTES }, depth = 0): Promise<Given[]> {
  const type = kind(file.name, file.bytes);
  const no = (note: Said) => [{ ...file, note }];
  let inside: Given[] | undefined;
  try {
    if (type === 'zip') {
      const raw = unzipSync(file.bytes, { filter: (f) => !/\/$|(^|\/)(__MACOSX\/|\.)/.test(f.name) && f.originalSize <= room.bytes && room.files > 0 && (room.files--, (room.bytes -= f.originalSize), true) });
      inside = Object.entries(raw).map(([path, bytes]) => ({ name: name(path), bytes, mail: file.mail, group: file.group ?? file.name }));
    } else if (type === 'eml' || type === 'msg') {
      const m = type === 'eml' ? await mail(file.bytes) : await outlook(file.bytes);
      if (!m) return no(say('Die Datei stammt aus einem alten Office-Programm und ist keine E-Mail. Rechnungen kommen als PDF oder XML.'));
      inside = m.files.map((f) => ({ ...f, mail: m.info, group: `${file.group ?? ''} ${file.name}` }));
    }
  } catch (x) {
    console.warn(x);
    return no(type === 'zip' ? say('Das Archiv lässt sich nicht öffnen. Es ist beschädigt oder mit einem Passwort geschützt.') : say('Die E-Mail lässt sich nicht lesen. Speichern Sie die Rechnung daraus und öffnen Sie sie hier einzeln.'));
  }
  if (!inside) return [file];
  const out: Given[] = [];
  for (const f of inside) {
    const k = kind(f.name, f.bytes);
    if (k === 'pdf' || k === 'xml') out.push({ ...f, name: f.name || `${t('Anlage')}.${k}` });
    else if (k && depth < 3) out.push(...(await unpack(f, room, depth + 1)).filter((x) => !x.note));
  }
  return out.length ? out : no(type === 'zip' ? say('In diesem Archiv ist keine PDF- oder XML-Datei.') : say('An dieser E-Mail hängt keine PDF- oder XML-Datei. Steht darin nur ein Verweis, laden Sie die Rechnung im Kundenkonto des Lieferanten herunter, nicht über den Verweis.'));
}
