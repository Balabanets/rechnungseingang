import { XmlBufferInputProvider, XmlDocument, xmlRegisterInputProvider, XmlLibError, XsdValidator } from 'libxml2-wasm';
import { both, say, type Said } from './lang.ts';

/** Dateiname → Inhalt der amtlichen Schemadateien */
export type Schemas = Record<string, string>;
const MAIN: Record<string, string> = { CrossIndustryInvoice: 'cii/CrossIndustryInvoice_100pD16B.xsd', Invoice: 'maindoc/UBL-Invoice-2.1.xsd', CreditNote: 'maindoc/UBL-CreditNote-2.1.xsd' };
const ready = new Map<string, XsdValidator>();
const bytes = (s: string) => new TextEncoder().encode(s);
// Die Schemadateien verweisen aufeinander, libxml2 holt sie sich hier
const files = new XmlBufferInputProvider({});
xmlRegisterInputProvider(files);

function validator(root: string, schemas: Schemas) {
  if (!ready.has(root)) {
    for (const [k, v] of Object.entries(schemas)) files.addBuffer(`xsd/${k}`, bytes(v));
    const doc = XmlDocument.fromBuffer(bytes(schemas[MAIN[root]]), { url: `xsd/${MAIN[root]}` });
    ready.set(root, XsdValidator.fromDoc(doc));
    doc.dispose();
  }
  return ready.get(root)!;
}

/** Formatfehler: Verstöße gegen das Schema. Eine Datei mit Formatfehler ist umsatzsteuerlich keine E-Rechnung. */
export function checkSchema(xml: string, root: string, schemas: Schemas): Said[] {
  if (!MAIN[root]) return [];
  // Außerhalb von try: Ein Fehler im Schema selbst darf nie als Fehler der Rechnung erscheinen
  const schema = validator(root, schemas);
  let doc: XmlDocument | undefined;
  try {
    doc = XmlDocument.fromBuffer(bytes(xml.replace(/^(<\?xml[^>]*?)\s+encoding=["'][^"']*["']/, '$1')));
    schema.validate(doc);
    return [];
  } catch (e) {
    if (!(e instanceof XmlLibError) || !e.details.length) throw e;
    return [...new Map(e.details.map((d) => german(d.message, d.line)).map((x) => [x.de, x])).values()];
  } finally {
    doc?.dispose();
  }
}

export const WANTED: Record<string, string> = { decimal: 'keine Zahl', date: 'kein Datum', boolean: 'weder true noch false', time: 'keine Uhrzeit' };
/** Übersetzt die Meldungen von libxml2 */
function german(message: string, line: number) {
  const m = message.replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim();
  const at = line ? say(' (Zeile {n})', { n: line }) : '';
  const [, name = 'unbekannt'] = m.match(/^Element '([^']+)'/) ?? [];
  const attribute = m.match(/attribute '([^']+)'/)?.[1];
  const wanted = m.match(/Expected is (?:one of )?\( ?([^)]*?) ?\)/)?.[1].split(', ').filter((x) => !x.startsWith('*'));
  if (/This element is not expected/.test(m)) return both(say('Das Feld {name} steht an der falschen Stelle oder gehört gar nicht hierher{at}.', { name, at }), ...(wanted?.length === 1 ? [say('Erwartet wird {field}.', { field: wanted[0] })] : []));
  if (/Missing child element/.test(m)) return wanted?.length ? say('Im Feld {name} fehlt {field}{at}.', { name, field: wanted.slice(0, 3).join(' / '), at }) : say('Im Feld {name} fehlt ein Pflichtfeld{at}.', { name, at });
  if (/required but missing/.test(m)) return say('Beim Feld {name} fehlt die Angabe {attribute}{at}.', { name, attribute: attribute ?? '', at });
  if (/is not allowed/.test(m)) return say('Beim Feld {name} ist die Angabe {attribute} nicht erlaubt{at}.', { name, attribute: attribute ?? '', at });
  const [, value, type] = m.match(/'([^']*)' is not a valid value of the (?:atomic|local atomic|union) type(?: 'xs:(\w+)')?/) ?? [];
  if (value !== undefined) return say('Im Feld {name} steht „{value}“, das ist {what}{at}.', { name, value, what: say(WANTED[type] ?? 'kein zulässiger Wert'), at });
  return say('Das Feld {name} entspricht nicht dem Format{at}.', { name, at });
}
