import "server-only";
import type Stripe from "stripe";
import { env, siteUrl } from "./env";
import { one, query, tx, type Sql } from "./db";
import { HAS_FILE, monthlyFreeIds } from "./freebies";
import { loadLines, summarise, usableDiscounts, cartRef } from "./cart";
import { getFx } from "./currency";
import { price } from "./pricing";
import { productPath } from "@/lib/util";
import { minimum, type Fx } from "@/lib/currencies";
import { formatMoney, minorFactor } from "@/lib/money";
import { reportRefund } from "./analytics";
import { queueEmail, flushOutbox } from "./email";
import { orderConfirmation, refundConfirmation } from "./email/templates";
import { randomToken } from "./security";
import { modeOf, payMode, stripeClient } from "./payments/stripe";
import type { CurrentUser } from "./auth";

export class CheckoutError extends Error {}
const note = (q: Sql, orderId: string, type: string, message: string, actor: string | null = null) => q("insert into order_events (order_id, type, message, actor_id) values ($1,$2,$3,$4)", [orderId, type, message, actor]);

// ── placing an order ────────────────────────────────────────────────────────
/** Builds the order from the database only. The browser never sends a price. */
export async function createOrder(q: Sql, cartId: string, code: string | null, user: { id: string; email: string; firstName: string }, isTest: boolean, fx: Fx = null) {
  await q("select id from carts where id = $1 for update", [cartId]);
  const lines = await loadLines(q, cartId, user.id, fx);
  if (!lines.length) throw new CheckoutError("Your bag is empty.");
  const cart = await summarise(q, cartId, user.id, code, fx);
  if (cart.notices.length) throw new CheckoutError(cart.notices[0]);
  // Nobody pays for something that has nothing to download yet.
  const [empty] = await q(`select p.name from products p where p.id = any($1::uuid[]) and exists (
      select 1 from (select p.id where p.kind = 'single' union all select b.product_id from bundle_items b where b.bundle_id = p.id and p.kind = 'bundle') x(id)
      where not exists (select 1 from product_files f join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = x.id)) limit 1`, [lines.map((l) => l.productId)]);
  if (empty) throw new CheckoutError(`${empty.name} is not ready to download yet. Remove it to continue.`);
  if (new Set(lines.map((l) => l.currency)).size > 1) throw new CheckoutError("Your bag mixes currencies. Please check out one currency at a time.");
  const t = price(lines, await usableDiscounts(q, user.id, code, fx)), currency = lines[0].currency;
  if (t.total > 0 && t.total < minimum(currency)) throw new CheckoutError(`Card payments start at ${formatMoney(minimum(currency), currency)}. Add one more printable to continue.`);
  const [o] = await q(
    `insert into orders (user_id, email, customer_name, currency, subtotal_minor, discount_minor, total_minor, discount_id, discount_snapshot, is_test, fx_rate) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::numeric) returning id, number`,
    [user.id, user.email, user.firstName, currency, t.subtotal, t.discount, t.total, t.applied?.id ?? null, t.applied ? JSON.stringify({ code: t.applied.code, description: t.applied.description, kind: t.applied.kind, value: t.applied.value }) : null, isTest, fx?.rate ?? 1]);
  for (const l of lines) {
    const bundle = l.kind === "bundle" ? await q("select p.id, p.name, p.slug from bundle_items b join products p on p.id = b.product_id where b.bundle_id = $1 order by b.position", [l.productId]) : null;
    if (bundle && !bundle.length) throw new CheckoutError(`${l.name} is being updated. Remove it to continue.`);
    await q(`insert into order_items (order_id, product_id, variant_id, kind, product_name, product_slug, variant_name, license_type, image_url, unit_price_minor, list_price_minor, discount_minor, total_minor, currency, bundle_snapshot)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb)`,
      [o.id, l.productId, l.variantId, l.kind, l.name, l.slug, l.variantName, l.licenseType, l.image, l.unit, l.list, t.perLine[l.variantId], l.unit - t.perLine[l.variantId], currency, bundle && JSON.stringify(bundle)]);
  }
  await note(q, o.id, "created", "Checkout started");
  return { id: o.id as string, number: o.number as string, total: t.total, currency, lines, discount: t.discount };
}

