import "server-only";
import { headers } from "next/headers";
import { env, siteUrl } from "./env";
import { one } from "./db";

export async function sha256(input: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export const randomToken = (bytes = 32) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((x) => x.toString(16).padStart(2, "0")).join("");
export async function hmac(secret: string, data: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data)))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Each host fills in its own header. The Cloudflare one is only believed on Cloudflare, anywhere else a visitor could make it up. */
export async function clientIp() {
  const h = await headers(), cloudflare = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
  return (cloudflare ? h.get("cf-connecting-ip") : h.get("x-real-ip")) ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
export const ipHash = async () => (await sha256(`${env.hashSalt()}:${await clientIp()}`)).slice(0, 24);

/** Fixed-window limiter in Postgres: no extra service to pay for. Returns true while under the limit. */
export async function allow(key: string, max: number, windowSeconds: number) {
  const r = await one<{ hits: number }>(
    `insert into rate_limits (key) values ($1) on conflict (key) do update set
       hits = case when rate_limits.window_start < now() - make_interval(secs => $2::int) then 1 else rate_limits.hits + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2::int) then now() else rate_limits.window_start end
     returning hits`, [key, windowSeconds]);
  return (r?.hits ?? 1) <= max;
}

/** Blocks cross-site writes to our JSON routes (cookies are SameSite=Lax as well). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  const host = req.headers.get("host");
  try { return new URL(origin).host === host || origin === siteUrl(); } catch { return false; }
}

export async function verifyTurnstile(token: FormDataEntryValue | null) {
  const t = env.turnstile();
  if (!t) return true;
  if (typeof token !== "string" || !token) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: t.secret, response: token, remoteip: await clientIp() }) });
  return r.ok && ((await r.json()) as { success: boolean }).success === true;
}
