/**
 * Pack sizes such as "330 ml", "1 L", "50 g", "6 x 330 ml" are free text on products.
 * These helpers turn them into a comparable amount (millilitres or grams) so a 500 ml bottle and
 * a 1 L bottle can be compared by price per 100 ml. Pure, so it can be unit tested.
 */

export type ParsedSize = { kind: 'volume' | 'weight'; base: number };

const UNITS: Record<string, { kind: ParsedSize['kind']; factor: number }> = {
  ml: { kind: 'volume', factor: 1 },
  cl: { kind: 'volume', factor: 10 },
  l: { kind: 'volume', factor: 1000 },
  ltr: { kind: 'volume', factor: 1000 },
  liter: { kind: 'volume', factor: 1000 },
  litre: { kind: 'volume', factor: 1000 },
  mg: { kind: 'weight', factor: 0.001 },
  g: { kind: 'weight', factor: 1 },
  gr: { kind: 'weight', factor: 1 },
  kg: { kind: 'weight', factor: 1000 },
};

const SIZE = /^\s*(?:(\d{1,3})\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)\s*$/;

/** Returns null when the label is missing or is not a plain volume or weight. */
export function parseSize(label: string | null | undefined): ParsedSize | null {
  if (!label) return null;
  const m = SIZE.exec(label.normalize('NFC'));
  if (!m) return null;
  const unit = UNITS[m[3]!.toLowerCase().replace(/s$/, '')];
  if (!unit) return null;
  const amount = Number(m[2]!.replace(',', '.'));
  const count = m[1] ? Number(m[1]) : 1;
  const base = amount * count * unit.factor;
  return Number.isFinite(base) && base > 0 ? { kind: unit.kind, base } : null;
}

/** Price per 100 ml or 100 g, or null when the size cannot be compared. */
export function pricePer100(price: number, size: ParsedSize | null): { amount: number; per: '100 ml' | '100 g' } | null {
  if (!size || !Number.isFinite(price)) return null;
  return { amount: (price / size.base) * 100, per: size.kind === 'volume' ? '100 ml' : '100 g' };
}
