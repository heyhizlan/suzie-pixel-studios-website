import { expect, it, vi } from "vitest";
import { one, query } from "@/server/db";
import { signup, plusLibrary } from "@/server/plus";
import { getLibrary } from "@/server/account";
import { env } from "@/server/env";
import * as payments from "@/server/payments/stripe";

it("freezes founding access and keeps standalone purchases after a subscription ends", async () => {
  const user = await one("insert into auth.users(email) values ('plus@example.com') returning id");
  const id = user!.id;
  const [a, b] = await query("select id from products where kind='single' and status='published' limit 2");
  await query("update products set status='draft' where id=$1", [b.id]);
  const row = await signup(id, "lifetime", true);
  await query("update products set status='published' where id=$1", [b.id]);
  expect(row.product_ids).toContain(a.id);
  expect(row.product_ids).not.toContain(b.id);
  expect((await signup(id, "monthly", true)).id).toBe(row.id);
  await query("update plus_signups set session_id='cs_test_plus' where id=$1", [row.id]);
  const session = { client_reference_id: row.id, livemode: false, currency: "usd", payment_status: "paid", amount_total: 18900,
    payment_intent: { latest_charge: { paid: true } }, subscription: { status: "active", latest_invoice: { status: "paid" }, items: { data: [{ current_period_end: 2200000000 }] } } };
  vi.spyOn(env, "stripeReady").mockReturnValue(true);
  vi.spyOn(payments, "stripeClient").mockReturnValue({ live: false, stripe: { checkout: { sessions: { retrieve: async () => session } } } } as unknown as ReturnType<typeof payments.stripeClient>);
  try {
    expect((await plusLibrary(id)).map(p => p.product_id)).not.toContain(b.id);
    await query("update plus_signups set plan='monthly',product_ids=null where id=$1", [row.id]);
    session.amount_total = 1990;
    expect((await plusLibrary(id)).map(p => p.product_id)).toContain(b.id);
    await query("insert into entitlements (user_id,product_id,source) values ($1,$2,'admin')", [id,a.id]);
    session.subscription.status = "canceled";
    expect((await getLibrary(id)).map(p => p.productId)).toEqual([a.id]);
  } finally {
    vi.restoreAllMocks();
  }
});
