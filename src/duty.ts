/** Drei Fragen, eine Antwort: ab wann E-Rechnungen Pflicht sind (§ 14, § 27 Abs. 38 UStG, § 34a UStDV) */
import { t } from './lang.ts';
import { offer } from './offer.ts';

const form = document.querySelector<HTMLFormElement>('#quiz')!;
const answer = document.querySelector<HTMLElement>('#answer')!;
export function decide(to: string, small: string, sales: string): [string, string] | null {
  if (to === 'private') return ['Gar nicht.', 'Für Rechnungen an Privatleute gibt es keine Pflicht zur E-Rechnung. Empfangen müssen Sie E-Rechnungen Ihrer Lieferanten trotzdem.'];
  if (to === 'abroad') return ['Nach deutschem Recht gar nicht.', 'Die Pflicht gilt nur zwischen Firmen in Deutschland. Im Land des Kunden kann es eigene Vorschriften geben. Empfangen müssen Sie E-Rechnungen trotzdem.'];
  if (to && small === 'yes') return ['Gar nicht, solange Sie Kleinunternehmer sind.', 'Sie dürfen weiter Papier oder PDF schicken. Empfangen müssen Sie E-Rechnungen trotzdem.'];
  if (!to || !small || !sales) return null;
  return sales === 'more' ? ['Ab 1. Januar 2027.', 'Ihr Umsatz 2026 liegt über 800.000 €. Rechnungen über mehr als 250 € an Firmen in Deutschland müssen dann E-Rechnungen sein.']
    : ['Ab 1. Januar 2028.', 'Im Jahr 2027 dürfen Sie noch Papier und, mit Zustimmung des Kunden, PDF schicken. Viele große Kunden verlangen E-Rechnungen schon früher.'];
}
form.addEventListener('change', () => {
  const get = (name: string) => (form.elements.namedItem(name) as RadioNodeList).value;
  const hit = decide(get('to'), get('small'), get('sales'));
  answer.innerHTML = hit ? `<h2>${t(hit[0])}</h2><p>${t(hit[1])}</p>${hit[0].startsWith('Ab') ? `<p><a href="../schreiben/">${t('E-Rechnung schreiben')}</a></p>${offer()}` : `<p><a href="../">${t('E-Rechnung prüfen')}</a></p>`}` : `<p>${t('Beantworten Sie auch die anderen Fragen.')}</p>`;
  answer.classList.toggle('known', !!hit);
});