export async function startCheckout(user: CurrentUser): Promise<string> {
  const cart = await cartRef();
  if (!cart) throw new CheckoutError("Your bag is empty.");
  const sc = stripeClient(await payMode()); // throws when nothing usable is configured
  // Anyone can "pay" with Stripe's public test card, so on a real shop test mode is for staff only.
  if (sc && !sc.live && !user.roles.length) throw new CheckoutError("The shop is not taking payments yet. Your bag is saved.");
  const fx = await getFx(), order = await tx((q) => createOrder(q, cart.id, cart.code, user, !sc?.live, fx));

  if (order.total === 0) {
    await tx(async (q) => {
      await q("insert into payments (order_id, provider, status, amount_minor, currency) values ($1,'none','succeeded',0,$2)", [order.id, order.currency]);
      await fulfilOrder(q, order.id);
    });
    await flushOutbox();
    return `/checkout/success?order=${order.id}`;
  }
  if (!sc) {
    const sid = `cs_demo_${randomToken(16)}`;
    await query("insert into payments (order_id, provider, checkout_session_id, amount_minor, currency) values ($1,'demo',$2,$3,$4)", [order.id, sid, order.total, order.currency]);
    return `/dev/checkout/${sid}`;
  }

  const { stripe } = sc;
  // Close this customer's earlier unpaid checkouts so two open tabs cannot both be paid.
  for (const p of await query("select p.checkout_session_id as sid from payments p join orders o on o.id = p.order_id where o.user_id = $1 and o.status = 'pending' and o.id <> $2 and p.provider = 'stripe' and o.is_test = $3", [user.id, order.id, !sc.live]))
    await stripe.checkout.sessions.expire(p.sid).catch(() => {});
  const column = sc.live ? "stripe_customer_id" : "stripe_test_customer_id";
  let customer = (await one(`select ${column} as id from profiles where id = $1`, [user.id]))?.id as string | null;
  if (!customer) {
    customer = (await stripe.customers.create({ email: user.email, name: user.firstName || undefined, metadata: { user_id: user.id } }, { idempotencyKey: `customer:${user.id}` })).id;
    await query(`update profiles set ${column} = $2 where id = $1`, [user.id, customer]);
  }
  const coupon = order.discount ? await stripe.coupons.create({ amount_off: order.discount, currency: order.currency.toLowerCase(), duration: "once", max_redemptions: 1, name: "Shop discount" }, { idempotencyKey: `coupon:${order.id}` }) : null;
  const image = (u: string | null) => (u && siteUrl().startsWith("https") ? [u.startsWith("/") ? siteUrl() + u : u] : undefined);
  const session = await stripe.checkout.sessions.create({
    mode: "payment", customer, client_reference_id: order.id, metadata: { order_id: order.id, order_number: order.number },
    // No payment_method_types: Stripe offers whatever the account, currency and country allow (cards, wallets, FPX for MYR …).
    line_items: order.lines.map((l) => ({ quantity: 1, price_data: { currency: l.currency.toLowerCase(), unit_amount: l.unit, tax_behavior: "exclusive" as const, product_data: { name: l.name, description: `${l.variantName} license. Digital download, nothing is shipped.`, images: image(l.image), ...(env.stripeTax() ? { tax_code: "txcd_10501000" } : {}) } } })),
    adaptive_pricing: { enabled: false }, // the shop already picked the currency, so Stripe must not convert it again
    discounts: coupon ? [{ coupon: coupon.id }] : undefined,
    automatic_tax: { enabled: env.stripeTax() }, ...(env.stripeTax() ? { customer_update: { address: "auto" as const } } : {}),
    payment_intent_data: { metadata: { order_id: order.id, order_number: order.number }, statement_descriptor_suffix: "SUZIE PIXEL" }, // so buyers recognise it on their card statement
    success_url: `${siteUrl()}/checkout/success?order=${order.id}`, cancel_url: `${siteUrl()}/cart?cancelled=1`,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
  }, { idempotencyKey: `session:${order.id}` });
  await query("insert into payments (order_id, provider, checkout_session_id, amount_minor, currency) values ($1,'stripe',$2,$3,$4)", [order.id, session.id, order.total, order.currency]);
  return session.url!;
}

