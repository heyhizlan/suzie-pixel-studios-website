import "server-only";
import Stripe from "stripe";
import { env } from "../env";

/** Works on Node and on Cloudflare Workers (fetch transport, WebCrypto signatures). */
export function stripeClient() {
  const cfg = env.stripe();
  if (cfg.mode !== "live") return null;
  const live = cfg.secretKey.startsWith("sk_live_") || cfg.secretKey.startsWith("rk_live_");
  if (live && !env.livePaymentsApproved()) throw new Error("A live Stripe key is set but STRIPE_LIVE_PAYMENTS_APPROVED is not 'yes'. Checkout stays closed.");
  return { stripe: new Stripe(cfg.secretKey, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2 }), webhookSecret: cfg.webhookSecret, live };
}
export const verifyStripeEvent = (body: string, signature: string, secret: string) =>
  new Stripe("sk_test_signature_only", { httpClient: Stripe.createFetchHttpClient() }).webhooks.constructEventAsync(body, signature, secret, undefined, Stripe.createSubtleCryptoProvider());
