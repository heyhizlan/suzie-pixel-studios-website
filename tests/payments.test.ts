import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { saveSettings, setPayments } from "@/app/admin-actions";
import { POST } from "@/app/api/webhooks/stripe/route";
import { demoAuth, peekDemoCodes } from "@/server/auth/demo";
import { getUser } from "@/server/auth";
import { addToCart } from "@/server/cart";
import { one, query } from "@/server/db";
import { reconcile, refundOrder, startCheckout } from "@/server/orders";
import { EVENTS, payMode } from "@/server/payments/stripe";
import { jar } from "./stubs/headers";

/**
 * Nothing here can reach Stripe: every request is answered below. To check the requests against Stripe's own
 * description of its API, run stripe-mock and set STRIPE_MOCK_URL=http://127.0.0.1:12111
 */
const KEYS = { STRIPE_SECRET_KEY: "sk_test_fake", STRIPE_WEBHOOK_SECRET: "whsec_test_fake", STRIPE_LIVE_SECRET_KEY: "sk_live_fake", STRIPE_LIVE_WEBHOOK_SECRET: "whsec_live_fake" };
const calls: { mode: string; method: string; path: string; body: URLSearchParams }[] = [];
let hooks: object[] = [], n = 0;
const answer = (path: string, live: boolean): object => {
  if (path === "/v1/balance") return { object: "balance", livemode: live, available: [], pending: [] };
  if (path.startsWith("/v1/payment_intents/")) return { id: path.split("/").at(-1), object: "payment_intent", livemode: live, metadata: path.includes("elsewhere") ? {} : { order_id: "set" } };
  if (path === "/v1/webhook_endpoints") return { object: "list", data: hooks, has_more: false };
  const id = `${path.includes("sessions") ? "cs" : path.includes("customers") ? "cus" : path.includes("refunds") ? "re" : "co"}_${live ? "live" : "test"}_${++n}`;
  return { id, url: `https://checkout.stripe.com/c/pay/${id}`, status: "open", payment_status: "unpaid" };
};
const last = (path: string) => calls.filter((c) => c.path === path).at(-1)!;
const signIn = async (email: string) => { jar.clear(); await demoAuth.requestCode({ email }); const c = (await peekDemoCodes()).find((x) => x.email === email)!; expect((await demoAuth.verifyCode({ email, code: c.code })).ok).toBe(true); return (await getUser())!; };
const bag = async (slug: string) => { await query("delete from cart_items"); await addToCart((await one("select v.id from product_variants v join products p on p.id = v.product_id where p.slug = $1 and v.license_type = 'personal'", [slug]))!.id as string); };
const latest = async (userId: string) => (await one("select o.*, p.checkout_session_id as sid from orders o join payments p on p.order_id = o.id where o.user_id = $1 order by o.created_at desc limit 1", [userId]))!;
const form = (o: Record<string, string>) => { const f = new FormData(); Object.entries(o).forEach(([k, v]) => f.set(k, v)); return f; };
const hook = async (type: string, object: object, live: boolean, secret: string) => {
  const payload = JSON.stringify({ id: `evt_${++n}`, object: "event", type, created: 1, livemode: live, data: { object } });
  return POST(new Request("http://localhost:3000/api/webhooks/stripe", { method: "POST", body: payload, headers: { "stripe-signature": await new Stripe("sk_test_x").webhooks.generateTestHeaderStringAsync({ payload, secret }) } }));
};
const paid = (o: Record<string, unknown>) => ({ id: o.sid, object: "checkout.session", payment_status: "paid", amount_total: o.total_minor, currency: "usd", payment_intent: `pi_${o.sid}`, metadata: { order_id: o.id }, total_details: { amount_tax: 0 } });

