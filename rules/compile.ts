// Übersetzt die amtlichen Schematron-Dateien in eine kompakte JSON-Form, die src/official.ts im Browser ausführt.
import fs from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';

type El = { nodeType: number; localName: string | null; textContent: string | null; childNodes: ArrayLike<unknown>; getAttribute(n: string): string | null };
export type Assert = { id: string; flag: string; test: string; text: string };
export type Rule = { context: string; asserts: Assert[] };
export type RuleSet = { ns: Record<string, string>; imports: Record<string, string>; modules: string[]; patterns: Rule[][] };

/** „Invoice spec“ → Regel → Schweregrad, den die KoSIT abweichend von der Regel festlegt */
export type Levels = Record<string, Record<string, string>>;

const kids = (e: El, name?: string) => (Array.from(e.childNodes) as El[]).filter((n) => n.nodeType === 1 && (!name || n.localName === name));
const attr = (e: El, n: string) => (e.getAttribute(n) ?? '').trim();
const used = (expr: string) => [...expr.matchAll(/\$([\w.-]+)/g)].map((m) => m[1]);
const lets = (es: El[]) => new Map(es.map((l) => [attr(l, 'name'), attr(l, 'value')]));

/** Setzt nur die Variablen davor, die der Ausdruck wirklich braucht, auch mittelbar und in der richtigen Reihenfolge */
function bind(expr: string, known: Map<string, string>) {
  const order: string[] = [];
  const visit = (name: string) => {
    if (order.includes(name) || !known.has(name)) return;
    used(known.get(name)!).forEach(visit);
    order.push(name);
  };
  used(expr).forEach(visit);
  return order.length ? `${order.map((n) => `let $${n} := (${known.get(n)}) return `).join('')}(${expr})` : expr;
}

/** Eine XSLT-Funktion als XQuery-Funktion */
function body(e: El): string {
  let out = '';
  for (const k of kids(e)) {
    if (k.localName === 'param') continue;
    if (k.localName === 'variable') out += `let $${attr(k, 'name')} := (${attr(k, 'select') || (kids(k).length ? body(k) : `"${k.textContent}"`)}) return `;
    else if (k.localName === 'sequence') out += `(${attr(k, 'select')})`;
    else if (k.localName === 'choose') {
      const other = kids(k, 'otherwise')[0];
      out += `${kids(k, 'when').map((w) => `if (${attr(w, 'test')}) then (${body(w)}) else `).join('')}(${other ? body(other) : '()'})`;
    } else throw new Error(`Unbekannt in einer Funktion: ${k.localName}`);
  }
  return out;
}

/** Ein Muster wie „ram:A | ram:B“ gilt für Elemente an jeder Stelle: davor gehört //, außer es beginnt schon mit / */
function anywhere(context: string) {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  [...context].forEach((c, i) => {
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '[' || c === '(') depth++;
    else if (c === ']' || c === ')') depth--;
    else if (c === '|' && !depth) {
      parts.push(context.slice(start, i));
      start = i + 1;
    }
  });
  return [...parts, context.slice(start)].map((p) => p.trim()).map((p) => (p.startsWith('/') ? p : `//${p}`)).join(' | ');
}

const parse = (f: string) => new DOMParser().parseFromString(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), 'text/xml').documentElement as unknown as El;

/** Schweregrade aus der amtlichen Prüfkonfiguration */
export function levels(): Levels {
  const out: Levels = {};
  for (const s of kids(parse('scenarios.xml'), 'scenario')) {
    const [, root, variant] = (kids(s, 'match')[0]?.textContent ?? '').match(/\/\w+:(\w+)[\s\S]*@xrechnung\.(\w+)\.id@/) ?? [];
    if (root) out[`${root} ${variant}`] = Object.fromEntries(kids(s, 'createReport').flatMap((r) => kids(r, 'customLevel')).flatMap((l) => l.textContent!.trim().split(/\s+/).map((id) => [id, attr(l, 'level') === 'error' ? 'fatal' : attr(l, 'level')])));
  }
  return out;
}

/** Schemadateien ohne Kommentare und Erläuterungen */
export function schemas(folders: string[]): Record<string, string> {
  return Object.fromEntries(folders.flatMap((d) => fs.readdirSync(new URL(`xsd/${d}/`, import.meta.url)).map((f) => [`${d}/${f}`, fs.readFileSync(new URL(`xsd/${d}/${f}`, import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<(xsd?):annotation>[\s\S]*?<\/\1:annotation>/g, '').replace(/>\s+</g, '><')])));
}

export function compile(file: string): RuleSet {
  const top = kids(parse(file)).flatMap((k) => (k.localName === 'include' ? [parse('common.sch')] : [k]));
  const ns = Object.fromEntries(top.filter((k) => k.localName === 'ns').map((k) => [attr(k, 'prefix'), attr(k, 'uri')]));
  const patterns = top.filter((k) => k.localName === 'pattern');
  // Variablen in einem pattern gelten in der übersetzten Fassung überall
  const globals = lets([...top.filter((k) => k.localName === 'let'), ...patterns.flatMap((p) => kids(p, 'let'))]);

  const functions = top.filter((k) => k.localName === 'function');
  const prefixes = [...new Set(functions.map((f) => attr(f, 'name').split(':')[0]))];
  // Beide Regelwerke bringen gleichnamige Funktionen mit, deshalb bekommt jedes seinen eigenen Namensraum
  for (const p of prefixes) ns[p] += `:${file}`;
  const modules = prefixes.map((prefix) => {
    const own = functions.filter((f) => attr(f, 'name').startsWith(`${prefix}:`)).map((f) => {
      const params = kids(f, 'param').map((p) => `$${attr(p, 'name')}${attr(p, 'as') ? ` as ${attr(p, 'as')}` : ''}`).join(', ');
      return `declare %public function ${attr(f, 'name')}(${params})${attr(f, 'as') ? ` as ${attr(f, 'as')}` : ''} { ${bind(body(f), globals)} };`;
    });
    return `module namespace ${prefix} = "${ns[prefix]}";\n${own.join('\n')}`;
  });

  const text = (a: El) => (a.textContent ?? '').replace(/\s+/g, ' ').replace(/^\s*\[[^\]]+\]\s*-?\s*/, '').trim();
  return {
    ns,
    imports: Object.fromEntries(prefixes.map((p) => [p, ns[p]])),
    modules,
    patterns: patterns
      .map((p) => kids(p, 'rule').map((r) => {
        const known = new Map([...globals, ...lets(kids(r, 'let'))]);
        return {
          context: bind(anywhere(attr(r, 'context')), globals),
          asserts: kids(r, 'assert').map((a) => ({ id: attr(a, 'id'), flag: attr(a, 'flag') || 'fatal', test: bind(attr(a, 'test'), known), text: text(a) })),
        };
      }))
      .filter((p) => p.some((r) => r.asserts.length)),
  };
}
