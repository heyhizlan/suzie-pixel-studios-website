import { env } from "@/server/env";
import { handlePaymentEvent } from "@/server/orders";
import { demoWebhookSecret } from "@/server/payments/demo";
import { verifyFromEitherMode, verifyStripeEvent } from "@/server/payments/stripe";

/** The only route that can mark an order as paid. Stripe retries anything that is not a 2xx. */
export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });
  const body = await req.text();
  let event, demo = false;
  try {
    demo = env.stripe().mode === "demo";
    event = demo ? await verifyStripeEvent(body, signature, demoWebhookSecret()) : await verifyFromEitherMode(body, signature);
  } catch (e) {
    console.warn("Webhook refused:", (e as Error).name);
    return new Response("Invalid signature", { status: 400 });
  }
  try { return Response.json({ received: true, result: await handlePaymentEvent(event, demo ? "demo" : "stripe") }); }
  catch (e) { console.error(`Webhook ${event.type} failed:`, (e as Error).message); return new Response("Will retry", { status: 500 }); }
}