// ── fulfilment ──────────────────────────────────────────────────────────────
/** Safe to call any number of times: only the first call for an unpaid order does anything. */
export async function fulfilOrder(q: Sql, orderId: string, paid?: { total: number; tax: number }): Promise<boolean> {
  const [o] = await q("select * from orders where id = $1 for update", [orderId]);
  if (!o) throw new Error(`Order ${orderId} not found`);
  if (!["pending", "processing", "failed", "cancelled"].includes(o.status)) return false;
  await q("update orders set status = 'paid', paid_at = now(), tax_minor = $2, total_minor = $3 where id = $1", [orderId, paid?.tax ?? 0, paid?.total ?? o.total_minor]);
  if (o.user_id) {
    // Bundle contents come from the purchase-time snapshot, not from whatever the bundle holds today.
    await q(`insert into entitlements (user_id, product_id, license_type, source, order_id, order_item_id)
      select $2::uuid, x.product_id, oi.license_type, x.source, oi.order_id, oi.id from order_items oi
      cross join lateral (select oi.product_id, 'purchase' as source where oi.kind = 'single'
        union select (b ->> 'id')::uuid, 'bundle' from jsonb_array_elements(coalesce(oi.bundle_snapshot, '[]')) b) x
      where oi.order_id = $1 and x.product_id is not null on conflict do nothing`, [orderId, o.user_id]);
    await q("delete from cart_items where cart_id in (select id from carts where user_id = $1) and variant_id in (select variant_id from order_items where order_id = $2)", [o.user_id, orderId]);
    await q("update carts set discount_code = null where user_id = $1", [o.user_id]);
  }
  if (o.discount_id) await q("insert into discount_redemptions (discount_id, order_id, user_id, amount_minor) values ($1,$2,$3,$4) on conflict do nothing", [o.discount_id, orderId, o.user_id, o.discount_minor]);
  await note(q, orderId, "paid", "Payment confirmed and downloads unlocked");
  await queueOrderEmail(q, orderId, "confirmation");
  return true;
}

export async function queueOrderEmail(q: Sql, orderId: string, kind: "confirmation" | "refund", suffix = "") {
  const [o] = await q("select * from orders where id = $1", [orderId]);
  const items = await q("select product_name, variant_name, total_minor from order_items where order_id = $1", [orderId]);
  const data = { number: o.number, firstName: o.customer_name, currency: o.currency.trim(), items: items.map((i) => ({ name: i.product_name, license: i.variant_name, total: i.total_minor })), discount: o.discount_minor, tax: o.tax_minor, total: o.total_minor, refunded: o.refunded_minor };
  const mail = kind === "confirmation" ? orderConfirmation(data) : refundConfirmation(data);
  await queueEmail(q, { key: `order:${orderId}:${kind}${suffix}`, to: o.email, template: `order_${kind}`, ...mail });
}

// ── webhooks ────────────────────────────────────────────────────────────────
export async function handlePaymentEvent(event: Stripe.Event, provider: "stripe" | "demo"): Promise<"processed" | "ignored" | "duplicate"> {
  const [row] = await query("insert into payment_events (id, provider, type, payload) values ($1,$2,$3,$4::jsonb) on conflict (id) do update set attempts = payment_events.attempts + 1 returning status", [event.id, provider, event.type, JSON.stringify({ object: (event.data.object as { id?: string }).id, created: event.created, livemode: event.livemode })]);
  if (row.status === "processed" || row.status === "ignored") return "duplicate";
  try {
    const result = await tx(async (q) => {
      // Serialises two deliveries of the same event that arrive at the same moment.
      const [lock] = await q("select status from payment_events where id = $1 for update", [event.id]);
      if (lock.status === "processed" || lock.status === "ignored") return "duplicate" as const;
      const orderId = await applyEvent(q, event);
      await q("update payment_events set status = $2, order_id = $3, processed_at = now(), error = null where id = $1", [event.id, orderId ? "processed" : "ignored", orderId]);
      return orderId ? ("processed" as const) : ("ignored" as const);
    });
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") await recordSettlement((event.data.object as Stripe.Checkout.Session).payment_intent).catch(() => {});
    if (event.type === "charge.refunded" && result === "processed") await tellAnalytics(event);
    await flushOutbox();
    return result;
  } catch (e) {
    await query("update payment_events set status = 'failed', error = $2 where id = $1", [event.id, String((e as Error).message).slice(0, 400)]);
    throw e;
  }
}

async function tellAnalytics(e: Stripe.ChargeRefundedEvent) {
  const ch = e.data.object, before = e.data.previous_attributes?.amount_refunded ?? 0; // Stripe sends the running total
  const o = await one("select o.number, o.currency, o.is_test from orders o join payments p on p.order_id = o.id where p.payment_intent_id = $1", [idOf(ch.payment_intent)]);
  if (o && !o.is_test) await reportRefund({ number: o.number, currency: o.currency.trim(), amount: (ch.amount_refunded - before) / minorFactor(o.currency.trim()), at: String(e.created) });
}
const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id ?? null);

