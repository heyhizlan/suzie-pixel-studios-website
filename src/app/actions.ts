"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth, getUser, requireUser } from "@/server/auth";
import { consent, finishSignIn } from "@/server/signup";
import { getSettings } from "@/server/catalog";
import { one, query } from "@/server/db";
import { env, MissingConfigError } from "@/server/env";
import { flushOutbox, queueEmail } from "@/server/email";
import { accountNotice, contactMessage } from "@/server/email/templates";
import { cleanProject, registerLicenses } from "@/server/licenses";
import { CheckoutError, claimFree, startCheckout } from "@/server/orders";
import { allow, ipHash, randomToken, verifyTurnstile } from "@/server/security";
import { track } from "@/server/analytics";
import { BULK_MAX, safePath } from "@/lib/util";

export type FormState = { ok: boolean; error?: string; step?: "code"; email?: string; note?: string } | null;
const Email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const SLOW = "Too many tries. Wait a few minutes and try again.";
const honey = (f: FormData) => !!f.get("website");

export async function subscribe(_: FormState, f: FormData): Promise<FormState> {
  if (honey(f)) return { ok: true };
  const e = Email.safeParse(f.get("email"));
  if (!e.success) return { ok: false, error: "Enter a full email address, like name@example.com." };
  if (!(await allow(`nl:${await ipHash()}`, 8, 3600))) return { ok: false, error: SLOW };
  if (!(await verifyTurnstile(f.get("cf-turnstile-response")))) return { ok: false, error: "The bot check did not finish. Reload the page and try again." };
  await consent(e.data, "footer", null);
  return { ok: true };
}
export async function contact(_: FormState, f: FormData): Promise<FormState> {
  if (honey(f)) return { ok: true };
  const p = z.object({ name: z.string().trim().min(1).max(80), email: Email, order: z.string().trim().max(40), message: z.string().trim().min(5).max(4000) }).safeParse(Object.fromEntries(f));
  if (!p.success) return { ok: false, error: "Add your name, a full email address and a short message." };
  if (!(await allow(`contact:${await ipHash()}`, 5, 3600))) return { ok: false, error: SLOW };
  if (!(await verifyTurnstile(f.get("cf-turnstile-response")))) return { ok: false, error: "The bot check did not finish. Reload the page and try again." };
  const to = (await getSettings()).store.supportEmail || process.env.EMAIL_REPLY_TO || (env.email().mode === "demo" ? "studio@example.com" : "");
  if (!to) return { ok: false, error: "The contact form is not switched on yet." };
  await queueEmail(query, { key: `contact:${randomToken(8)}`, to, template: "contact", ...contactMessage(p.data) });
  await flushOutbox();
  return { ok: true };
}

// ── sign-in ─────────────────────────────────────────────────────────────────
export async function requestCode(_: FormState, f: FormData): Promise<FormState> {
  const e = Email.safeParse(f.get("email")), firstName = String(f.get("firstName") ?? "").trim().slice(0, 80);
  if (honey(f) || !e.success) return { ok: false, error: "Enter a full email address, like name@example.com." };
  if (!(await allow(`otp:${await ipHash()}`, 12, 3600)) || !(await allow(`otp:${e.data}`, 5, 900))) return { ok: false, error: SLOW, email: e.data };
  const a = await auth(), captcha = f.get("cf-turnstile-response");
  // With Supabase the same Turnstile token is checked by Supabase itself (one token can only be used once).
  if (a.name === "demo" && !(await verifyTurnstile(captcha))) return { ok: false, error: "The bot check did not finish. Reload the page and try again." };
  const r = await a.requestCode({ email: e.data, firstName: firstName || undefined, captcha: typeof captcha === "string" ? captcha : undefined });
  if (r.ok && a.name === "supabase") {
    // Keep the email callback URL fixed so it matches the Supabase allowlist.
    (await cookies()).set("sps_email_next", safePath(f.get("next"), "/account"), {
      path: "/", maxAge: 3600, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    });
  }
  return r.ok ? { ok: true, step: "code", email: e.data } : { ok: false, error: r.error, email: e.data };
}
export async function verifyCode(_: FormState, f: FormData): Promise<FormState> {
  const e = Email.safeParse(f.get("email")), code = String(f.get("code") ?? "").replace(/\D/g, "");
  if (!e.success || code.length < 6) return { ok: false, step: "code", email: String(f.get("email")), error: "Enter the six-digit code from the email." };
  if (!(await allow(`verify:${await ipHash()}`, 30, 900)) || !(await allow(`verify:${e.data}`, 10, 900))) return { ok: false, step: "code", email: e.data, error: SLOW };
  const r = await (await auth()).verifyCode({ email: e.data, code });
  if (!r.ok) return { ok: false, step: "code", email: e.data, error: r.error };
  (await cookies()).delete("sps_email_next");
  await finishSignIn({ firstName: String(f.get("firstName") ?? "").trim().slice(0, 80), marketing: f.get("marketing") === "on" });
  redirect(safePath(f.get("next"), "/account"));
}
export async function googleSignIn(f: FormData) {
  const url = await (await auth()).googleUrl(safePath(f.get("next"), "/account"));
  redirect(url ?? "/login?error=google");
}
export async function signOut(f: FormData) {
  await (await auth()).signOut(f.get("everywhere") === "yes");
  redirect("/");
}

