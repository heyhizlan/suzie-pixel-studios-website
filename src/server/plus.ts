import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getCardsById, LIVE } from "./catalog";
import { one, query, tx } from "./db";
import { env, siteUrl } from "./env";
import { payMode, stripeClient } from "./payments/stripe";

export const foundingOpen = process.env.SUZIE_PLUS_FOUNDING_CLOSED !== "true";
export const plans = {
  yearly: { name: "Yearly", cents: 12000, interval: "year", description: "Just $10 a month, billed annually. Cancel anytime." },
  lifetime: { name: "Founding lifetime", cents: 24000, interval: null, description: "Keep every printable available the day you join. Printables released later are not included and are sold separately." },
} as const;
export type Plan = keyof typeof plans;
export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && Object.hasOwn(plans, value);
}

const eligible = `select p.id from products p where p.kind = 'single' and ${LIVE}
  and exists (select 1 from product_variants v where v.product_id = p.id and v.is_active and v.license_type = 'personal')`;

/** How many printables Suzie+ opens today. Shown on every page, so it is remembered for a while. */
export const libraryTotal = unstable_cache(async () =>
  (await one<{ total: number }>(`select count(*)::int as total from (${eligible}) library`))?.total ?? 0,
["v1", "library-total"], { tags: ["catalog"], revalidate: 600 });

export async function libraryPreview() {
  // Use the same eligibility rules as checkout and show a mix of categories.
  const [summary] = await query<{ total: number; samples: string[] }>(`
    with library as (${eligible})
    select (select count(*)::int from library) as total,
      array(select id from (
        select p.id, p.is_featured, p.published_at,
          row_number() over (partition by p.primary_category_id order by p.is_featured desc, p.published_at desc, p.id) as position
        from library join products p using (id)
        where exists (select 1 from product_images i where i.product_id=p.id)
      ) picks order by position, is_featured desc, published_at desc, id limit 3) as samples`);
  return { total: summary.total, samples: await getCardsById(summary.samples) };
}

export async function signup(userId: string, plan: Plan, test: boolean) {
  return tx(async q => {
    await q("select id from profiles where id = $1 for update", [userId]);
    const [existing] = await q("select * from plus_signups where user_id=$1 and is_test=$2 and not closed", [userId, test]);
    if (existing) return existing;
    const [row] = await q(`insert into plus_signups(user_id,plan,is_test,product_ids)
      values ($1,$2,$3,case when $2='lifetime' then array(${eligible}) end) returning *`, [userId, plan, test]);
    return row;
  });
}

export const billing = cache(async () => {
  const mode = await payMode();
  if (env.stripeReady(mode) !== true || !(await one("select to_regclass('public.plus_signups') as relation"))?.relation) return null;
  return stripeClient(mode);
});

// Read Stripe's current state, including renewals and cancellations, before granting access.
export const membership = cache(async (userId: string) => {
  const client = await billing();
  if (!client) return null;
  const row = await one("select * from plus_signups where user_id=$1 and is_test=$2 and not closed", [userId, !client.live]);
  if (!row?.session_id || !isPlan(row.plan)) return null;
  const session = await client.stripe.checkout.sessions.retrieve(row.session_id, {
    expand: ["subscription.latest_invoice", "payment_intent.latest_charge"],
  });
  if (session.client_reference_id !== row.id || session.livemode !== client.live) throw new Error("Invalid signup reference");
  const sub = typeof session.subscription === "object" ? session.subscription : null;
  const intent = typeof session.payment_intent === "object" ? session.payment_intent : null;
  const charge = typeof intent?.latest_charge === "object" ? intent.latest_charge : null;
  if (session.status === "expired" || sub?.status === "canceled" || sub?.status === "incomplete_expired" || charge?.refunded) {
    await query("update plus_signups set closed=true where id=$1", [row.id]);
    return null;
  }
  if (session.status === "open") return { plan: row.plan, resume: session.url, sessionId: session.id, active: false };
  const paid = session.payment_status === "paid" && session.amount_total === plans[row.plan].cents && session.currency === "usd";
  const invoice = typeof sub?.latest_invoice === "object" ? sub.latest_invoice : null;
  const active = paid && (row.plan === "lifetime"
    ? !!charge?.paid && !charge.disputed && !charge.refunded
    : sub?.status === "active" && invoice?.status === "paid" && sub.items.data[0].current_period_end > Date.now()/1000);
  return { plan: row.plan, active, since: row.signed_up_at, ids: row.product_ids as string[] | null,
    subscription: sub?.id, ending: sub?.cancel_at_period_end, end: sub?.items.data[0]?.current_period_end };
});

export async function plusLibrary(userId: string) {
  const member = await membership(userId).catch(() => {
    // Stripe outages must not block downloads that were bought separately.
    console.warn("Could not verify Suzie+ access");
    return null;
  });
  if (!member?.active) return [];
  const products = member.plan === "lifetime"
    ? (member.ids ?? []).map(id => ({ id }))
    : await query<{id: string}>(eligible);
  return products.map(({ id }) => ({ product_id: id, license_type: "personal", source: "plus", granted_at: member.since, number: null, order_id: null }));
}

export async function startCheckout(user: { id: string; email: string }, plan: Plan) {
  const client = await billing();
  if (!client) return "/suzie-plus?preview=1";
  const current = await membership(user.id);
  if (current) return current.resume || "/suzie-plus";
  if (plan === "lifetime" && !foundingOpen) return "/suzie-plus";
  const row = await signup(user.id, plan, !client.live);
  if (row.plan !== plan) return "/suzie-plus";
  const price = plans[plan];
  const session = await client.stripe.checkout.sessions.create({
    client_reference_id: row.id, customer_email: user.email,
    mode: price.interval ? "subscription" : "payment",
    allowed_payment_method_types: ["card"],
    line_items: [{ quantity: 1, price_data: {
      currency: "usd", unit_amount: price.cents, product_data: { name: "Suzie+ " + price.name },
      ...(price.interval ? { recurring: { interval: price.interval } } : {}),
    } }],
    success_url: siteUrl() + "/suzie-plus", cancel_url: siteUrl() + "/suzie-plus",
  }, { idempotencyKey: "plus-" + row.id });
  await query("update plus_signups set session_id=$2 where id=$1", [row.id, session.id]);
  return session.url!;
}