async function applyEvent(q: Sql, event: Stripe.Event): Promise<string | null> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired":
      return applySession(q, event.data.object, event.type);
    case "payment_intent.payment_failed": {
      const pi = event.data.object, orderId = pi.metadata?.order_id;
      if (!orderId) return null;
      const message = pi.last_payment_error?.message ?? "The payment was declined.";
      const r = await q("update payments set last_error = $2, payment_intent_id = coalesce(payment_intent_id, $3) where order_id = $1 and status in ('created', 'processing', 'failed') returning order_id", [orderId, message, pi.id]);
      if (r.length) await note(q, orderId, "payment_failed", message);
      return r.length ? orderId : null;
    }
    case "charge.refunded": {
      const ch = event.data.object, o = await orderFor(q, idOf(ch.payment_intent), ch.metadata?.order_id);
      if (!o) return null;
      await applyRefund(q, o.id, ch.amount_refunded, ch.refunded);
      return o.id;
    }
    case "charge.dispute.created":
    case "charge.dispute.closed": {
      const d = event.data.object, o = await orderFor(q, idOf(d.payment_intent), undefined);
      if (!o) return null;
      if (event.type === "charge.dispute.created") {
        await q("update orders set status = 'disputed', needs_review = true where id = $1", [o.id]);
        await q("update payments set status = 'disputed' where order_id = $1", [o.id]);
        await q("update entitlements set status = 'suspended', status_reason = 'Payment dispute' where order_id = $1 and status = 'active'", [o.id]);
        await note(q, o.id, "dispute", "The bank opened a dispute. Downloads are paused.");
      } else if (d.status === "won" || d.status === "warning_closed") {
        await q("update orders set status = case when refunded_minor > 0 then 'partially_refunded' else 'paid' end, needs_review = false where id = $1", [o.id]);
        await q("update payments set status = 'succeeded' where order_id = $1", [o.id]);
        await q("update entitlements set status = 'active', status_reason = null where order_id = $1 and status = 'suspended'", [o.id]);
        await note(q, o.id, "dispute", "Dispute closed in your favor. Downloads are back on.");
      } else {
        await q("update entitlements set status = 'revoked', status_reason = 'Dispute lost', revoked_at = now() where order_id = $1 and status <> 'revoked'", [o.id]);
        await note(q, o.id, "dispute", "Dispute closed for the customer. Downloads are removed.");
      }
      return o.id;
    }
    default:
      return null;
  }
}

async function orderFor(q: Sql, intent: string | null, metaId: string | undefined) {
  const [byIntent] = intent ? await q("select o.* from orders o join payments p on p.order_id = o.id where p.payment_intent_id = $1", [intent]) : [];
  if (byIntent) return byIntent;
  return metaId ? (await q("select * from orders where id = $1", [metaId]))[0] ?? null : null;
}

/** Shared by webhooks and by the reconciliation job. */
export async function applySession(q: Sql, s: Stripe.Checkout.Session, type: string): Promise<string | null> {
  const [p] = await q("select p.*, o.status as order_status, o.total_minor from payments p join orders o on o.id = p.order_id where p.checkout_session_id = $1 for update of p", [s.id]);
  if (!p) {
    if (s.metadata?.order_id) throw new Error("Payment row not stored yet"); // Stripe retries; our insert will have landed by then
    return null;
  }
  const intent = idOf(s.payment_intent);
  if (type === "checkout.session.expired") {
    const r = await q("update orders set status = 'cancelled' where id = $1 and status = 'pending' returning id", [p.order_id]);
    if (r.length) { await q("update payments set status = 'expired' where id = $1", [p.id]); await note(q, p.order_id, "expired", "Checkout was not completed"); }
    return p.order_id;
  }
  if (type === "checkout.session.async_payment_failed") {
    await q("update orders set status = 'failed' where id = $1 and status in ('pending', 'processing')", [p.order_id]);
    await q("update payments set status = 'failed', payment_intent_id = coalesce(payment_intent_id, $2) where id = $1", [p.id, intent]);
    await note(q, p.order_id, "payment_failed", "The delayed payment did not go through");
    return p.order_id;
  }
  if (s.payment_status === "unpaid") {
    await q("update orders set status = 'processing' where id = $1 and status = 'pending'", [p.order_id]);
    await q("update payments set status = 'processing', payment_intent_id = coalesce(payment_intent_id, $2) where id = $1", [p.id, intent]);
    await note(q, p.order_id, "processing", "Waiting for the bank to confirm the payment");
    return p.order_id;
  }
  const tax = s.total_details?.amount_tax ?? 0, total = s.amount_total ?? 0;
  const expected = p.amount_minor as number;
  if (total - tax !== expected || s.currency?.toUpperCase() !== p.currency.trim()) {
    await q("update orders set needs_review = true where id = $1", [p.order_id]);
    await note(q, p.order_id, "mismatch", `Paid amount does not match the order (expected ${expected}, received ${total - tax}). Downloads were not unlocked.`);
    return p.order_id;
  }
  await q("update payments set status = 'succeeded', payment_intent_id = coalesce(payment_intent_id, $2), amount_minor = $3 where id = $1 and status in ('created', 'processing', 'failed', 'expired')", [p.id, intent, total]);
  await fulfilOrder(q, p.order_id, { total, tax });
  return p.order_id;
}

