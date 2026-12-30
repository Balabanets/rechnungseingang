import { DOMParser } from '@xmldom/xmldom';
import type { Levels, RuleSet } from '../rules/compile.ts';
import type { Said } from './lang.ts';
import { validate, type Violation } from './official.ts';
import { checkSchema, type Schemas } from './schema.ts';

/** Ergebnis der amtlichen Prüfung. `format`: Formatfehler. `ran`: welche Regelwerke gelaufen sind. */
export type Inspection = { format: Said[]; violations: Violation[]; ran: string[] };
type Load = <T>(name: string) => Promise<T>;

/** Prüft nach Schema, EN 16931 und bei einer XRechnung nach deren Regeln, mit den Schweregraden der KoSIT */
export async function inspect(xml: string, load: Load): Promise<Inspection> {
  const source = xml.replace(/^\uFEFF/, '');
  const doc = new DOMParser({ onError: () => undefined }).parseFromString(source, 'text/xml');
  const root = doc.documentElement!.localName!;
  const syntax = root === 'CrossIndustryInvoice' ? 'cii' : 'ubl';
  const spec = source.match(/<(?:\w+:)?CustomizationID[^>]*>\s*([^<\s]+)/)?.[1] ?? source.match(/GuidelineSpecifiedDocumentContextParameter>\s*<(?:\w+:)?ID[^>]*>\s*([^<\s]+)/)?.[1] ?? '';
  const format = checkSchema(source, root, await load<Schemas>(`schema-${syntax}`));
  // Diese beiden Profile enthalten absichtlich keine vollständige Rechnung, die Regeln der Norm gelten für sie nicht
  if (/minimum|basicwl/i.test(spec)) return { format, violations: [], ran: ['Schema'] };

  const german = /xrechnung/i.test(spec);
  const levels = german ? (await load<Levels>('levels'))[`${root} ${/cvd/.test(spec) ? 'cvd' : /extension/.test(spec) ? 'extension' : 'spec'}`] ?? {} : {};
  const violations: Violation[] = [];
  for (const set of [`en16931-${syntax}`, ...(german ? [`xrechnung-${syntax}`] : [])]) violations.push(...validate(doc as unknown as Document, await load<RuleSet>(set)));
  return { format, violations: violations.map((v) => ({ ...v, flag: levels[v.id] ?? v.flag })), ran: ['Schema', 'EN 16931', ...(german ? ['XRechnung'] : [])] };
}
