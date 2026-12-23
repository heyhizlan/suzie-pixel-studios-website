import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { runtimeEnv } from "@/lib/runtime-env";

const origin = (u?: string) => { try { return u ? new URL(u).origin : ""; } catch { return ""; } };
export async function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID()), dev = process.env.NODE_ENV !== "production";
  const supabase = runtimeEnv("NEXT_PUBLIC_SUPABASE_URL"), key = runtimeEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), https = req.nextUrl.protocol === "https:";
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${origin(process.env.R2_MEDIA_PUBLIC_URL)} https://*.google-analytics.com https://*.googletagmanager.com`, "font-src 'self'",
    `connect-src 'self' ${origin(supabase)} https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com${dev ? " ws:" : ""}`,
    "frame-src https://challenges.cloudflare.com", `form-action 'self' https://checkout.stripe.com https://accounts.google.com ${origin(supabase)}`, "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'", ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ").replace(/ {2,}/g, " ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce); headers.set("content-security-policy", csp); headers.set("x-path", req.nextUrl.pathname);
  let res = NextResponse.next({ request: { headers } });
  // Keeps the Supabase session fresh; Server Components cannot write cookies themselves.
  if (supabase && key && req.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const sb = createServerClient(supabase, key, { cookies: { getAll: () => req.cookies.getAll(), setAll: (list) => {
      list.forEach(({ name, value }) => req.cookies.set(name, value));
      headers.set("cookie", req.cookies.toString());
      res = NextResponse.next({ request: { headers } });
      list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
    } } });
    await sb.auth.getClaims();
  }
  res.headers.set("content-security-policy", csp);
  if (/^\/(admin|account|checkout|cart|login|register|auth|api|dev|unsubscribe|wishlist)(\/|$|-)/.test(req.nextUrl.pathname)) res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}
export const config = { matcher: [{ source: "/((?!_next/static|_next/image|fonts/|stickers/|demo/|brand/|media/|icon.svg|robots.txt|sitemap.xml).*)", missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }] }] };