export async function applyRefund(q: Sql, orderId: string, cumulative: number, full: boolean) {
  const [o] = await q("select * from orders where id = $1 for update", [orderId]);
  if (cumulative <= o.refunded_minor && o.status === "refunded") return;
  await q("update orders set refunded_minor = $2, status = $3 where id = $1", [orderId, Math.min(cumulative, o.total_minor), full ? "refunded" : "partially_refunded"]);
  await q("update payments set status = $2 where order_id = $1", [orderId, full ? "refunded" : "partially_refunded"]);
  const open = await q("update refunds set status = 'succeeded' where order_id = $1 and status = 'pending' returning order_item_ids", [orderId]);
  if (full) {
    await q("update order_items set refunded_minor = total_minor where order_id = $1", [orderId]);
    await q("update entitlements set status = 'revoked', status_reason = 'Refunded', revoked_at = now() where order_id = $1 and status <> 'revoked'", [orderId]);
    await note(q, orderId, "refunded", "Fully refunded. Access to these downloads has ended.");
  } else {
    const items = open.flatMap((r) => r.order_item_ids as string[]);
    if (items.length) {
      await q("update order_items set refunded_minor = total_minor where id = any($1::uuid[])", [items]);
      await q("update entitlements set status = 'revoked', status_reason = 'Refunded', revoked_at = now() where order_item_id = any($1::uuid[]) and status <> 'revoked'", [items]);
      await note(q, orderId, "refunded", `${items.length === 1 ? "One item" : `${items.length} items`} refunded. Access to the refunded downloads has ended.`);
    } else {
      await q("update orders set needs_review = true where id = $1", [orderId]);
      await note(q, orderId, "refunded", "A partial refund was made outside this dashboard. Decide below which downloads should end.");
    }
  }
  await queueOrderEmail(q, orderId, "refund", `:${cumulative}`);
}

/** Stripe's fee is only known once the charge settles, sometimes in another currency. */
export async function recordSettlement(intent: string | { id: string } | null) {
  const id = idOf(intent);
  const o = id ? await one<{ is_test: boolean }>("select o.is_test from orders o join payments p on p.order_id = o.id where p.payment_intent_id = $1", [id]) : null;
  const sc = o && stripeClient(modeOf(o));
  if (!sc || !id) return;
  const pi = await sc.stripe.paymentIntents.retrieve(id, { expand: ["latest_charge.balance_transaction"] });
  const ch = pi.latest_charge;
  if (!ch || typeof ch === "string") return;
  const bt = ch.balance_transaction;
  await query("update payments set method_type = $2, receipt_url = $3 where payment_intent_id = $1", [id, ch.payment_method_details?.type ?? null, ch.receipt_url]);
  if (bt && typeof bt !== "string") await query("update payments set settled_gross_minor = $2, settled_fee_minor = $3, settled_net_minor = $4, settled_currency = $5 where payment_intent_id = $1", [id, bt.amount, bt.fee, bt.net, bt.currency.toUpperCase()]);
}

