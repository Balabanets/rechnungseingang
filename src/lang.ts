/** Texte in anderen Sprachen. Schlüssel ist der deutsche Text; fehlt eine Übersetzung, bleibt es bei ihm. Die Liste legt die Seite vorher an. */
type Values = Record<string, string | number>;
const texts = (globalThis as { texts?: Record<string, string> }).texts ?? {};
const fill = (s: string, values: Values) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k]));
export const t = (german: string, values: Values = {}) => fill(texts[german] ?? german, values);
/** Befunde stehen auf dem Bildschirm in der Sprache der Seite, in Bericht und Tabelle immer auf Deutsch */
export type Said = { de: string; here: string };
export const say = (german: string, values: Values = {}): Said => ({ de: fill(german, values), here: t(german, values) });
export const both = (...list: Said[]): Said => ({ de: list.map((x) => x.de).join(' '), here: list.map((x) => x.here).join(' ') });
