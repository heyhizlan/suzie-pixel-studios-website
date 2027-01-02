import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { asUser, one, query, tx } from "@/server/db";
import { createOrder, fulfilOrder, handlePaymentEvent, refundOrder, claimFree, CheckoutError } from "@/server/orders";
import { loadLines, mergeCarts, summarise, addToCart } from "@/server/cart";
import { deliver, deliverMany } from "@/server/downloads";
import { registerLicenses } from "@/server/licenses";
import { env } from "@/server/env";
import { getLibrary, getOrder, getOrders, getOwned, setWish, getWishlistIds } from "@/server/account";
import { listProducts, suggest, getBestsellers, getFacets } from "@/server/catalog";
import { sha256 } from "@/server/security";

type U = { id: string; email: string; firstName: string };
let n = 0;
const newUser = async (): Promise<U> => { const email = `t${++n}@example.com`; const u = await one("insert into auth.users (email, raw_user_meta_data) values ($1, '{\"first_name\":\"Test\"}') returning id", [email]); return { id: u!.id, email, firstName: "Test" }; };
const variant = async (slug: string, lic = "personal") => (await one("select v.id from product_variants v join products p on p.id = v.product_id where p.slug = $1 and v.license_type = $2", [slug, lic]))!.id as string;
const pid = async (slug: string) => (await one("select id from products where slug = $1", [slug]))!.id as string;
const cartFor = async (u: U, slugs: string[]) => { const c = await one("insert into carts (user_id) values ($1) on conflict (user_id) do update set updated_at = now() returning id", [u.id]); for (const s of slugs) await query("insert into cart_items (cart_id, variant_id) values ($1,$2) on conflict do nothing", [c!.id, await variant(s)]); return c!.id as string; };
const place = async (u: U, slugs: string[], code: string | null = null) => {
  const cart = await cartFor(u, slugs), o = await tx((q) => createOrder(q, cart, code, u, true)), sid = `cs_demo_${o.id.slice(0, 16)}`;
  await query("insert into payments (order_id, provider, checkout_session_id, amount_minor, currency) values ($1,'demo',$2,$3,'USD')", [o.id, sid, o.total]);
  const send = (type: string, over: object = {}, id = `evt_${Math.random()}`) => handlePaymentEvent({ id, type, created: 1, livemode: false, data: { object: { id: sid, metadata: { order_id: o.id }, payment_intent: `pi_${sid}`, payment_status: "paid", currency: "usd", amount_total: o.total, total_details: { amount_tax: 0 }, ...over } } } as unknown as Stripe.Event, "demo");
  return { ...o, sid, cart, send };
};
const status = async (id: string) => (await one("select status from orders where id = $1", [id]))!.status;
const active = async (u: U) => (await getLibrary(u.id)).map((l) => l.slug).sort();

