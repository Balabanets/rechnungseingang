/** Ergebnis der Prüfung einer Datei, für den Bildschirm und für den Prüfbericht */
import type { Finding, Pair } from './check.ts';
import { DUTIES } from './meaning.ts';
import type { Pdf } from './pdf.ts';
import type { Invoice } from './read.ts';

export type Entry = { file: string; size: number; hash: string; at: Date; invoice: Invoice | null; pdf: Pdf | null; pairs: Pair[]; findings: Finding[]; ran: string[]; quiet: number };
export const has = (e: Entry, level: Finding['level']) => e.findings.some((f) => f.level === level);
export const state = (e: Entry) => (has(e, 'error') ? 'bad' : has(e, 'format') ? 'none' : e.findings.length ? 'look' : 'good');
export const VERDICT = { bad: 'Erst klären, dann bezahlen', none: 'Keine E-Rechnung', look: 'Kurz ansehen, dann buchen', good: 'In Ordnung' };
export const RAN: Record<string, string> = { Schema: 'amtliches Schema', 'EN 16931': 'EN 16931', XRechnung: 'XRechnung 3.0' };

/** Was das Ergebnis für die Vorsteuer bedeutet, nach den BMF-Schreiben vom 15.10.2025 und 15.10.2026 */
export function tax(e: Entry) {
  if (!e.invoice) return '';
  const duties = [...new Set(e.findings.flatMap((f) => (f.duty && f.level === 'error' ? [f.duty] : [])))].sort();
  if (duties.length) return `Betroffen ${duties.length > 1 ? 'sind Pflichtangaben' : 'ist eine Pflichtangabe'} nach § 14 Abs. 4 UStG: ${duties.map((d) => DUTIES[d]).join('; ')}. Ohne Berichtigung ist der Vorsteuerabzug gefährdet.`;
  if (has(e, 'format')) return 'Umsatzsteuerlich zählt die Datei als „sonstige Rechnung“. Ist der Lieferant schon zur E-Rechnung verpflichtet, fordern Sie eine richtige an, sonst ist der Vorsteuerabzug gefährdet.';
  if (has(e, 'error') || !e.findings.length) return '';
  return e.findings.some((f) => f.duty) ? 'Eine Pflichtangabe ist unklar. Bitte ansehen, ob sie im Text der Rechnung steht.' : 'Keine Pflichtangabe ist betroffen. Die Datei bleibt eine E-Rechnung, und an diesen Punkten hängt der Vorsteuerabzug nicht.';
}
