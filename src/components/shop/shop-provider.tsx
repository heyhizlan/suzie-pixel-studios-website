"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CartDTO } from "@/server/cart";
import { items, track } from "@/lib/client-analytics";

export interface Me { plus: string[]; user: { firstName: string; email: string } | null; cart: CartDTO; wishlist: string[]; owned: Record<string, string[]> }
interface AddInfo { id: string; name: string; price: number; category?: string | null }
interface Ctx extends Me {
  ready: boolean; busy: boolean; bagOpen: boolean; setBagOpen(v: boolean): void; message: string; pulse: number;
  add(variantId: string, info: AddInfo, open?: boolean): Promise<boolean>; remove(variantId: string, info: AddInfo): Promise<void>; applyCode(code: string | null): Promise<void>; toggleWish(info: AddInfo): Promise<void>; say(m: string): void; refresh(): Promise<void>;
}
const EMPTY: Me = { plus: [], user: null, wishlist: [], owned: {}, cart: { lines: [], count: 0, subtotal: 0, discount: 0, total: 0, currency: "USD", code: null, codeMessage: null, appliedLabel: null, notices: [], hint: null } };
const C = createContext<Ctx | null>(null);
export const useShop = () => useContext(C)!;
const LOCAL_WISH = "sps_wishlist";
const localWish = (): string[] => { try { return JSON.parse(localStorage.getItem(LOCAL_WISH) ?? "[]"); } catch { return []; } };

export function ShopProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me>(EMPTY), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [bagOpen, setBagOpen] = useState(false);
  const [message, setMessage] = useState(""), [pulse, setPulse] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((m: string) => { setMessage(m); clearTimeout(timer.current); timer.current = setTimeout(() => setMessage(""), 4200); }, []);
  const post = useCallback(async (url: string, body: object) => {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? "That did not go through. Check your connection and try again.");
    return j;
  }, []);
  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/me", { cache: "no-store" });
      if (!r.ok) return;
      const j = (await r.json()) as Me, saved = localWish();
      if (j.user && saved.length) { // hearts tapped before signing in
        localStorage.removeItem(LOCAL_WISH);
        const w = await post("/api/wishlist", { merge: saved }).catch(() => null);
        if (w) j.wishlist = w.wishlist;
      } else if (!j.user) j.wishlist = saved;
      setMe(j);
    } finally { setReady(true); }
  }, [post]);
   
  useEffect(() => { void refresh(); }, [refresh]);

  const value = useMemo<Ctx>(() => ({
    ...me, ready, busy, bagOpen, setBagOpen, message, pulse, say, refresh,
    async add(variantId, info, open = true) {
      setBusy(true);
      try {
        const j = await post("/api/cart", { action: "add", variantId });
        setMe((m) => ({ ...m, cart: j.cart }));
        if (j.added) { track("add_to_cart", { currency: j.cart.currency, value: info.price / 100, items: items([info]) }, info.id); setPulse((p) => p + 1); if (open) setBagOpen(true); say(`${info.name} is in your bag.`); }
        else { say(j.reason); if (open && j.cart.count) setBagOpen(true); }
        return j.added || j.cart.lines.some((l: { variantId: string }) => l.variantId === variantId);
      } catch (e) { say((e as Error).message); return false; } finally { setBusy(false); }
    },
    async remove(variantId, info) {
      const before = me.cart;
      setMe((m) => ({ ...m, cart: { ...m.cart, lines: m.cart.lines.filter((l) => l.variantId !== variantId) } }));
      try { const j = await post("/api/cart", { action: "remove", variantId }); setMe((m) => ({ ...m, cart: j.cart })); track("remove_from_cart", { items: items([info]) }); say(`${info.name} removed.`); }
      catch (e) { setMe((m) => ({ ...m, cart: before })); say((e as Error).message); }
    },
    async applyCode(code) {
      setBusy(true);
      try { const j = await post("/api/cart", { action: "code", code }); setMe((m) => ({ ...m, cart: j.cart })); } catch (e) { say((e as Error).message); } finally { setBusy(false); }
    },
    async toggleWish(info) {
      const on = !me.wishlist.includes(info.id), next = on ? [info.id, ...me.wishlist] : me.wishlist.filter((x) => x !== info.id);
      setMe((m) => ({ ...m, wishlist: next }));
      if (on) track("add_to_wishlist", { items: items([info]) });
      say(on ? `${info.name} saved to your wishlist.` : `${info.name} removed from your wishlist.`);
      if (!me.user) return localStorage.setItem(LOCAL_WISH, JSON.stringify(next));
      try { await post("/api/wishlist", { productId: info.id, on }); } catch (e) { setMe((m) => ({ ...m, wishlist: me.wishlist })); say((e as Error).message); }
    },
  }), [me, ready, busy, bagOpen, message, pulse, say, refresh, post]);

  return (
    <C value={value}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {message && !bagOpen && <p className="settle rounded-lg bg-ink px-4 py-3 text-[.9375rem] font-semibold text-cream">{message}</p>}
      </div>
    </C>
  );
}
