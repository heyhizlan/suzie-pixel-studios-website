"use client";
/** GA4 names and parameters. GA only exists after consent; a few names are also counted first-party, without cookies. */
type Item = { id: string; name: string; price: number; category?: string | null };
declare global { interface Window { dataLayer?: unknown[]; __ga?: string } }
const OWN: Record<string, string> = { view_item: "view_item", add_to_cart: "add_to_cart", begin_checkout: "begin_checkout", search: "search", sign_up: "sign_up" };
export const items = (list: Item[]) => list.map((i, index) => ({ item_id: i.id, item_name: i.name, price: i.price / 100, item_category: i.category ?? undefined, index, quantity: 1 }));

export function gtag(...args: unknown[]) {
  if (typeof window === "undefined" || !window.__ga) return;
  // gtag.js needs the real Arguments object, not an array.
  (function (..._: unknown[]) { void _; window.dataLayer!.push(arguments); })(...args); // eslint-disable-line prefer-rest-params
}
export function beacon(name: string, extra: object = {}) {
  try { navigator.sendBeacon("/api/events", new Blob([JSON.stringify({ name, ...extra })], { type: "application/json" })); } catch {}
}
export function track(name: string, params: Record<string, unknown> = {}, productId?: string) {
  if (OWN[name]) beacon(OWN[name], { productId });
  gtag("event", name, params);
}