// ── buying ──────────────────────────────────────────────────────────────────
export async function checkout(): Promise<FormState> {
  const user = await requireUser("/checkout");
  if (!(await allow(`checkout:${user.id}`, 20, 3600))) return { ok: false, error: SLOW };
  let url: string;
  try { url = await startCheckout(user); await track("begin_checkout"); }
  catch (e) {
    if (e instanceof CheckoutError) return { ok: false, error: e.message };
    console.error("Checkout failed:", (e as Error).message);
    return { ok: false, error: e instanceof MissingConfigError ? "Payments are not switched on yet. Your bag is saved." : "The payment page did not open. Nothing was charged. Try again in a moment." };
  }
  redirect(url);
}
export async function claim(_: FormState, f: FormData): Promise<FormState> {
  const id = String(f.get("productId") ?? ""), back = safePath(f.get("back"), "/free-printables"), user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "This printable is not available." };
  if (!(await allow(`claim:${user.id}`, 40, 3600))) return { ok: false, error: SLOW };
  try { await claimFree(user.id, id); } catch (e) { return { ok: false, error: e instanceof CheckoutError ? e.message : "That did not work. Try again in a moment." }; }
  redirect("/account/downloads?added=1");
}

// ── licenses ────────────────────────────────────────────────────────────────
export async function registerLicense(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser("/account/downloads"), project = cleanProject(f.get("project")), ids = z.array(z.uuid()).min(1).max(BULK_MAX).safeParse(f.getAll("productId"));
  if (!project || project.length > 80) return { ok: false, error: "Give your project a short name, up to 80 letters." };
  if (!ids.success) return { ok: false, error: `Pick between 1 and ${BULK_MAX} printables.` };
  if (!(await allow(`license:${u.id}`, 60, 3600))) return { ok: false, error: SLOW };
  if (!(await registerLicenses(u.id, ids.data, project))) return { ok: false, error: "Part of this is no longer in your library. Reload the page and try again." };
  revalidatePath("/account", "layout");
  return { ok: true, note: `Registered for ${project}.` };
}

// ── account ─────────────────────────────────────────────────────────────────
export async function saveProfile(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser("/account/settings"), name = String(f.get("firstName") ?? "").trim().slice(0, 80);
  await query("update profiles set first_name = $2 where id = $1", [u.id, name]);
  if (f.get("marketing") === "on") await consent(u.email.toLowerCase(), "account settings", u.id);
  else await query("update marketing_consents set status = 'unsubscribed', unsubscribed_at = now() where lower(email) = $1 and status = 'subscribed'", [u.email.toLowerCase()]);
  return { ok: true, note: "Saved." };
}
export async function requestDeletion(_: FormState, f: FormData): Promise<FormState> {
  const u = await requireUser("/account/settings"), undo = f.get("undo") === "yes";
  await query(`update profiles set deletion_requested_at = ${undo ? "null" : "now()"} where id = $1`, [u.id]);
  const m = undo ? accountNotice("Deletion request cancelled", "Your account stays as it is.") : accountNotice("We got your deletion request", "We will remove your account and email you when it is done. Your downloads stop working at that point, so save anything you need first. You can cancel the request in account settings.");
  await queueEmail(query, { key: `deletion:${u.id}:${Date.now()}`, to: u.email, template: "account_notice", ...m });
  await flushOutbox();
  return { ok: true, note: undo ? "Your request is cancelled." : "Request received. We will email you when it is done." };
}
export async function addReview(_: FormState, f: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) return { ok: false, error: "Sign in to write a review." };
  const p = z.object({ productId: z.uuid(), rating: z.coerce.number().int().min(1).max(5), name: z.string().trim().min(1).max(60), body: z.string().trim().max(2000) }).safeParse(Object.fromEntries(f));
  if (!p.success) return { ok: false, error: "Choose a rating and add a display name." };
  const bought = await one(`select 1 from entitlements e where e.user_id = $1 and e.status = 'active' and (e.product_id = $2 or exists (select 1 from bundle_items b where b.bundle_id = $2 and b.product_id = e.product_id))`, [u.id, p.data.productId]);
  if (!bought) return { ok: false, error: "Reviews are open to people who own this printable." };
  await query("insert into reviews (product_id, user_id, display_name, rating, body) values ($1,$2,$3,$4,$5) on conflict (product_id, user_id) do update set display_name = excluded.display_name, rating = excluded.rating, body = excluded.body, status = 'pending', created_at = now()", [p.data.productId, u.id, p.data.name, p.data.rating, p.data.body]);
  return { ok: true, note: "Thank you. Your review appears once we have read it." };
}
export async function unsubscribe(_: FormState, f: FormData): Promise<FormState> {
  const t = z.uuid().safeParse(f.get("token"));
  if (!t.success) return { ok: false, error: "This link is incomplete. Use the one in your latest email." };
  await query("update marketing_consents set status = 'unsubscribed', unsubscribed_at = now() where unsubscribe_token = $1", [t.data]);
  return { ok: true };
}
