/** Money is an integer in minor units. These currencies have no minor unit. */
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP", "ISK"]);
export const minorFactor = (currency: string) => (ZERO_DECIMAL.has(currency) ? 1 : 100);
const cache = new Map<string, Intl.NumberFormat>();
export function formatMoney(minor: number, currency = "USD", locale = "en-US") {
  const key = `${locale}${currency}`;
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.NumberFormat(locale, { style: "currency", currency })));
  return f.format(minor / minorFactor(currency));
}
/** "4.50" → 450. Returns null for anything that is not a clean, non-negative amount. */
export function parseMoney(input: string, currency = "USD"): number | null {
  const s = input.trim().replace(/^[^\d.,-]+/, "").replace(/,(?=\d{3}\b)/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * minorFactor(currency));
}
