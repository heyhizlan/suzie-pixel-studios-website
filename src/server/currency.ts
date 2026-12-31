import "server-only";
import { unstable_cache } from "next/cache";
import { cookies, headers } from "next/headers";
import { CURRENCIES, CURRENCY_COOKIE, currencyFor, fxFor, isCode, offered, type Fx, type Rates } from "@/lib/currencies";
import { query } from "./db";

export const getRates = unstable_cache(async (): Promise<{ home: string; rates: Rates }> => {
  const m = Object.fromEntries((await query("select key, value from site_settings where key in ('store', 'currencies')")).map((r) => [r.key, r.value]));
  return { home: m.store?.currency ?? "USD", rates: m.currencies ?? {} };
}, ["v1", "rates"], { tags: ["catalog"], revalidate: 120 });

/** The shopper's own pick wins, then the country the visit comes from (Cloudflare or Vercel), then the region of the browser's language, then the store's currency. */
export async function visitorCurrency(): Promise<{ current: string; options: string[]; fx: Fx }> {
  const [{ home, rates }, jar, h] = await Promise.all([getRates(), cookies(), headers()]), options = offered(home, rates);
  const picked = jar.get(CURRENCY_COOKIE)?.value, country = h.get("cf-ipcountry") ?? h.get("x-vercel-ip-country") ?? /^[a-z]{2,3}-([a-z]{2})\b/i.exec(h.get("accept-language") ?? "")?.[1];
  const current = picked && options.includes(picked) ? picked : (currencyFor(country?.toUpperCase()) ?? home), fx = fxFor(current, home, rates);
  return { current: fx?.currency ?? home, options, fx };
}
export const getFx = async (): Promise<Fx> => (await visitorCurrency()).fx;

// Built from checked constants, never from request text, so sorting and filtering work on the price the shopper sees.
const safe = (fx: NonNullable<Fx>) => { if (!isCode(fx.currency) || !(fx.rate > 0 && Number.isFinite(fx.rate))) throw new Error("Bad currency"); return { code: fx.currency, rate: Number(fx.rate).toFixed(6), min: CURRENCIES[fx.currency].min }; };
/** The normal price: the exact one if the owner typed it, otherwise converted and rounded to the nearest half. */
export function LIST_PRICE(v = "v", fx: Fx = null) {
  if (!fx) return `${v}.price_minor`;
  const { code, rate, min } = safe(fx);
  return `(case when ${v}.price_minor = 0 then 0 else coalesce((${v}.local_prices ->> '${code}')::int, greatest(${min}, (round(${v}.price_minor * ${rate} / 50) * 50)::int)) end)`;
}
/** What it costs right now. A sale takes the same share off in every currency. */
export function PRICE_NOW(v = "v", fx: Fx = null) {
  const on = `${v}.sale_price_minor is not null and (${v}.sale_starts_at is null or ${v}.sale_starts_at <= now()) and (${v}.sale_ends_at is null or ${v}.sale_ends_at > now())`, list = LIST_PRICE(v, fx);
  if (!fx) return `(case when ${on} then ${v}.sale_price_minor else ${list} end)`;
  return `(case when not (${on}) or ${v}.price_minor = 0 then ${list} when ${v}.sale_price_minor = 0 then 0 else least(${list}, greatest(${safe(fx).min}, (round(${list}::numeric * ${v}.sale_price_minor / ${v}.price_minor / 5) * 5)::int)) end)`;
}
export const CURRENCY = (v = "v", fx: Fx = null) => (fx ? `'${safe(fx).code}'` : `${v}.currency`);
