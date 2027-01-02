import { describe, expect, it, vi, afterEach } from "vitest";
import { allocate, price, type Discount, type PriceLine } from "@/server/pricing";
import { formatMoney, parseMoney } from "@/lib/money";
import { safePath, slugify } from "@/lib/util";
import { demoAllowed, env } from "@/server/env";
import { driveIdFrom } from "@/server/storage/google-drive";
import { stripeClient, verifyStripeEvent } from "@/server/payments/stripe";
import { sourceOf } from "@/server/analytics";
import { sniffImage } from "@/server/media";
import { friendly } from "@/server/auth/supabase";

import { splitDescription } from "@/lib/describe";
const line = (unit: number, i = 0, cat = "a"): PriceLine => ({ variantId: `v${i}`, productId: `p${i}`, categoryIds: [cat], unit, list: unit });
const d = (o: Partial<Discount>): Discount => ({ id: "d", code: "X", description: "", kind: "percent", value: 10, isAutomatic: false, minSubtotal: 0, scope: "all", categoryIds: [], productIds: [], ...o });
afterEach(() => vi.unstubAllEnvs());

describe("prices", () => {
  it("splits discounts so the cents always add up", () => {
    for (let i = 0; i < 400; i++) {
      const w = Array.from({ length: 1 + (i % 6) }, (_, k) => 1 + ((i * 37 + k * 91) % 997)), sum = w.reduce((a, b) => a + b, 0), a = (i * 53) % (sum + 1), out = allocate(a, w);
      expect(out.reduce((x, y) => x + y, 0)).toBe(a);
      out.forEach((x, k) => expect(x).toBeLessThanOrEqual(w[k]));
    }
  });
  it("picks the single best discount and respects scope and minimum", () => {
    const lines = [line(1000, 0, "a"), line(500, 1, "b")];
    const t = price(lines, [d({ id: "1", value: 10 }), d({ id: "2", kind: "fixed", value: 400, scope: "categories", categoryIds: ["b"] }), d({ id: "3", value: 90, minSubtotal: 9999 })]);
    expect([t.applied?.id, t.discount, t.total, t.perLine.v0, t.perLine.v1]).toEqual(["2", 400, 1100, 0, 400]);
    expect(price([line(300)], [d({ kind: "fixed", value: 5000 })]).total).toBe(0);
  });
  it("reads and writes money without floats leaking through", () => {
    expect([parseMoney("4.50"), parseMoney("$1,204.5"), parseMoney("0"), parseMoney("-1"), parseMoney("abc"), parseMoney("1.999"), parseMoney("19.99")]).toEqual([450, 120450, 0, null, null, null, 1999]);
    expect([formatMoney(450), formatMoney(500, "JPY")]).toEqual(["$4.50", "¥500"]);
  });
});
describe("safety", () => {
  it("refuses open redirects", () => { for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "/a\nb"]) expect(safePath(bad, "/ok"), bad).toBe("/ok"); expect(safePath("/account/orders?x=1")).toBe("/account/orders?x=1"); });
  it("never allows demo adapters in production", () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("DATABASE_URL", ""); vi.stubEnv("SITE_URL", "https://suziepixel.example"); vi.stubEnv("ALLOW_DEMO_ADAPTERS", "true");
    expect(demoAllowed()).toBe(false); for (const f of [env.database, env.auth, env.stripe, env.drive, env.media, env.email]) expect(f).toThrow(/not configured/);
    vi.stubEnv("SITE_URL", "http://localhost:3000"); vi.stubEnv("ALLOW_DEMO_ADAPTERS", ""); expect(demoAllowed()).toBe(false);
  });
  it("refuses a Stripe key in the wrong slot", () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_x"); expect(() => stripeClient("test")).toThrow(/not configured/); expect(() => stripeClient("live")).toThrow(/not configured/);
    vi.stubEnv("STRIPE_LIVE_SECRET_KEY", "sk_test_x"); vi.stubEnv("STRIPE_LIVE_WEBHOOK_SECRET", "whsec_x"); expect(() => stripeClient("live")).toThrow(/not configured/);
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x"); expect(stripeClient("test")!.live).toBe(false);
  });
  it("rejects unsigned and tampered webhooks", async () => { await expect(verifyStripeEvent("{}", "t=1,v1=abc", "whsec_test")).rejects.toThrow(); });
});
describe("helpers", () => {
  it("makes slugs", () => { expect(slugify("Teacher's Day: Coffee & Donuts!")).toBe("teachers-day-coffee-and-donuts"); });
  it("reads Drive links", () => { expect(driveIdFrom("https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view?usp=sharing")).toBe("1AbCdEfGhIjKlMn"); expect(driveIdFrom("https://drive.google.com/open?id=1AbCdEfGhIjKlMn")).toBe("1AbCdEfGhIjKlMn"); expect(driveIdFrom("nope")).toBeNull(); });
  it("names traffic sources", () => { expect([sourceOf("https://www.pinterest.com/x", ""), sourceOf("", ""), sourceOf("https://www.google.co.uk/", ""), sourceOf("http://localhost:3000/shop", ""), sourceOf("", "instagram")]).toEqual(["Pinterest", "Direct", "Google", "Direct", "Instagram"]); });
  it("recognises images by content", () => { expect(sniffImage(new Uint8Array([0xff, 0xd8, 1]))).toBe("image/jpeg"); expect(sniffImage(new TextEncoder().encode("<svg onload=x>"))).toBeNull(); });
});

describe("sign-in messages", () => {
  // Codes and wording as the hosted project returned them on 31 December 2026.
  it("blames the address for a bad address and the code for a bad code", () => {
    expect(friendly({ code: "email_address_invalid", message: 'Email address "shopper@example.test" is invalid' })).toMatch(/email address/);
    expect(friendly({ code: "otp_expired", message: "Token has expired or is invalid" })).toMatch(/code is not right/);
  });
});

describe("splitDescription", () => {
  it("keeps the opening, lifts out what the buyer gets and joins the policies at the end", () => {
    const d = splitDescription("Hello.\n\nMore.\n\n## Shop policies\n\nNo refunds.\n\n## You will receive\n\n- 1 PDF\n\n## You may not\n\n- Resell\n\n## Perfect for\n\n- Classrooms");
    expect(d.intro).toBe("Hello.\n\nMore.");
    expect(d.receive).toEqual({ title: "You will receive", text: "- 1 PDF" });
    expect(d.rest).toEqual([{ title: "Perfect for", text: "- Classrooms" }, { title: "Shop policies", text: "No refunds.\n\n### You may not\n\n- Resell" }]);
  });
  it("leaves a plain description whole", () => expect(splitDescription("Just text.")).toEqual({ intro: "Just text.", receive: null, rest: [] }));
});
