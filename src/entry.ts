/** Ergebnis der Prüfung einer Datei, für den Bildschirm und für den Prüfbericht */
import type { Finding, Pair } from './check.ts';
import { say, type Said } from './lang.ts';
import { DUTIES } from './meaning.ts';
import type { Pdf } from './pdf.ts';
import type { Invoice } from './read.ts';

/** E-Mail, mit der eine Datei kam. `failed`: Der Mailserver des Empfängers konnte den Absender nicht bestätigen. */
export type Mail = { from: string; reply: string; date: string; failed: boolean };
/** Datei, wie sie geöffnet oder aus einer E-Mail oder einem Archiv geholt wurde. `group`: was zusammen kam. `note`: warum darin keine Rechnung steckt. */
export type Given = { name: string; bytes: Uint8Array; mail?: Mail; group?: string; note?: Said };
/** Die unveränderte Datei */
export type Source = { file: string; blob: Blob; size: number; hash: string };
export type Entry = Source & {
  at: Date; demo: boolean; group: string; mail: Mail | null; invoice: Invoice | null; pdf: Pdf | null; pairs: Pair[];
  /** PDF, das neben einer reinen XML-Rechnung lag */
  beside: Source | null;
  /** Was an der Datei selbst auffällt */
  own: Finding[];
  /** Dazu, was der Vergleich mit anderen Rechnungen ergibt. Das Wichtigste zuerst. */
  findings: Finding[];
  /** Was über die Bankverbindung bekannt ist */
  bank: Said | null;
  ran: string[]; quiet: number;
};
export const has = (e: Entry, level: Finding['level']) => e.findings.some((f) => f.level === level);
export const state = (e: Entry) => (has(e, 'error') ? 'bad' : has(e, 'format') ? 'none' : e.findings.length ? 'look' : 'good');
/** Verdacht auf Fälschung: dann keine Nachricht vorbereiten, die Adresse in der Datei könnte dem Fälscher gehören */
export const forged = (e: Entry) => e.findings.some((f) => f.act) || e.pairs.some((p) => p.label === 'IBAN' && p.state === 'differs');
export const VERDICT = { bad: 'Erst klären, dann bezahlen', none: 'Keine E-Rechnung', look: 'Kurz ansehen, dann buchen', good: 'In Ordnung' };
export const RAN: Record<string, string> = { Schema: 'amtliches Schema', 'EN 16931': 'EN 16931', XRechnung: 'XRechnung 3.0' };

/** Was das Ergebnis für die Vorsteuer bedeutet, nach den BMF-Schreiben vom 15.10.2025 und 15.10.2026 */
export function tax(e: Entry): Said | null {
  if (!e.invoice) return null;
  const duties = [...new Set(e.findings.flatMap((f) => (f.duty && f.level === 'error' ? [f.duty] : [])))].sort().map((d) => say(DUTIES[d]));
  if (duties.length) {
    const list = (k: keyof Said) => say('Betroffene Pflichtangaben nach § 14 Abs. 4 UStG: {list}. Ohne Berichtigung ist der Vorsteuerabzug gefährdet.', { list: duties.map((d) => d[k]).join('; ') })[k];
    return { de: list('de'), here: list('here') };
  }
  if (has(e, 'format')) return say('Umsatzsteuerlich zählt die Datei als „sonstige Rechnung“. Ist der Lieferant schon zur E-Rechnung verpflichtet, fordern Sie eine richtige an, sonst ist der Vorsteuerabzug gefährdet.');
  if (has(e, 'error') || !e.findings.length) return null;
  return e.findings.some((f) => f.duty) ? say('Eine Pflichtangabe ist unklar. Bitte ansehen, ob sie im Text der Rechnung steht.') : say('Keine Pflichtangabe ist betroffen. Die Datei bleibt eine E-Rechnung, und an diesen Punkten hängt der Vorsteuerabzug nicht.');
}
