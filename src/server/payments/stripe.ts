import "server-only";
import Stripe from "stripe";
import { one } from "../db";
import { env, type PayMode } from "../env";

/** What the owner picked in Admin, Settings. Anything unclear counts as test. Read fresh every time, never cached. */
export async function payMode(): Promise<PayMode> {
  return (await one("select value->>'mode' as mode from site_settings where key = 'payments'"))?.mode === "live" ? "live" : "test";
}
/** Works on Node and on Cloudflare Workers (fetch transport, WebCrypto signatures). Null means the local demo. */
export function stripeClient(mode: PayMode) {
  if (env.stripe().mode === "demo") return null;
  const keys = env.stripeKeys(mode);
  return { stripe: new Stripe(keys.secretKey, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2 }), webhookSecret: keys.webhookSecret, live: mode === "live" };
}
export const modeOf = (order: { is_test: boolean }): PayMode => (order.is_test ? "test" : "live");

export const verifyStripeEvent = (body: string, signature: string, secret: string) =>
  new Stripe("sk_test_signature_only", { httpClient: Stripe.createFetchHttpClient() }).webhooks.constructEventAsync(body, signature, secret, undefined, Stripe.createSubtleCryptoProvider());

/** Both modes stay connected whatever the switch says, so a refund of a real order still lands after switching back to test. */
export async function verifyFromEitherMode(body: string, signature: string) {
  let failure: unknown = new Error("Stripe is not configured.");
  for (const mode of ["live", "test"] as const) {
    if (env.stripeReady(mode) !== true) continue;
    try {
      const event = await verifyStripeEvent(body, signature, env.stripeKeys(mode).webhookSecret);
      if (event.livemode !== (mode === "live")) throw new Error("Event does not belong to this mode.");
      return event;
    } catch (e) { failure = e; }
  }
  throw failure;
}

export const EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired", "payment_intent.payment_failed", "charge.refunded", "charge.dispute.created", "charge.dispute.closed"];
/** Asks Stripe whether real orders would work end to end. Returns what is wrong in plain words, or null. */
export async function liveProblem(webhookUrl: string): Promise<string | null> {
  const ready = env.stripeReady("live");
  if (ready !== true) return ready;
  const { stripe } = stripeClient("live")!;
  try { if ((await stripe.balance.retrieve()).livemode !== true) return "Stripe says this is not a live key."; }
  catch (e) { if (!(e instanceof Stripe.errors.StripePermissionError)) return e instanceof Stripe.errors.StripeAuthenticationError ? "Stripe did not accept the live key. Copy it again." : "Stripe could not be reached. Try again in a minute."; }
  try {
    const hook = (await stripe.webhookEndpoints.list({ limit: 100 })).data.find((h) => h.url === webhookUrl && h.status === "enabled");
    if (!hook) return `Stripe has no live webhook for ${webhookUrl}. Without it, people would pay and get no files.`;
    const gaps = hook.enabled_events.includes("*") ? [] : EVENTS.filter((e) => !hook.enabled_events.includes(e as never));
    if (gaps.length) return `The live webhook is missing these events: ${gaps.join(", ")}.`;
  } catch (e) { if (!(e instanceof Stripe.errors.StripePermissionError)) return "Stripe could not be reached. Try again in a minute."; }
  return null;
}
