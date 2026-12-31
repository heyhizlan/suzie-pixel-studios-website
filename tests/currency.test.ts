import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { saveProduct, saveSettings, importRows, startImport } from "@/app/admin-actions";
import { convert, currencyFor, fxFor, type Fx } from "@/lib/currencies";
import { formatMoney } from "@/lib/money";
import { applyRefund, createOrder, fulfilOrder } from "@/server/orders";
import { demoAuth, peekDemoCodes } from "@/server/auth/demo";
import { getUser } from "@/server/auth";
import { summarise } from "@/server/cart";
import { getProduct, listProducts } from "@/server/catalog";
import { visitorCurrency } from "@/server/currency";
import { one, query, tx } from "@/server/db";
import { period, report } from "@/server/admin/report";
import type { ImportRow } from "@/lib/etsy-csv";
import { hdrs, jar } from "./stubs/headers";

const MYR: Fx = { currency: "MYR", rate: 4.16 };
const variant = async (slug: string) => (await one("select v.* from product_variants v join products p on p.id = v.product_id where p.slug = $1 and v.license_type = 'personal'", [slug]))!;
const form = (o: Record<string, string>) => { const f = new FormData(); Object.entries(o).forEach(([k, v]) => f.set(k, v)); return f; };
let n = 0;
const basket = async (...slugs: string[]) => {
  const email = `fx${++n}@example.com`, u = (await one("insert into auth.users (email) values ($1) returning id", [email]))!, c = (await one("insert into carts (user_id) values ($1) returning id", [u.id]))!;
  for (const s of slugs) await query("insert into cart_items (cart_id, variant_id) values ($1,$2)", [c.id, (await variant(s)).id]);
  return { user: { id: u.id as string, email, firstName: "Test" }, cart: c.id as string };
};

