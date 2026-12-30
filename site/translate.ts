// Übersetzt den fertigen Text einer Seite. Die Seiten selbst sind deutsch geschrieben, Schlüssel ist je ein Absatz, eine Zelle, eine Beschriftung.
import { t } from '../src/lang.ts';

/** Elemente, die mitten im Satz stehen. An allen anderen wird getrennt. */
const INLINE = 'a|strong|b|em|code|wbr';
const SPLIT = new RegExp(`(<pre[^>]*>[^]*?</pre>|<blockquote[^>]*>[^]*?</blockquote>|<!--[^]*?-->|<(?!/?(?:${INLINE})\\b)[^>]*>)`);
/** Nichts zu übersetzen: Zahlen, Feldnummern, Firmenzeichen */
const plain = (s: string) => !/[a-zäöüß]{2}/i.test(s.replace(/<[^>]*>|&\w+;|BT-\d+|XRechnung|ZUGFeRD|IBAN/g, ''));
export const missing = new Set<string>();
const known = (s: string) => {
  const hit = (globalThis as { texts?: Record<string, string> }).texts?.[s];
  if (hit === undefined) missing.add(s);
  return hit ?? s;
};
export function phrase(raw: string): string {
  const [, before, s, after] = raw.match(/^(\s*)([^]*?)(\s*)$/)!;
  if (plain(s)) return raw;
  // „Nr. 5“ und „BT-1 Rechnungsnummer“ in der Tabelle der Pflichtangaben
  const field = s.match(/^(BT-\d+ )([^]+)$/);
  if (field) return before + field[1] + t(field[2]) + after;
  const number = s.match(/^Nr\. (\w+)$/);
  if (number) return before + t('Nr. {n}', { n: number[1] }) + after;
  const wrapped = s.match(/^<(a|strong|b|code)\b([^>]*)>((?:(?!<\/?\1\b)[^])*)<\/\1>$/);
  if (wrapped) return wrapped[1] === 'code' ? raw : `${before}<${wrapped[1]}${wrapped[2]}>${phrase(wrapped[3])}</${wrapped[1]}>${after}`;
  // Verweise im Satz: im Schlüssel steht nur <a>, die Adresse kommt danach wieder dazu
  const links = [...s.matchAll(/<a\b([^>]*)>/g)].map((m) => m[1]);
  let n = 0;
  return before + known(s.replace(/<a\b[^>]*>/g, '<a>').replace(/\s+/g, ' ')).replace(/<a>/g, () => `<a${links[n++]}>`) + after;
}
export const translate = (html: string) => html.split(SPLIT).map((x, i) => (i % 2 ? x.replace(/\b(aria-label|placeholder|title)="([^"]+)"/g, (all, name: string, v: string) => (plain(v) ? all : `${name}="${known(v)}"`)) : phrase(x))).join('');
