"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { beacon, gtag, pageUrl } from "@/lib/client-analytics";
const KEY = "sps_analytics_consent";
// Page views are sent by hand so addresses go out without private parts. Keep "Page changes based on browser history" off in Google Analytics, or they count twice.
const view = () => { gtag("set", { page_location: pageUrl(location.href), page_referrer: pageUrl(document.referrer) }); gtag("event", "page_view"); };
/** Counts visits first-party without cookies. Google Analytics loads only after "Allow". */
export function Analytics({ gaId }: { gaId: string | null }) {
  const path = usePathname(), [ask, setAsk] = useState(false), first = useRef(true);
  const load = (id: string) => {
    if (window.__ga) return;
    window.__ga = id; window.dataLayer ??= [];
    gtag("js", new Date()); gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }); gtag("config", id, { send_page_view: false }); view();
    const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`; document.head.append(s);
  };
  useEffect(() => {
    if (!sessionStorage.getItem("sps_visit")) { sessionStorage.setItem("sps_visit", "1"); beacon("visit", { ref: document.referrer, utm: new URLSearchParams(location.search).get("utm_source") ?? "" }); }
    if (!gaId) return;
    const c = localStorage.getItem(KEY);
    if (c === "yes") load(gaId);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- stored choice only exists in the browser
    else if (!c) setAsk(true);
  }, [gaId]);
  useEffect(() => {
    if (first.current) first.current = false; // load() sends the first one
    else view();
  }, [path]);
  useEffect(() => {
    const done = /(?:^|; )sps_signed=(login|sign_up)/.exec(document.cookie)?.[1];
    if (done) { document.cookie = "sps_signed=; path=/; max-age=0"; gtag("event", done, { method: "email" }); }
  }, [path]);
  useEffect(() => {
    if (!gaId) return;
    const click = (e: MouseEvent) => {
      const card = (e.target as Element).closest?.("a")?.closest<HTMLElement>("[data-product]");
      if (card) gtag("event", "select_item", { items: [{ item_id: card.dataset.id, item_name: card.dataset.name }] });
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [gaId]);
  if (!ask || !gaId || path.startsWith("/checkout")) return null;
  const pick = (yes: boolean) => { localStorage.setItem(KEY, yes ? "yes" : "no"); setAsk(false); if (yes) load(gaId); };
  return (
    <section aria-label="Analytics choice" className="fixed inset-x-3 bottom-3 z-40 max-w-md rounded-xl bg-white p-4 shadow-[0_8px_30px_rgb(16_25_75/.25)] sm:left-5 sm:right-auto">
      <p className="text-[.9375rem]">May we use Google Analytics to see which pages help? The shop works the same either way.</p>
      <div className="mt-3 flex gap-2"><button type="button" className="btn btn-outline btn-sm" onClick={() => pick(true)}>Allow</button><button type="button" className="btn btn-outline btn-sm" onClick={() => pick(false)}>No thanks</button></div>
    </section>
  );
}
export function TrackEvent({ name, params, productId, onceKey }: { name: string; params?: Record<string, unknown>; productId?: string; onceKey?: string }) {
  useEffect(() => {
    if (onceKey) { const k = `sps_once_${onceKey}`; if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); }
    void import("@/lib/client-analytics").then((m) => m.track(name, params, productId));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