describe("prices in the shopper's currency", () => {
  beforeAll(async () => { await query("select 1"); });
  afterEach(() => { hdrs.delete("cf-ipcountry"); hdrs.delete("accept-language"); jar.delete("sps_currency"); });

  it("follows the country, lets the shopper switch, and falls back to dollars", async () => {
    const at = async (country?: string, picked?: string) => { if (country) hdrs.set("cf-ipcountry", country); if (picked) jar.set("sps_currency", picked); return (await visitorCurrency()).current; };
    expect(await at()).toBe("USD");
    expect([await at("MY"), await at("SG"), await at("DE"), await at("GB")]).toEqual(["MYR", "SGD", "EUR", "USD"]);
    expect(await at("MY", "EUR")).toBe("EUR");
    expect(await at("MY", "nonsense'")).toBe("MYR");
    expect((await visitorCurrency()).options).toEqual(["USD", "SGD", "MYR", "EUR"]);
    jar.clear(); hdrs.delete("cf-ipcountry"); hdrs.set("accept-language", "en-SG,en;q=0.9"); expect(await at()).toBe("SGD");
    expect(currencyFor("HR")).toBe("EUR"); expect(fxFor("SGD", "USD", {})).toBeNull();
  });

  it("converts to the nearest half, keeps typed prices exact and free ones free, and gives sales the same share off", async () => {
    const v = await variant("morning-routine-chart");
    jar.set("sps_currency", "MYR");
    const p = (await getProduct("morning-routine-chart"))!;
    expect([p.currency, p.was ?? p.price]).toEqual(["MYR", convert(v.price_minor, MYR)]);
    await query("update product_variants set local_prices = '{\"MYR\":1890}', price_minor = 500, sale_price_minor = 400 where id = $1", [v.id]);
    expect(await getProduct("morning-routine-chart")).toMatchObject({ price: 1510, was: 1890, variants: [{ price: 1510, was: 1890, currency: "MYR" }] });
    jar.set("sps_currency", "EUR"); expect(await getProduct("morning-routine-chart")).toMatchObject({ price: 360, was: 450, currency: "EUR" });
    jar.set("sps_currency", "USD"); expect(await getProduct("morning-routine-chart")).toMatchObject({ price: 400, was: 500, currency: "USD" });
    await query("update product_variants set local_prices = '{}', price_minor = $2, sale_price_minor = $3 where id = $1", [v.id, v.price_minor, v.sale_price_minor]);
    jar.set("sps_currency", "MYR");
    const all = await listProducts({ sort: "price-asc", perPage: 100 }), prices = all.items.map((i) => i.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b)); expect(all.items.every((i) => i.currency === "MYR")).toBe(true);
    expect((await listProducts({ free: true })).total).toBe(3);
    expect((await listProducts({ min: 2000, max: 4000, perPage: 100 })).items.every((i) => i.price >= 2000 && i.price <= 4000)).toBe(true);
    expect(convert(10, MYR)).toBe(200); expect(convert(0, MYR)).toBe(0);
    expect([formatMoney(1890, "MYR"), formatMoney(600, "SGD"), formatMoney(450, "EUR"), formatMoney(450)]).toEqual(["RM18.90", "S$6.00", "€4.50", "$4.50"]);
  });

  it("reprices the whole bag and its discounts, and rewrites text that names an amount", async () => {
    const { cart, user } = await basket("alphabet-tracing-worksheets", "weekly-teacher-planner", "pta-event-bundle");
    const usd = await summarise(query, cart, user.id, null), myr = await summarise(query, cart, user.id, null, MYR);
    expect([usd.discount, usd.currency, usd.appliedLabel?.includes("$3")]).toEqual([300, "USD", true]);
    expect([myr.discount, myr.currency]).toEqual([1250, "MYR"]);
    expect(myr.appliedLabel).toBe("RM12.50 off when you spend RM104");
    expect(myr.lines.every((l) => l.currency === "MYR")).toBe(true);
    expect((await summarise(query, cart, user.id, "hello10", MYR)).discount).toBe(Math.max(1250, Math.round(myr.subtotal / 10)));
  });

  it("charges and refunds in that currency, and reports it in dollars", async () => {
    const p = await period({ range: "7" }), before = (await report(p, true)).now;
    const { cart, user } = await basket("alphabet-tracing-worksheets", "weekly-teacher-planner", "pta-event-bundle");
    const o = await tx((q) => createOrder(q, cart, null, user, true, MYR));
    await query("insert into payments (order_id, provider, amount_minor, currency) values ($1,'demo',$2,$3)", [o.id, o.total, o.currency]);
    await tx((q) => fulfilOrder(q, o.id));
    const row = (await one("select * from orders where id = $1", [o.id]))!;
    expect([row.currency, Number(row.fx_rate), row.total_minor]).toEqual(["MYR", 4.16, o.total]);
    expect((await query("select currency from order_items where order_id = $1", [o.id])).every((i) => i.currency === "MYR")).toBe(true);
    const mid = (await report(p, true)).now;
    expect(Math.abs(mid.gross - before.gross - row.subtotal_minor / 4.16)).toBeLessThanOrEqual(1);
    await query("insert into refunds (order_id, amount_minor, currency, reason, order_item_ids) values ($1,$2,'MYR','test','{}')", [o.id, o.total]);
    await tx((q) => applyRefund(q, o.id, o.total, true));
    const after = (await report(p, true)).now;
    expect(Math.abs(after.refunds - before.refunds - o.total / 4.16)).toBeLessThanOrEqual(1);
    expect((await one("select text from email_outbox where dedupe_key = $1", [`order:${o.id}:confirmation`]))!.text).toContain(formatMoney(o.total, "MYR"));
  });

  it("lets the owner set rates and exact prices, and keeps the Etsy price from an import", async () => {
    await demoAuth.requestCode({ email: "owner@example.com" }); const c = (await peekDemoCodes()).find((x) => x.email === "owner@example.com")!;
    expect((await demoAuth.verifyCode({ email: "owner@example.com", code: c.code })).ok).toBe(true); expect(await getUser()).toBeTruthy();
    expect((await saveSettings(null, form({ key: "currencies", rateSGD: "abc" })))?.error).toMatch(/rate for SGD/);
    expect((await saveSettings(null, form({ key: "currencies", rateSGD: "1.35", rateMYR: "4,2", rateEUR: "" })))?.ok).toBe(true);
    expect((await one("select value from site_settings where key = 'currencies'"))!.value).toEqual({ SGD: 1.35, MYR: 4.2 });
    expect((await visitorCurrency()).options).toEqual(["USD", "SGD", "MYR"]);
    await saveSettings(null, form({ key: "currencies", rateSGD: "1.3", rateMYR: "4.16", rateEUR: "0.94" }));

    const id = (await startImport("x.csv")).id, base = { sourceTitle: "Currency test sign", name: "Currency test sign", description: "", sourceDescription: "", tags: [], materials: "", sku: "", images: [], category: "", format: "PDF", editable: false, errors: [], warnings: [], duplicate: false };
    expect(await importRows(id, [{ ...base, row: 2, price: 450, sourcePrice: 1890, currency: "MYR" } as ImportRow])).toMatchObject([{ status: "imported" }]);
    const p = (await one("select p.id, v.price_minor, v.currency, v.local_prices from products p join product_variants v on v.product_id = p.id where p.name = 'Currency test sign'"))!;
    expect([p.price_minor, p.currency, p.local_prices]).toEqual([450, "USD", { MYR: 1890 }]);
    const edit = (o: Record<string, string>) => saveProduct(null, form({ id: p.id, name: "Currency test sign", kind: "single", status: "draft", price: "4.50", ...o }));
    expect((await edit({ localMYR: "1" }))?.error).toMatch(/at least RM2.00/);
    expect((await edit({ price: "0", localMYR: "5" }))?.error).toMatch(/free in every currency/);
    expect((await edit({ localMYR: "19.90", localEUR: "4.20" }))?.ok).toBe(true);
    expect((await one("select local_prices from product_variants where product_id = $1", [p.id]))!.local_prices).toEqual({ MYR: 1990, EUR: 420 });
  });
});
it("says in the terms which currency people pay in", async () => { expect((await one("select body from content_pages where slug = 'terms'"))!.body).toContain("the currency you pay in"); });
