import { env } from "@/server/env";
import { query } from "@/server/db";
import { flushOutbox } from "@/server/email";
import { reconcile } from "@/server/orders";
import { timingSafeEqual } from "@/server/security";
/** Call every 15 minutes with "Authorization: Bearer <CRON_SECRET>". Fixes missed webhooks, sends queued email, tidies up. */
export async function POST(req: Request) {
  const s = env.cronSecret();
  if (!s || !timingSafeEqual(req.headers.get("authorization") ?? "", `Bearer ${s}`)) return new Response("Not found", { status: 404 });
  const r = await reconcile();
  await flushOutbox(25);
  await query("delete from rate_limits where window_start < now() - interval '2 days'");
  await query("delete from carts where user_id is null and updated_at < now() - interval '180 days'");
  await query("delete from analytics_events where created_at < now() - interval '25 months'");
  await query("update products set status = 'published', published_at = coalesce(published_at, publish_at) where status = 'scheduled' and publish_at <= now()");
  return Response.json(r);
}