describe("test and live payments", () => {
  beforeAll(async () => {
    await query("select 1");
    for (const [k, v] of Object.entries(KEYS)) vi.stubEnv(k, v);
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: string | URL | Request, init: RequestInit = {}) => {
      const u = new URL(input instanceof Request ? input.url : input);
      if (u.hostname !== "api.stripe.com") throw new Error(`Unexpected request to ${u.hostname}`);
      const key = new Headers(init.headers).get("authorization") ?? "", live = key.includes("sk_live_");
      calls.push({ mode: live ? "live" : "test", method: init.method ?? "GET", path: u.pathname, body: new URLSearchParams(String(init.body ?? "")) });
      if (process.env.STRIPE_MOCK_URL) {
        const r = await real(process.env.STRIPE_MOCK_URL + u.pathname + u.search, { ...init, headers: { ...Object.fromEntries(new Headers(init.headers)), authorization: "Bearer sk_test_123" } });
        if (!r.ok) throw new Error(`stripe-mock refused ${init.method} ${u.pathname}: ${await r.text()}`);
      }
      return Response.json(answer(u.pathname, live));
    });
  });
  afterAll(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("starts on test, where customers cannot buy", async () => {
    expect(await payMode()).toBe("test");
    const u = await signIn("shopper@example.com"); await bag("bake-sale-flyer");
    await expect(startCheckout(u)).rejects.toThrow(/not taking payments yet/);
    expect(calls).toHaveLength(0); expect(await one("select 1 from orders where user_id = $1", [u.id])).toBeNull();
  });
  it("lets staff try a test purchase, with test keys only", async () => {
    const u = await signIn("owner@example.com"); await bag("bake-sale-flyer");
    expect(await startCheckout(u)).toContain("checkout.stripe.com");
    expect(new Set(calls.map((c) => c.mode))).toEqual(new Set(["test"]));
    const o = await latest(u.id); expect(o.is_test).toBe(true);
    expect((await hook("checkout.session.completed", paid(o), false, KEYS.STRIPE_WEBHOOK_SECRET)).status).toBe(200);
    expect((await latest(u.id)).status).toBe("paid");
  });
  it("asks Stripe for the shopper's own currency and tells it not to convert again", async () => {
    const u = await signIn("owner@example.com"); await bag("donut-staff-appreciation-sign"); jar.set("sps_currency", "MYR");
    await startCheckout(u); const s = last("/v1/checkout/sessions").body, o = await latest(u.id); jar.delete("sps_currency");
    expect([s.get("line_items[0][price_data][currency]"), s.get("adaptive_pricing[enabled]"), o.currency]).toEqual(["myr", "false", "MYR"]);
    expect(Number(s.get("line_items[0][price_data][unit_amount]"))).toBe(o.subtotal_minor);
    expect((await hook("checkout.session.completed", { ...paid(o), currency: "myr" }, false, KEYS.STRIPE_WEBHOOK_SECRET)).status).toBe(200);
    expect((await latest(u.id)).status).toBe("paid");
  });
  it("holds a dispute that arrives before its payment, and ignores disputes from outside the shop", async () => {
    const u = await signIn("owner@example.com"); await bag("spring-carnival-flyer"); await startCheckout(u);
    const o = await latest(u.id), send = (type: string, object: object) => hook(type, object, false, KEYS.STRIPE_WEBHOOK_SECRET);
    const access = async () => (await one("select status from entitlements where order_id = $1", [o.id]))?.status ?? null;
    const dispute = (payment_intent: string, status = "needs_response") => ({ id: "dp_1", object: "dispute", payment_intent, status });
    expect((await send("charge.dispute.created", dispute(`pi_${o.sid}`))).status).toBe(500); // Stripe tries again after this
    expect((await latest(u.id)).status).toBe("pending");
    expect((await send("checkout.session.completed", paid(o))).status).toBe(200); expect(await access()).toBe("active");
    expect((await send("charge.dispute.created", dispute(`pi_${o.sid}`))).status).toBe(200); expect(await access()).toBe("suspended");
    expect((await send("charge.dispute.closed", dispute(`pi_${o.sid}`, "won"))).status).toBe(200); expect(await access()).toBe("active");
    const other = await send("charge.dispute.created", dispute("pi_elsewhere")); expect(other.status).toBe(200); expect((await other.json()).result).toBe("ignored");
  });
  it("goes live only for an owner, with a tick and a working webhook", async () => {
    await query("insert into user_roles (user_id, role) select id, 'manager' from profiles where email = 'maya@example.com' on conflict do nothing");
    await signIn("maya@example.com"); await expect(setPayments(null, form({ mode: "live", sure: "on" }))).rejects.toThrow();
    await signIn("owner@example.com");
    expect((await setPayments(null, form({ mode: "live" })))?.error).toMatch(/Tick the box/);
    expect((await setPayments(null, form({ mode: "live", sure: "on" })))?.error).toMatch(/no live webhook/);
    const url = "http://localhost:3000/api/webhooks/stripe";
    hooks = [{ url, status: "enabled", enabled_events: EVENTS.slice(1) }]; expect((await setPayments(null, form({ mode: "live", sure: "on" })))?.error).toMatch(/missing these events: checkout.session.completed/);
    hooks = [{ url, status: "disabled", enabled_events: ["*"] }]; expect((await setPayments(null, form({ mode: "live", sure: "on" })))?.error).toMatch(/no live webhook/);
    vi.stubEnv("STRIPE_LIVE_SECRET_KEY", "sk_test_oops"); expect((await setPayments(null, form({ mode: "live", sure: "on" })))?.error).toMatch(/does not hold a live key/); vi.stubEnv("STRIPE_LIVE_SECRET_KEY", KEYS.STRIPE_LIVE_SECRET_KEY);
    expect((await saveSettings(null, form({ key: "payments", mode: "live" })))?.ok).toBe(false);
    expect(await payMode()).toBe("test");
    hooks = [{ url, status: "enabled", enabled_events: EVENTS }]; expect((await setPayments(null, form({ mode: "live", sure: "on" })))?.ok).toBe(true);
    expect(await payMode()).toBe("live");
    expect((await one("select summary from admin_audit_logs where entity = 'payments' order by id desc limit 1"))?.summary).toMatch(/charged for real/);
  });
  it("charges customers with live keys, and keeps test and live customers apart", async () => {
    calls.length = 0; const owner = await signIn("owner@example.com"); await bag("morning-routine-chart"); await startCheckout(owner);
    expect(new Set(calls.map((c) => c.mode))).toEqual(new Set(["live"]));
    const p = (await one("select stripe_customer_id as live, stripe_test_customer_id as test from profiles where id = $1", [owner.id]))!; expect(p.live).toMatch(/^cus_live/); expect(p.test).toMatch(/^cus_test/);
    const u = await signIn("shopper@example.com"); await bag("bake-sale-flyer"); await startCheckout(u);
    const o = await latest(u.id); expect(o.is_test).toBe(false); expect(last("/v1/checkout/sessions").body.get("payment_intent_data[statement_descriptor_suffix]")).toBe("SUZIE PIXEL");
    // Test events, or events signed with the wrong mode's secret, never unlock a live order.
    expect((await hook("checkout.session.completed", paid(o), false, KEYS.STRIPE_LIVE_WEBHOOK_SECRET)).status).toBe(400);
    expect((await hook("checkout.session.completed", paid(o), true, KEYS.STRIPE_WEBHOOK_SECRET)).status).toBe(400);
    expect((await latest(u.id)).status).toBe("pending");
    expect((await hook("checkout.session.completed", paid(o), true, KEYS.STRIPE_LIVE_WEBHOOK_SECRET)).status).toBe(200);
    expect((await latest(u.id)).status).toBe("paid");
  });
  it("still refunds and checks live orders after switching back to test", async () => {
    const owner = await signIn("owner@example.com"); expect((await setPayments(null, form({ mode: "test" })))?.ok).toBe(true);
    const o = (await one("select o.* from orders o join profiles p on p.id = o.user_id where p.email = 'shopper@example.com' order by o.created_at desc limit 1"))!;
    calls.length = 0; await refundOrder(o.id as string, null, "requested_by_customer", owner.id);
    expect(last("/v1/refunds").mode).toBe("live");
    const pending = (await one("select id from orders where user_id = $1 and is_test = false and status = 'pending'", [owner.id]))!;
    calls.length = 0; await reconcile(pending.id as string); expect(calls[0].mode).toBe("live");
    const u = await signIn("shopper@example.com"); await bag("morning-routine-chart"); await expect(startCheckout(u)).rejects.toThrow(/not taking payments yet/);
  });
  it("closes checkout, rather than falling back, when live keys disappear", async () => {
    await query("update site_settings set value = '{\"mode\":\"live\"}' where key = 'payments'"); vi.stubEnv("STRIPE_LIVE_SECRET_KEY", "");
    const u = await signIn("shopper@example.com"); await bag("morning-routine-chart"); await expect(startCheckout(u)).rejects.toThrow(/not configured/);
  });
});