describe("the shop", () => {
  beforeAll(async () => { await query("select 1"); });

  it("lists, filters and searches the catalogue", async () => {
    const all = await listProducts({});
    expect(all.total).toBe(37);
    expect((await listProducts({ category: "teacher-appreciation" })).items.length).toBeGreaterThan(3);
    expect((await listProducts({ editable: "yes", kind: "single" })).items.every((i) => i.isEditable)).toBe(true);
    expect((await listProducts({ free: true })).total).toBe(3);
    const cheap = await listProducts({ min: 100, max: 400, sort: "price-asc" });
    expect(cheap.items.every((i) => i.price >= 100 && i.price <= 400)).toBe(true);
    expect((await suggest("donuts")).items[0].slug).toBe("donut-staff-appreciation-sign");
    const typo = await suggest("calender"); expect(typo.items.length).toBeGreaterThan(0);
    expect((await suggest("zzzzqq")).items).toHaveLength(0);
    expect((await getFacets()).grades[0]).toBe("Preschool");
    expect((await getBestsellers(8, true)).length).toBeGreaterThan(3);
    expect(await getBestsellers(8, false)).toHaveLength(0); // demo orders never count as real sales
  });

  it("merges a guest bag into the account bag without duplicates", async () => {
    const u = await newUser(), hash = await sha256("guest-token");
    const own = await cartFor(u, ["morning-routine-chart"]);
    const g = await one("insert into carts (guest_token_hash) values ($1) returning id", [hash]);
    for (const s of ["morning-routine-chart", "bake-sale-flyer"]) await query("insert into cart_items (cart_id, variant_id) values ($1,$2)", [g!.id, await variant(s)]);
    await tx((q) => mergeCarts(q, hash, u.id));
    expect((await loadLines(query, own, u.id)).map((l) => l.slug).sort()).toEqual(["bake-sale-flyer", "morning-routine-chart"]);
    expect(await one("select 1 from carts where guest_token_hash = $1", [hash])).toBeNull();
  });

  it("keeps a guest bag between requests and refuses duplicates", async () => {
    const v = await variant("kindness-award-certificate");
    expect((await addToCart(v)).added).toBe(true);
    expect((await addToCart(v)).added).toBe(false);
  });

  it("unlocks several products only after the payment event", async () => {
    const u = await newUser(), o = await place(u, ["morning-routine-chart", "bake-sale-flyer"]);
    expect(await active(u)).toEqual([]);
    expect(await o.send("checkout.session.completed")).toBe("processed");
    expect(await status(o.id)).toBe("paid");
    expect(await active(u)).toEqual(["bake-sale-flyer", "morning-routine-chart"]);
    expect((await loadLines(query, o.cart, u.id)).length).toBe(0);
    expect((await one("select count(*)::int as n from email_outbox where dedupe_key = $1", [`order:${o.id}:confirmation`]))!.n).toBe(1);
  });

  it("treats a repeated webhook, and a second event for the same order, as one purchase", async () => {
    const u = await newUser(), o = await place(u, ["tooth-fairy-letter"]);
    const [a, b] = [await o.send("checkout.session.completed", {}, "evt_same"), await o.send("checkout.session.completed", {}, "evt_same")];
    expect([a, b]).toEqual(["processed", "duplicate"]);
    await o.send("checkout.session.async_payment_succeeded", {}, "evt_other");
    expect((await one("select count(*)::int as n from entitlements where order_id = $1", [o.id]))!.n).toBe(1);
    expect((await one("select count(*)::int as n from email_outbox where dedupe_key like $1", [`order:${o.id}%`]))!.n).toBe(1);
  });

  it("does not unlock anything for failed, expired, unpaid or mismatched payments", async () => {
    for (const [type, over, want] of [["payment_intent.payment_failed", { last_payment_error: { message: "Declined" } }, "pending"], ["checkout.session.expired", {}, "cancelled"], ["checkout.session.completed", { payment_status: "unpaid" }, "processing"], ["checkout.session.async_payment_failed", {}, "failed"], ["checkout.session.completed", { amount_total: 1 }, "pending"], ["checkout.session.completed", { currency: "myr" }, "pending"]] as const) {
      const u = await newUser(), o = await place(u, ["weekly-teacher-planner"]);
      await o.send(type, over);
      expect(await status(o.id), type).toBe(want);
      expect(await active(u), type).toEqual([]);
    }
  });

  it("fulfils a delayed payment once the bank confirms", async () => {
    const u = await newUser(), o = await place(u, ["birthday-crown-craft"]);
    await o.send("checkout.session.completed", { payment_status: "unpaid" });
    await o.send("checkout.session.async_payment_succeeded");
    expect(await active(u)).toEqual(["birthday-crown-craft"]);
  });

  it("delivers bundle contents from the purchase-time snapshot, and blocks buying it twice", async () => {
    const u = await newUser(), o = await place(u, ["calm-days-routine-bundle"]);
    await query("delete from bundle_items where bundle_id = $1 and product_id = $2", [await pid("calm-days-routine-bundle"), await pid("feelings-check-in-poster")]);
    await o.send("checkout.session.completed");
    expect(await active(u)).toEqual(["bedtime-routine-chart", "feelings-check-in-poster", "morning-routine-chart"]);
    expect((await getOwned(u.id))[await pid("calm-days-routine-bundle")]).toEqual(["personal"]);
    await expect(place(u, ["calm-days-routine-bundle"])).rejects.toThrow(CheckoutError);
    await expect(place(u, ["bedtime-routine-chart"])).rejects.toThrow(/already own/);
  });

  it("keeps an individually bought product when the bundle that also held it is refunded", async () => {
    const u = await newUser();
    const single = await place(u, ["coffee-teacher-appreciation-sign"]); await single.send("checkout.session.completed");
    const bundle = await place(u, ["teacher-appreciation-week-bundle"]); await bundle.send("checkout.session.completed");
    expect((await active(u)).length).toBe(4);
    await refundOrder(bundle.id, null, "test", u.id);
    expect(await active(u)).toEqual(["coffee-teacher-appreciation-sign"]);
  });

  it("removes access after a full refund and only the refunded item after a partial one", async () => {
    const u = await newUser(), o = await place(u, ["tooth-fairy-letter", "bake-sale-flyer"]); await o.send("checkout.session.completed");
    const item = await one("select id from order_items where order_id = $1 and product_slug = 'tooth-fairy-letter'", [o.id]);
    expect(await refundOrder(o.id, [item!.id], "wrong one", u.id)).toBe(300);
    expect(await active(u)).toEqual(["bake-sale-flyer"]);
    expect(await status(o.id)).toBe("partially_refunded");
    await o.send("charge.refunded", { payment_intent: `pi_${o.sid}`, amount_refunded: o.total, refunded: true });
    expect(await active(u)).toEqual([]);
    const file = await one("select f.id from product_files f where product_id = $1", [await pid("bake-sale-flyer")]);
    expect(await deliver(u.id, file!.id)).toEqual({ ok: false, problem: "not-yours" });
  });

  it("pauses downloads during a dispute and restores them when it is won", async () => {
    const u = await newUser(), o = await place(u, ["family-meal-planner"]); await o.send("checkout.session.completed");
    await o.send("charge.dispute.created", { payment_intent: `pi_${o.sid}` }); expect(await active(u)).toEqual([]);
    await o.send("charge.dispute.closed", { payment_intent: `pi_${o.sid}`, status: "won" }); expect(await active(u)).toEqual(["family-meal-planner"]);
  });

  it("applies codes from the database, never more than one discount", async () => {
    const u = await newUser(), cart = await cartFor(u, ["alphabet-tracing-worksheets", "weekly-teacher-planner", "pta-event-bundle"]);
    const c = await summarise(query, cart, u.id, "hello10");
    expect([c.subtotal, c.discount]).toEqual([3300, 330]);
    expect((await summarise(query, cart, u.id, null)).discount).toBe(300);
    expect((await summarise(query, cart, u.id, "NOPE")).codeMessage).toMatch(/not valid/);
    const o = await tx((q) => createOrder(q, cart, "HELLO10", u, true));
    expect((await one("select sum(total_minor)::int as s from order_items where order_id = $1", [o.id]))!.s).toBe(2970);
  });

  it("streams a file to its owner, reports a missing one, and enforces the limit", async () => {
    const u = await newUser(); await claimFree(u.id, await pid("kindness-bingo")); await claimFree(u.id, await pid("kindness-bingo"));
    expect(await active(u)).toEqual(["kindness-bingo"]);
    const f = (await one("select id from product_files where product_id = $1", [await pid("kindness-bingo")]))!.id;
    expect(await deliver(u.id, f)).toEqual({ ok: false, problem: "no-license" });
    expect(await registerLicenses(u.id, [await pid("kindness-bingo")], "Room 12")).toBe(true);
    const ok = await deliver(u.id, f);
    expect(ok.ok && ok.response.headers.get("content-disposition")).toContain("kindness-bingo.pdf");
    expect(ok.ok && (await ok.response.text()).startsWith("%PDF")).toBe(true);
    await query("update product_file_versions set storage_ref = 'missing/0' where product_file_id = $1", [f]);
    expect(await deliver(u.id, f)).toEqual({ ok: false, problem: "missing" });
    expect((await getLibrary(u.id))[0].files[0].ready).toBe(false);
    let last; for (let i = 0; i < 15; i++) last = await deliver(u.id, f);
    expect(last).toEqual({ ok: false, problem: "too-many" });
    await expect(claimFree(u.id, await pid("bake-sale-flyer"))).rejects.toThrow(CheckoutError);
  });

  it("keeps one license per project, and gives a new project its own number", async () => {
    const u = await newUser(), other = await newUser(), id = await pid("kindness-bingo"); await claimFree(u.id, id);
    for (const p of ["Room 12", "room 12", "Summer fair"]) expect(await registerLicenses(u.id, [id], p)).toBe(true);
    const mine = (await getLibrary(u.id))[0].licenses;
    expect(mine.map((l) => l.project).sort()).toEqual(["Room 12", "Summer fair"]);
    expect(new Set(mine.map((l) => l.number)).size).toBe(2); expect(mine[0].number).toMatch(/^SPL(-[2-9A-Z]{4}){3}$/);
    expect(await registerLicenses(other.id, [id], "Not mine")).toBe(false);
    expect(await registerLicenses(u.id, [id, await pid("bake-sale-flyer")], "Half mine")).toBe(false);
    expect(await asUser(other.id, (q) => q("select * from licenses"))).toHaveLength(0);
    await expect(asUser(u.id, (q) => q("insert into licenses (number, user_id, product_id, project, license_type) values ('x',$1,$2,'x','personal')", [u.id, id]))).rejects.toThrow(/permission denied/);
  });

  it("checks for bots on free files only", async () => {
    const u = await newUser(), o = await place(u, ["bake-sale-flyer"]); await o.send("checkout.session.completed"); await claimFree(u.id, await pid("kindness-bingo"));
    const file = async (slug: string) => (await one("select id from product_files where product_id = $1", [await pid(slug)]))!.id as string;
    await registerLicenses(u.id, [await pid("bake-sale-flyer"), await pid("kindness-bingo")], "Fair");
    const keys = vi.spyOn(env, "turnstile").mockReturnValue({ siteKey: "k", secret: "s" }), net = vi.spyOn(globalThis, "fetch").mockImplementation(async (_, init) => Response.json({ success: JSON.parse(String(init!.body)).response === "good" }));
    try {
      await query("update product_file_versions v set storage_ref = 'kindness-bingo/0' from product_files f where f.id = v.product_file_id and f.product_id = $1", [await pid("kindness-bingo")]);
      for (const t of [null, "bad"]) expect(await deliver(u.id, await file("kindness-bingo"), t)).toEqual({ ok: false, problem: "bot-check" });
      expect((await deliver(u.id, await file("kindness-bingo"), "good")).ok).toBe(true);
      net.mockClear(); expect((await deliver(u.id, await file("bake-sale-flyer"))).ok).toBe(true); expect(net).not.toHaveBeenCalled();
    } finally { keys.mockRestore(); net.mockRestore(); }
  });

  it("puts paid printables in one readable ZIP, names what is missing, and leaves free claims out", async () => {
    const u = await newUser(), o = await place(u, ["bake-sale-flyer", "tooth-fairy-letter", "family-meal-planner"]); await o.send("checkout.session.completed"); await claimFree(u.id, await pid("kindness-bingo"));
    const ids = await Promise.all(["bake-sale-flyer", "tooth-fairy-letter", "family-meal-planner"].map(pid));
    expect(await deliverMany(u.id, ids)).toEqual({ ok: false, problem: "no-license" });
    await registerLicenses(u.id, [...ids, await pid("kindness-bingo")], "Autumn fair");
    expect(await deliverMany(u.id, [...ids, await pid("kindness-bingo")])).toEqual({ ok: false, problem: "not-yours" });
    expect(await deliverMany((await newUser()).id, ids)).toEqual({ ok: false, problem: "not-yours" });
    const [was] = await query("select v.id, v.storage_ref from product_file_versions v join product_files f on f.id = v.product_file_id where f.product_id = $1 and v.is_current", [ids[2]]);
    await query("update product_file_versions set storage_ref = 'missing/0' where id = $1", [was.id]);
    try {
      const r = await deliverMany(u.id, ids); if (!r.ok) throw new Error(r.problem);
      const dir = mkdtempSync(join(tmpdir(), "zip-")), zip = join(dir, "a.zip"); writeFileSync(zip, new Uint8Array(await r.response.arrayBuffer()));
      // Python checks every checksum and unpacks it, so this is a second opinion on the format.
      const names = JSON.parse(execFileSync("python3", ["-I", "-c", "import sys,zipfile,json; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; z.extractall(sys.argv[2]); print(json.dumps(z.namelist()))", zip, dir], { encoding: "utf8" })) as string[];
      expect(names.filter((n) => n.endsWith(".pdf")).length).toBeGreaterThanOrEqual(2); expect(names).toContain("Not included.txt");
      expect(readFileSync(join(dir, names.find((n) => n.endsWith(".pdf"))!), "utf8").startsWith("%PDF")).toBe(true);
    } finally { await query("update product_file_versions set storage_ref = $2, status = 'ok' where id = $1", [was.id, was.storage_ref]); }
  });

  it("never shows one customer another customer's purchases", async () => {
    const a = await newUser(), b = await newUser(), o = await place(a, ["volunteer-sign-up-sheet"]); await o.send("checkout.session.completed");
    expect(await getOrders(b.id)).toHaveLength(0); expect(await getOrder(b.id, o.id)).toBeNull(); expect((await getOrder(a.id, o.id))!.items).toHaveLength(1);
    expect(await getLibrary(b.id)).toHaveLength(0);
    const f = (await one("select id from product_files where product_id = $1", [await pid("volunteer-sign-up-sheet")]))!.id;
    expect(await deliver(b.id, f)).toEqual({ ok: false, problem: "not-yours" });
    await setWish(a.id, await pid("bake-sale-flyer"), true); expect(await getWishlistIds(b.id)).toHaveLength(0);
    await expect(asUser(b.id, (q) => q("insert into wishlists (user_id, product_id) select $1, id from products limit 1", [a.id]))).rejects.toThrow(/row-level security/);
    for (const t of ["product_file_versions", "payment_events", "user_roles", "admin_audit_logs", "email_outbox", "carts", "discount_codes"]) await expect(asUser(b.id, (q) => q(`select * from ${t}`)), t).rejects.toThrow(/permission denied/);
    await expect(asUser(b.id, (q) => q("insert into entitlements (user_id, product_id, source) select $1, id, 'free' from products limit 1", [b.id]))).rejects.toThrow(/permission denied/);
    await expect(asUser(b.id, (q) => q("update profiles set stripe_customer_id = 'x'"))).rejects.toThrow(/permission denied/);
  });

  it("counts one purchase when the same payment message arrives several times at once", async () => {
    const u = await newUser(), o = await place(u, ["morning-routine-chart"]), id = `evt_race_${Math.random()}`;
    await Promise.all([1, 2, 3, 4].map(() => o.send("checkout.session.completed", {}, id)));
    expect((await query("select id from entitlements where order_id = $1", [o.id])).length).toBe(1);
    expect((await query("select id from email_outbox where dedupe_key like $1", [`%${o.id}%`])).length).toBe(1);
  });

  it("is safe when fulfilment runs twice", async () => {
    const u = await newUser(), o = await place(u, ["monthly-calendar-2027"]);
    expect([await tx((q) => fulfilOrder(q, o.id)), await tx((q) => fulfilOrder(q, o.id))]).toEqual([true, false]);
  });
});
