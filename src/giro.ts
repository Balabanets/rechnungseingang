import qrcode from 'qrcode-generator';

/** Zahlcode, den Banking-Apps lesen (GiroCode, EPC069-12). `amount` in Cent. */
export function giro(p: { name: string; iban: string; bic?: string; amount: number; ref: string }) {
  qrcode.stringToBytes = (s: string) => [...new TextEncoder().encode(s)];
  const qr = qrcode(0, 'M');
  qr.addData(['BCD', '002', '1', 'SCT', p.bic ?? '', p.name.slice(0, 70), p.iban.replace(/\s/g, '').toUpperCase(), `EUR${(p.amount / 100).toFixed(2)}`, '', '', p.ref.slice(0, 140)].join('\n'), 'Byte');
  qr.make();
  return qr;
}
