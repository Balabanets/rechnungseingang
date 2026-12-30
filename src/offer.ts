/** Ein Satz zum Angebot des Betreibers. Der Link wählt auf dessen Website das passende Paket aus, im Rahmen auf fremden Seiten fehlt er. */
import { OWNER } from './host.ts';
import { LANG, t } from './lang.ts';

export const offerUrl = (lang: string) => `${OWNER}/${lang}?paket=erechnung#packages`;
export const offer = () => (document.body.classList.contains('bare') ? '' : `<p class="small offer">${t('Programm, Vorlagen und Empfang richtet Valerii Balabanets auch in Ihrer Firma ein.')} <a href="${offerUrl(LANG)}">${t('Angebot ansehen')}</a></p>`);
