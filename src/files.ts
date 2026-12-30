/** Dateien erkennen, speichern und die Schrift für PDF-Dateien holen */
import { asset } from './asset.ts';
import type { Fonts } from './sheet.ts';

/** Was für eine Datei das ist, sagt der Inhalt. Der Name entscheidet nur, wo Office-Dateien denselben Anfang haben. */
export function kind(name: string, bytes: Uint8Array): 'pdf' | 'xml' | 'zip' | 'msg' | 'eml' | '' {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096));
  if (head.slice(0, 1024).includes('%PDF-')) return 'pdf';
  if (head.startsWith('PK\x03\x04')) return /\.(docx|xlsx|pptx|od[tsp])$/i.test(name) ? '' : 'zip';
  if (head.startsWith('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1')) return 'msg';
  if (/^[\xef\xbb\xbf\xff\xfe\s\0]*<\0?[?!\w]/.test(head)) return 'xml';
  return /\.eml$/i.test(name) || /^(received|return-path|from|subject|date|mime-version|message-id|delivered-to):/im.test(head.split(/\r?\n\r?\n/)[0]) ? 'eml' : '';
}

export function save(content: Uint8Array | string, type: string, name: string) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([content as BlobPart], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Ohne Zeichen, die Windows oder macOS nicht mögen, und ohne Pfad */
export const safeName = (s: string, otherwise: string) => s.replace(/[^\p{L}\p{N}._ -]+/gu, '-').replace(/^[.\s-]+|[.\s-]+$/g, '').slice(0, 120) || otherwise;
const font = async (name: string) => new Uint8Array(await (await fetch(asset(`fonts/${name}.ttf`))).arrayBuffer());
export const fonts = async (): Promise<Fonts> => { const [regular, bold] = await Promise.all([font('sans-400'), font('sans-600')]); return { regular, bold }; };
