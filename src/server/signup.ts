import "server-only";
import { cookies } from "next/headers";
import { auth } from "./auth";
import { mergeGuestCart } from "./cart";
import { one, query } from "./db";
import { flushOutbox, queueEmail } from "./email";
import { welcome } from "./email/templates";
import { track } from "./analytics";
import { runtimeEnv } from "@/lib/runtime-env";

const CONSENT = "I agree to get occasional emails about new printables.";
export async function consent(email: string, source: string, userId: string | null) {
  await query(`insert into marketing_consents (email, user_id, source, consent_text) values ($1,$2,$3,$4)
    on conflict (lower(email)) do update set status = 'subscribed', consented_at = now(), unsubscribed_at = null, source = excluded.source, consent_text = excluded.consent_text, user_id = coalesce(excluded.user_id, marketing_consents.user_id)`, [email, userId, source, CONSENT]);
}
/** Everything that happens once, right after someone proves who they are. */
export async function finishSignIn(o: { firstName?: string; marketing?: boolean }): Promise<"new" | "returning" | null> {
  const id = await (await auth()).current();
  if (!id) return null;
  await query("insert into profiles (id, email, first_name) values ($1,$2,$3) on conflict (id) do nothing", [id.id, id.email, o.firstName ?? ""]);
  const first = await one("update profiles set terms_accepted_at = now(), first_name = case when first_name = '' then $2 else first_name end where id = $1 and terms_accepted_at is null returning first_name, created_at > now() - interval '1 day' as fresh", [id.id, o.firstName ?? ""]);
  await query("update marketing_consents set user_id = $1 where lower(email) = $2 and user_id is null", [id.id, id.email.toLowerCase()]);
  if (o.marketing) await consent(id.email.toLowerCase(), "account", id.id);
  await mergeGuestCart(id.id);
  // Read once by the browser, then removed: lets Google Analytics count a sign-in if the visitor allowed it.
  if (runtimeEnv("NEXT_PUBLIC_GA_ID")) (await cookies()).set("sps_signed", first?.fresh ? "sign_up" : "login", { path: "/", maxAge: 120, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  if (!first?.fresh) return "returning";
  await queueEmail(query, { key: `welcome:${id.id}`, to: id.email, template: "welcome", ...welcome(first.first_name) });
  await flushOutbox();
  await track("sign_up");
  return "new";
}
