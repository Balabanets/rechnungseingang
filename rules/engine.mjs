// fontoxpath rechnet xs:decimal mit Gleitkommazahlen: 336.9 + 0.01 ergibt dort 336.90999999999997, und eine richtige
// Rechnung fiele bei BR-CO-16 durch. Dieses Skript legt eine Fassung mit genauer Dezimalrechnung in .gen/ ab.
import fs from 'node:fs';

const EXACT = `
/** Summe und Differenz: so viele Nachkommastellen, wie bei dieser Größe sicher stimmen */
const $add = (v, a, b) => (Number.isFinite(v) ? Number(v.toFixed(Math.min(12, Math.max(0, 15 - Math.ceil(Math.log10(Math.max(Math.abs(a), Math.abs(b), 1) + 1)))))) : v);
/** Produkt und Quotient: 15 gültige Stellen */
const $mul = (v) => (Number.isFinite(v) ? Number(v.toPrecision(15)) : v);
`;
const PATCHES = [
  [/(\(2,2,"addOp"\)\]:)\((\w+),(\w+)\)=>\2\+\3/g, '$1($2,$3)=>$add($2+$3,$2,$3)'],
  [/(\(2,2,"subtractOp"\)\]:)\((\w+),(\w+)\)=>\2-\3/g, '$1($2,$3)=>$add($2-$3,$2,$3)'],
  [/(\(2,2,"multiplyOp"\)\]:)\((\w+),(\w+)\)=>\2\*\3/g, '$1($2,$3)=>$mul($2*$3)'],
  [/(\(2,2,"divOp"\)\]:)\((\w+),(\w+)\)=>\2\/\3/g, '$1($2,$3)=>$mul($2/$3)'],
];
const SUM = /\.reduce\(\((\w+),(\w+)\)=>\1\+\2\.value,0\)/g;

export function buildEngine() {
  let source = fs.readFileSync('node_modules/fontoxpath/dist/fontoxpath.esm.js', 'utf8');
  for (const [find, replace] of PATCHES) {
    const hits = source.match(find)?.length ?? 0;
    if (hits !== 1) throw new Error(`fontoxpath hat sich geändert: ${find} kommt ${hits}-mal vor, erwartet ist einmal`);
    source = source.replace(find, replace.replaceAll('$add', '$$add').replaceAll('$mul', '$$mul'));
  }
  if (!SUM.test(source)) throw new Error('fontoxpath hat sich geändert: Die Summenfunktion wurde nicht gefunden');
  source = source.replace(SUM, '.reduce(($1,$2)=>$$add($1+$2.value,$1,$2.value),0)');
  fs.mkdirSync('.gen', { recursive: true });
  fs.writeFileSync('.gen/xpath.js', `// Aus fontoxpath erzeugt (MIT), siehe rules/engine.mjs\n${EXACT}${source}`);
  fs.writeFileSync('.gen/xpath.d.ts', "export * from 'fontoxpath';\n");
}
