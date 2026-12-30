/** Seite „Leitweg-ID prüfen“ */
import { t } from './lang.ts';
import { routing, routingOk } from './make.ts';

const LANDS = ['Schleswig-Holstein', 'Hamburg', 'Niedersachsen', 'Bremen', 'Nordrhein-Westfalen', 'Hessen', 'Rheinland-Pfalz', 'Baden-Württemberg', 'Bayern', 'Saarland', 'Berlin', 'Brandenburg', 'Mecklenburg-Vorpommern', 'Sachsen', 'Sachsen-Anhalt', 'Thüringen'];
/** Bedeutung der Kennungen des Bundes nach https://www.e-rechnung-bund.de/faq */
const BUND: Record<string, string> = {
  991: 'Bundesverwaltung oder Verfassungsorgan. Rechnungen kommen über die Plattform OZG-RE an.', 992: 'Mittelbare Bundesverwaltung. Rechnungen kommen über die Plattform OZG-RE an.',
  993: 'Mittelbare Bundesverwaltung mit eigenem Eingang, nicht über die Plattform OZG-RE. Den Weg nennt der Auftraggeber.',
};
/** [Zustand, Überschrift, Erklärung] */
export function judge(raw: string): ['good' | 'bad' | '', string, string] {
  const id = raw.trim().toUpperCase();
  if (!id) return ['', '', 'Die Prüfung beginnt beim Tippen.'];
  if (!routing(id)) return ['bad', 'So ist keine Leitweg-ID aufgebaut.', /[^A-Z0-9-]/.test(id) ? 'Erlaubt sind nur Ziffern, Buchstaben und Bindestriche.' : 'Erwartet werden zwei bis zwölf Ziffern, dann meist ein Bindestrich mit der Feinadresse, am Ende ein Bindestrich und zwei Prüfziffern.'];
  if (!routingOk(id)) return ['bad', 'Die Prüfziffer passt nicht.', 'Irgendwo steckt ein Tippfehler. Vergleichen Sie die Nummer mit dem Auftrag.'];
  const land = LANDS[Number(id.slice(0, 2)) - 1];
  const bund = BUND[id.split('-')[0]] ?? (id.startsWith('99') ? 'Empfänger beim Bund.' : '');
  return ['good', 'Aufbau und Prüfziffer stimmen.', bund || (land ? t('Empfänger in {land}.', { land }) : 'Die ersten beiden Ziffern gehören zu keinem Bundesland. Fragen Sie lieber nach.')];
}
const input = document.querySelector<HTMLInputElement>('#id')!;
const answer = document.querySelector<HTMLElement>('#answer')!;
document.querySelector('#route')!.addEventListener('submit', (e) => e.preventDefault());
input.addEventListener('input', () => {
  const [state, title, text] = judge(input.value);
  answer.className = `answer ${state === 'good' ? 'known' : state}`;
  answer.replaceChildren(...[title && Object.assign(document.createElement('h2'), { textContent: t(title) }), Object.assign(document.createElement('p'), { textContent: t(text) })].filter((x) => !!x));
});
