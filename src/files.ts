/** Dateien speichern und die Schrift für PDF-Dateien holen */
import type { Fonts } from './sheet.ts';

export function save(content: Uint8Array | string, type: string, name: string) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([content as BlobPart], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Ohne Zeichen, die Windows oder macOS nicht mögen, und ohne Pfad */
export const safeName = (s: string, otherwise: string) => s.replace(/[^\p{L}\p{N}._ -]+/gu, '-').replace(/^[.\s-]+|[.\s-]+$/g, '').slice(0, 120) || otherwise;
const font = async (name: string) => new Uint8Array(await (await fetch(new URL(`fonts/${name}.ttf`, import.meta.url))).arrayBuffer());
export const fonts = async (): Promise<Fonts> => { const [regular, bold] = await Promise.all([font('sans-400'), font('sans-600')]); return { regular, bold }; };
