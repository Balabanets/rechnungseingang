/**
 * Texte in anderen Sprachen. Schlüssel ist der deutsche Text; fehlt eine Übersetzung, bleibt es bei ihm.
 * Im Browser legt `texte-xx.js` die Liste vorher an, beim Bauen tut es build.mjs. Alle Schlüssel sammelt site/keys.ts.
 */
type Texts = { texts?: Record<string, string> };
/** Befunde stehen auf dem Bildschirm in der Sprache der Seite, in Bericht, Tabelle und Brief immer auf Deutsch */
export type Said = { de: string; here: string };
type Values = Record<string, string | number | Said>;
const fill = (s: string, values: Values, side: keyof Said) => s.replace(/\{(\w+)\}/g, (_, k: string) => { const v = values[k]; return typeof v === 'object' ? v[side] : String(v); });
export const t = (german: string, values: Values = {}) => fill((globalThis as Texts).texts?.[german] ?? german, values, 'here');
/** Dasselbe, aber immer deutsch: für alles, was gespeichert oder verschickt wird */
export const deutsch: typeof t = (german, values = {}) => fill(german, values, 'de');
export const say = (german: string, values: Values = {}): Said => ({ de: deutsch(german, values), here: t(german, values) });
export const both = (...list: Said[]): Said => ({ de: list.map((x) => x.de).join(' '), here: list.map((x) => x.here).join(' ') });
/** Sprache der Seite und der Ordner, in dem ihre Seiten liegen */
export const LANG = globalThis.document?.documentElement.lang || 'de';
export const FOLDER = LANG === 'de' ? '' : `${LANG}/`;