// ── refunds started in the admin ────────────────────────────────────────────
export async function refundOrder(orderId: string, itemIds: string[] | null, reason: string, actorId: string) {
  const o = await one("select o.*, p.payment_intent_id, p.checkout_session_id, p.provider from orders o join payments p on p.order_id = o.id where o.id = $1", [orderId]);
  if (!o || !["paid", "partially_refunded"].includes(o.status)) throw new CheckoutError("Only paid orders can be refunded.");
  const items = await query("select id, total_minor, refunded_minor from order_items where order_id = $1", [orderId]);
  const open = items.filter((i) => i.refunded_minor < i.total_minor || i.total_minor === 0), chosen = itemIds ? open.filter((i) => itemIds.includes(i.id)) : open;
  if (!chosen.length) throw new CheckoutError("Choose at least one item that has not been refunded yet.");
  const remaining = o.total_minor - o.refunded_minor, net = items.reduce((s, i) => s + i.total_minor, 0);
  const full = chosen.length === open.length;
  const amount = full ? remaining : Math.min(remaining, chosen.reduce((s, i) => s + i.total_minor, 0) + Math.round((o.tax_minor * chosen.reduce((s, i) => s + i.total_minor, 0)) / Math.max(net, 1)));
  if (amount <= 0) throw new CheckoutError("There is nothing left to refund.");
  const r = (await one("insert into refunds (order_id, amount_minor, currency, reason, order_item_ids, created_by) values ($1,$2,$3,$4,$5::uuid[],$6) returning id", [orderId, amount, o.currency, reason, chosen.map((i) => i.id), actorId]))!;
  try {
    if (o.provider === "stripe") {
      const sc = stripeClient(modeOf(o as { is_test: boolean }));
      if (!sc) throw new Error("Stripe is not configured.");
      const res = await sc.stripe.refunds.create({ payment_intent: o.payment_intent_id, amount, metadata: { order_id: orderId, refund_id: r.id } }, { idempotencyKey: `refund:${r.id}` });
      await query("update refunds set provider_refund_id = $2 where id = $1", [r.id, res.id]);
    } else {
      if (o.provider !== "demo" || env.stripe().mode !== "demo") throw new Error("This order was not paid through Stripe.");
      await tx((q) => applyRefund(q, orderId, o.refunded_minor + amount, o.refunded_minor + amount >= o.total_minor));
      await flushOutbox();
    }
  } catch (e) {
    await query("update refunds set status = 'failed' where id = $1 and status = 'pending'", [r.id]);
    throw new CheckoutError(`The refund did not go through: ${(e as Error).message}`);
  }
  return amount;
}

/** Safety net for missed webhooks. Runs from /api/cron and from the order page. */
export async function reconcile(orderId?: string) {
  if (env.stripe().mode === "demo") return { checked: 0, fixed: 0 };
  const rows = await query(`select p.checkout_session_id as sid, o.status, o.is_test from payments p join orders o on o.id = p.order_id where p.provider = 'stripe' and o.status in ('pending', 'processing') and ${orderId ? "o.id = $1" : "o.created_at < now() - interval '20 minutes' and o.created_at > now() - interval '14 days'"} order by o.created_at limit 40`, orderId ? [orderId] : []);
  let fixed = 0;
  for (const r of rows) {
    if (env.stripeReady(modeOf(r as never)) !== true) continue; // keys for that mode were taken away
    const s = await stripeClient(modeOf(r as never))!.stripe.checkout.sessions.retrieve(r.sid);
    const type = s.status === "expired" ? "checkout.session.expired" : s.payment_status !== "unpaid" ? "checkout.session.completed" : null;
    if (type) { await tx((q) => applySession(q, s, type)); fixed++; }
  }
  for (const p of await query("select payment_intent_id as pi from payments where provider = 'stripe' and status = 'succeeded' and settled_net_minor is null and payment_intent_id is not null limit 20")) await recordSettlement(p.pi).catch(() => {});
  await flushOutbox();
  return { checked: rows.length, fixed };
}

/** Free products, and this month's freebies, need an account, not a checkout. */
export async function claimFree(userId: string, productId: string) {
  const p = await one(`select p.id, p.name, p.slug, p.kind, ${HAS_FILE} as ready from products p join product_variants v on v.product_id = p.id and v.is_active where p.id = $1 and p.kind = 'single' and p.status = 'published' and (v.price_minor = 0 or ($2::boolean and v.license_type = 'personal'))`, [productId, (await monthlyFreeIds()).includes(productId)]);
  if (!p) throw new CheckoutError("This printable is not free right now.");
  if (!p.ready) throw new CheckoutError("This one is not ready to download yet. Check back soon.");
  await query("insert into entitlements (user_id, product_id, source) values ($1,$2,'free') on conflict do nothing", [userId, p.id]);
  return p;
}
export const itemPath = (i: { kind: string; product_slug: string }) => productPath({ kind: i.kind, slug: i.product_slug });
