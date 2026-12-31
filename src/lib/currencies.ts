import { minorFactor } from "./money";

/**
 * Currencies a shopper can pick. `min` is the smallest price, in minor units: Stripe refuses less, and because a Malaysian
 * account settles in MYR every charge must also be worth at least RM2 (https://docs.stripe.com/currencies#minimum-and-maximum-charge-amounts).
 * `step` is where the shop's price filter splits.
 */
export const CURRENCIES = {
  USD: { name: "US dollar", min: 50, step: 500 },
  SGD: { name: "Singapore dollar", min: 100, step: 500 },
  MYR: { name: "Malaysian ringgit", min: 200, step: 2000 },
  EUR: { name: "Euro", min: 50, step: 500 },
} as const;
export type Code = keyof typeof CURRENCIES;
export const CODES = Object.keys(CURRENCIES) as Code[];
export const isCode = (c: unknown): c is Code => typeof c === "string" && Object.hasOwn(CURRENCIES, c);
export const minimum = (c: string) => (isCode(c) ? CURRENCIES[c].min : 50);
export const priceStep = (c: string) => (isCode(c) ? CURRENCIES[c].step : 500);

/** A currency other than the store's own. `rate` is how much of it one unit of the store's currency buys. null means the store's own currency. */
export type Fx = { currency: Code; rate: number } | null;
export type Rates = Partial<Record<Code, number>>;
const usable = (r: unknown): r is number => typeof r === "number" && Number.isFinite(r) && r > 0;
/** What the shop can offer: its own currency first, then every other one with a rate. */
export const offered = (home: string, rates: Rates): string[] => [home, ...(minorFactor(home) === 100 ? CODES.filter((c) => c !== home && usable(rates[c])) : [])];
export const fxFor = (currency: string | undefined | null, home: string, rates: Rates): Fx => (isCode(currency) && currency !== home && offered(home, rates).includes(currency) ? { currency, rate: rates[currency]! } : null);

/** Rounded to the nearest half, never below what can be charged. Free stays free. The database does the same sum in LIST_PRICE. */
export const convert = (minor: number, fx: Fx) => (!fx || minor <= 0 ? minor : Math.max(CURRENCIES[fx.currency].min, Math.round((minor * fx.rate) / 50) * 50));

const EURO = new Set("AT BE BG HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK".split(" "));
export const currencyFor = (country: string | undefined | null): Code | null => (country === "MY" ? "MYR" : country === "SG" ? "SGD" : country && EURO.has(country) ? "EUR" : null);
export const CURRENCY_COOKIE = "sps_currency";
