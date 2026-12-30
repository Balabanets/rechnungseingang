/** Seite „Einbinden“: Code kopieren, Vorschau in der richtigen Höhe */
import { count } from './count.ts';

const preview = document.querySelector<HTMLIFrameElement>('.preview')!;
addEventListener('message', (e) => { if (e.source === preview.contentWindow && e.data.hoehe) preview.style.height = `${e.data.hoehe}px`; });
document.addEventListener('click', async (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-copy]');
  if (!b) return;
  const code = document.getElementById(b.dataset.copy!)!;
  if (b.dataset.copy !== 'code-text') count('embed');
  try { await navigator.clipboard.writeText(code.textContent!); b.textContent = 'Kopiert'; } catch { getSelection()!.selectAllChildren(code); b.textContent = 'Markiert, jetzt mit Strg+C kopieren'; }
});
