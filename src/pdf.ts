import { asset } from './asset.ts';
import { t } from './lang.ts';
import * as pdfjs from 'pdfjs-dist';
import { decode } from './read.ts';

pdfjs.GlobalWorkerOptions.workerSrc = asset('pdf.worker.min.mjs').href;
/** Der PDF-Leser ist groß: vorab in den Zwischenspeicher des Browsers holen */
export const warmPdf = () => void fetch(pdfjs.GlobalWorkerOptions.workerSrc).then((r) => r.blob()).catch(() => undefined);
const folder = (name: string) => new URL(`${name}/`, import.meta.url).href;

export type Pdf = { text: string; xml: string | null; files: { name: string; read: () => Promise<Uint8Array> }[]; pages: number; draw: (into: HTMLElement) => Promise<void> };

/** Text Zeile für Zeile, wie ein Mensch ihn liest. Viele Programme zeichnen erst alle Beschriftungen und dann alle Beträge. */
type Piece = { str: string; transform: number[]; width: number; height: number };
export function lines(items: Piece[]) {
  const parts = items.filter((t) => t.str?.trim()).map((t) => ({ s: t.str, x: t.transform[4], y: t.transform[5], w: t.width, h: t.height || 10 })).sort((a, b) => b.y - a.y);
  const out: (typeof parts)[] = [];
  for (const p of parts) {
    const row = out.at(-1);
    if (row && row[0].y - p.y < Math.min(row[0].h, p.h) / 2) row.push(p);
    else out.push([p]);
  }
  // Manche Wörter kommen in Stücken: ohne sichtbaren Abstand gehören sie zusammen
  return out.map((row) => row.sort((a, b) => a.x - b.x).map((p, i) => (i && p.x - row[i - 1].x - row[i - 1].w > p.h / 8 ? ' ' : '') + p.s).join('')).join('\n');
}

/** Öffnet ein PDF, holt den lesbaren Text und die eingebetteten Rechnungsdaten heraus */
export async function openPdf(bytes: Uint8Array): Promise<Pdf> {
  const doc = await pdfjs.getDocument({ data: bytes, standardFontDataUrl: folder('standard_fonts'), wasmUrl: folder('wasm'), iccUrl: folder('iccs'), cMapUrl: folder('cmaps') }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    text += `${lines((await (await doc.getPage(i)).getTextContent()).items as Piece[])}\n`;
  }
  const names = [...((await doc.getAttachments()) ?? new Map<string, { filename: string }>())].map(([id, a]) => ({ id, name: a.filename as string }));
  // Der Name ist in der Norm festgelegt; ältere Programme schreiben ihn anders, deshalb zuletzt irgendein XML
  const hit = names.find((a) => /^(factur-x|zugferd-invoice|xrechnung)\.xml$/i.test(a.name)) ?? names.find((a) => /\.xml$/i.test(a.name));
  const content = async (id: string) => { const c = (await doc.getAttachmentContent(id)) as unknown; return c instanceof Uint8Array ? c : ((c as { content?: Uint8Array } | undefined)?.content ?? null); };
  const raw = hit && (await content(hit.id));
  return {
    text, pages: doc.numPages, files: names.filter((a) => a !== hit).map((a) => ({ name: a.name, read: async () => (await content(a.id)) ?? new Uint8Array() })), xml: raw ? decode(raw) : null,
    async draw(into) {
      into.replaceChildren();
      for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: (Math.min(into.clientWidth || 600, 900) / page.getViewport({ scale: 1 }).width) * Math.min(devicePixelRatio || 1, 2) });
        const canvas = Object.assign(document.createElement('canvas'), { width: viewport.width, height: viewport.height });
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', t('Seite {n} der PDF-Rechnung', { n: i }));
        into.append(canvas);
        await page.render({ canvas, viewport }).promise;
      }
    },
  };
}
