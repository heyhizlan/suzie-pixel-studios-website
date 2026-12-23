import "server-only";
import { headers } from "next/headers";
import { env, siteUrl } from "./env";
import { query } from "./db";
import { clientIp, sha256 } from "./security";
import { runtimeEnv } from "@/lib/runtime-env";

export const TRACKED = ["visit", "view_item", "add_to_cart", "begin_checkout", "search", "sign_up"] as const;
export type Tracked = (typeof TRACKED)[number];
const SOURCES: [RegExp, string][] = [[/pinterest|pin\.it/, "Pinterest"], [/google\./, "Google"], [/bing\.|duckduckgo|yahoo\.|ecosia/, "Other search"], [/instagram/, "Instagram"], [/facebook|fb\./, "Facebook"], [/etsy/, "Etsy"], [/tiktok/, "TikTok"], [/youtube/, "YouTube"], [/mail|resend|klaviyo/, "Email"]];
export function sourceOf(ref: string, utm: string) {
  const own = new URL(siteUrl()).hostname;
  let host = utm;
  if (!host && ref) try { host = new URL(ref).hostname; } catch {}
  if (!host || host === own) return "Direct";
  return SOURCES.find(([r]) => r.test(host.toLowerCase()))?.[1] ?? "Other sites";
}
/** Refunds happen on the server, so they reach Google Analytics from here. Sends the order number and amount, nothing about the customer. */
export async function reportRefund(o: { number: string; currency: string; amount: number; at: string }) {
  const id = runtimeEnv("NEXT_PUBLIC_GA_ID"), secret = process.env.GA_API_SECRET;
  if (!id || !secret || o.amount <= 0) return;
  await fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(id)}&api_secret=${encodeURIComponent(secret)}`, { method: "POST", signal: AbortSignal.timeout(4000),
    body: JSON.stringify({ client_id: `refund.${o.at}`, events: [{ name: "refund", params: { transaction_id: o.number, currency: o.currency, value: o.amount } }] }) }).catch(() => {});
}
/** Cookieless: the visitor key is a salted hash that changes every day and cannot be reversed or linked across days. */
export async function track(name: Tracked, productId: string | null = null, source: string | null = null) {
  try {
    const ua = (await headers()).get("user-agent") ?? "";
    if (/bot|crawl|spider|slurp|preview|headlesschrome-lighthouse/i.test(ua)) return;
    const day = new Date().toISOString().slice(0, 10);
    const visitor = (await sha256(`${env.hashSalt()}:${day}:${await clientIp()}:${ua}`)).slice(0, 20);
    await query("insert into analytics_events (name, visitor_day, product_id, source) select $1, $2, p.id, $4 from (select 1) x left join products p on p.id = $3::uuid", [name, visitor, productId, source]);
  } catch (e) { console.error("Analytics skipped:", (e as Error).message); }
}
