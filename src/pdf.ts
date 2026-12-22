import * as pdfjs from 'pdfjs-dist';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', import.meta.url).href;
const folder = (name: string) => new URL(`${name}/`, import.meta.url).href;

export type Pdf = { text: string; xml: string | null; attachments: string[]; pages: number; draw: (into: HTMLElement) => Promise<void> };

/** Öffnet ein PDF, holt den lesbaren Text und die eingebetteten Rechnungsdaten heraus */
export async function openPdf(bytes: Uint8Array): Promise<Pdf> {
  const doc = await pdfjs.getDocument({ data: bytes, standardFontDataUrl: folder('standard_fonts'), wasmUrl: folder('wasm'), iccUrl: folder('iccs'), cMapUrl: folder('cmaps') }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const { items } = await (await doc.getPage(i)).getTextContent();
    text += items.map((t) => ('str' in t ? t.str + (t.hasEOL ? '\n' : ' ') : '')).join('') + '\n';
  }
  const names = [...((await doc.getAttachments()) ?? new Map<string, { filename: string }>())].map(([id, a]) => ({ id, name: a.filename as string }));
  // Der Name ist in der Norm festgelegt; ältere Programme schreiben ihn anders, deshalb zuletzt irgendein XML
  const hit = names.find((a) => /^(factur-x|zugferd-invoice|xrechnung)\.xml$/i.test(a.name)) ?? names.find((a) => /\.xml$/i.test(a.name));
  const content = hit && ((await doc.getAttachmentContent(hit.id)) as unknown);
  const raw = content instanceof Uint8Array ? content : ((content as { content?: Uint8Array } | undefined)?.content ?? null);
  return {
    text, pages: doc.numPages, attachments: names.map((a) => a.name), xml: raw ? decode(raw) : null,
    async draw(into) {
      into.replaceChildren();
      for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
        const page = await doc.getPage(i);
        const viewport = page.getViewport({ scale: (Math.min(into.clientWidth || 600, 900) / page.getViewport({ scale: 1 }).width) * Math.min(devicePixelRatio || 1, 2) });
        const canvas = Object.assign(document.createElement('canvas'), { width: viewport.width, height: viewport.height });
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `Seite ${i} der PDF-Rechnung`);
        into.append(canvas);
        await page.render({ canvas, viewport }).promise;
      }
    },
  };
}

/** XML nennt seine Kodierung in der ersten Zeile, ältere Programme schreiben ISO-8859-1 */
export function decode(raw: Uint8Array) {
  const utf16 = raw[0] === 0xff && raw[1] === 0xfe ? 'utf-16le' : raw[0] === 0xfe && raw[1] === 0xff ? 'utf-16be' : null;
  const head = new TextDecoder('latin1').decode(raw.slice(0, 200));
  try {
    return new TextDecoder(utf16 ?? head.match(/encoding=["']([\w-]+)["']/i)?.[1] ?? 'utf-8').decode(raw);
  } catch {
    return new TextDecoder().decode(raw);
  }
}
