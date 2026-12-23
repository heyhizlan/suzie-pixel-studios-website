/** Pure price maths. No I/O, so checkout totals can be tested exhaustively. */
export interface PriceLine { variantId: string; productId: string; categoryIds: string[]; unit: number; list: number }
export interface Discount {
  id: string; code: string | null; description: string; kind: "percent" | "fixed"; value: number; isAutomatic: boolean; minSubtotal: number;
  scope: "all" | "categories" | "products"; categoryIds: string[]; productIds: string[];
}
export interface Totals { subtotal: number; discount: number; total: number; applied: Discount | null; perLine: Record<string, number> }

export const eligible = (d: Discount, l: PriceLine) =>
  l.unit > 0 && (d.scope === "all" || (d.scope === "products" ? d.productIds.includes(l.productId) : l.categoryIds.some((c) => d.categoryIds.includes(c))));

/** Splits an amount over lines in proportion, handing out leftover cents so the parts always add up. */
export function allocate(amount: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || amount <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (amount * w) / sum), out = raw.map(Math.floor);
  let left = amount - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (!left) break; if (out[i] < weights[i]) { out[i]++; left--; } }
  return out;
}

export function amountFor(d: Discount, lines: PriceLine[]) {
  const subtotal = lines.reduce((s, l) => s + l.unit, 0);
  if (subtotal < d.minSubtotal) return 0;
  const base = lines.filter((l) => eligible(d, l)).reduce((s, l) => s + l.unit, 0);
  return d.kind === "percent" ? Math.round((base * d.value) / 100) : Math.min(d.value, base);
}

/** One discount per order: whichever saves the customer the most. */
export function price(lines: PriceLine[], discounts: Discount[]): Totals {
  const subtotal = lines.reduce((s, l) => s + l.unit, 0);
  let applied: Discount | null = null, discount = 0;
  for (const d of discounts) { const a = amountFor(d, lines); if (a > discount) { discount = a; applied = d; } }
  const perLine: Record<string, number> = Object.fromEntries(lines.map((l) => [l.variantId, 0]));
  if (applied) {
    const hit = lines.filter((l) => eligible(applied!, l));
    allocate(discount, hit.map((l) => l.unit)).forEach((a, i) => (perLine[hit[i].variantId] = a));
  }
  return { subtotal, discount, total: subtotal - discount, applied, perLine };
}
