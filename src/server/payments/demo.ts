import "server-only";
import Stripe from "stripe";
import { demoAllowed, env, siteUrl } from "../env";
import { one } from "../db";
import { randomToken } from "../security";

/**
 * Simulated checkout for local review. It never marks anything as paid itself: it sends signed,
 * Stripe-shaped events to the real webhook route, so the production path is what gets exercised.
 */
const g = globalThis as unknown as { __demoWebhookSecret?: string };
export function demoWebhookSecret() {
  if (!demoAllowed() || env.stripe().mode !== "demo") throw new Error("Demo payments are disabled here.");
  return (g.__demoWebhookSecret ??= `whsec_${randomToken(24)}`);
}
export type DemoOutcome = "paid" | "failed" | "delayed" | "delayed_paid" | "delayed_failed" | "expired" | "refund" | "dispute";

export async function sendDemoEvent(sessionId: string, outcome: DemoOutcome, eventId = `evt_demo_${randomToken(10)}`) {
  const secret = demoWebhookSecret();
  const p = await one("select p.*, o.id as oid, o.total_minor from payments p join orders o on o.id = p.order_id where p.checkout_session_id = $1 and p.provider = 'demo'", [sessionId]);
  if (!p) throw new Error("Unknown demo checkout.");
  const intent = `pi_demo_${sessionId.slice(-16)}`, charge = `ch_demo_${sessionId.slice(-16)}`;
  const session = (payment_status: string, status = "complete") => ({ id: sessionId, object: "checkout.session", client_reference_id: p.oid, metadata: { order_id: p.oid }, payment_intent: intent, payment_status, status, currency: p.currency.trim().toLowerCase(), amount_total: p.total_minor, total_details: { amount_tax: 0 }, livemode: false });
  const map: Record<DemoOutcome, [string, object]> = {
    paid: ["checkout.session.completed", session("paid")], delayed: ["checkout.session.completed", session("unpaid")],
    delayed_paid: ["checkout.session.async_payment_succeeded", session("paid")], delayed_failed: ["checkout.session.async_payment_failed", session("unpaid")],
    failed: ["payment_intent.payment_failed", { id: intent, object: "payment_intent", metadata: { order_id: p.oid }, last_payment_error: { message: "Your card was declined." }, livemode: false }],
    expired: ["checkout.session.expired", session("unpaid", "expired")],
    refund: ["charge.refunded", { id: charge, object: "charge", payment_intent: intent, amount: p.total_minor, amount_refunded: p.total_minor, refunded: true, currency: p.currency.trim().toLowerCase(), refunds: { data: [] }, livemode: false }],
    dispute: ["charge.dispute.created", { id: `dp_demo_${sessionId.slice(-10)}`, object: "dispute", charge, payment_intent: intent, status: "needs_response", amount: p.total_minor, livemode: false }],
  };
  const [type, object] = map[outcome];
  const payload = JSON.stringify({ id: eventId, object: "event", type, created: Math.floor(Date.now() / 1000), livemode: false, data: { object } });
  const signature = await new Stripe("sk_test_demo").webhooks.generateTestHeaderStringAsync({ payload, secret, cryptoProvider: Stripe.createSubtleCryptoProvider() });
  return fetch(`${process.env.DEMO_INTERNAL_URL ?? siteUrl()}/api/webhooks/stripe`, { method: "POST", headers: { "stripe-signature": signature, "content-type": "application/json" }, body: payload });
}
