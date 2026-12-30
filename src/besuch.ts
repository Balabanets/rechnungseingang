/** Läuft auf jeder Seite: zählt den Aufruf und Klicks auf das Angebot */
import { count, silence, silent, visit } from './count.ts';
import { OWNER } from './host.ts';
import { t } from './lang.ts';

const page = document as Document & { prerendering?: boolean };
if (page.prerendering) page.addEventListener('prerenderingchange', visit, { once: true });
else visit();
document.addEventListener('click', (e) => { if ((e.target as Element).closest(`a[href^="${OWNER}/"][href*="#"]`)) count('offer'); });

/** Seite „Datenschutz“: Zählung für diesen Browser abschalten */
const button = document.querySelector<HTMLButtonElement>('#uncount');
if (button) {
  const name = () => { button.textContent = silent() ? t('Wieder mitzählen') : t('In diesem Browser nicht mitzählen'); button.hidden = false; };
  button.addEventListener('click', () => { silence(!silent()); name(); });
  name();
}
