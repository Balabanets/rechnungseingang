import { evaluateXPathToBoolean, evaluateXPathToNodes, registerXQueryModule } from '../.gen/xpath.js';
import type { RuleSet } from '../rules/compile.ts';

export type Violation = { id: string; flag: string; text: string; path: string };
const loaded = new WeakSet<RuleSet>();

/**
 * Führt die amtlichen Regeln aus. In einem Abschnitt gilt für jedes Element nur die erste Regel, deren Muster passt (so verlangt es Schematron).
 * Lässt sich eine Regel nicht ausrechnen, etwa weil „abc“ als Betrag dasteht, gilt sie als verletzt. `strict` bricht dann ab wie das amtliche Programm.
 */
export function validate(doc: Document, rules: RuleSet, strict = false): Violation[] {
  if (!loaded.has(rules)) {
    for (const m of rules.modules) registerXQueryModule(m);
    loaded.add(rules);
  }
  const options = { namespaceResolver: (p: string) => (p ? (rules.ns[p] ?? null) : ''), moduleImports: rules.imports };
  const out: Violation[] = [];
  for (const pattern of rules.patterns) {
    const done = new Set<Node>();
    for (const rule of pattern) {
      let nodes: Node[] = [];
      try {
        nodes = (evaluateXPathToNodes(rule.context, doc, null, null, options) as Node[]).filter((n) => !done.has(n));
      } catch {
        // Lässt sich das Muster selbst nicht ausrechnen, passt es nicht: so steht es in XSLT 2.0, Abschnitt 5.5.4
      }
      for (const n of nodes) {
        done.add(n);
        for (const a of rule.asserts) {
          let ok = false;
          try {
            ok = evaluateXPathToBoolean(a.test, n, null, null, options);
          } catch (e) {
            if (strict) throw e;
          }
          if (!ok) out.push({ id: a.id, flag: a.flag, text: a.text, path: where(n) });
        }
      }
    }
  }
  return out;
}

/** Lesbarer Ort im XML, zum Beispiel InvoiceLine[2]/Item */
function where(n: Node) {
  const parts: string[] = [];
  for (let e = (n.nodeType === 1 ? n : n.parentNode) as Element | null; e && e.nodeType === 1; e = e.parentNode as Element | null) {
    const name = e.localName;
    const twins = e.parentNode ? Array.from(e.parentNode.childNodes).filter((x) => (x as Element).localName === name) : [];
    parts.unshift(twins.length > 1 ? `${name}[${twins.indexOf(e) + 1}]` : name);
  }
  return parts.slice(1).join('/') || parts[0];
}
