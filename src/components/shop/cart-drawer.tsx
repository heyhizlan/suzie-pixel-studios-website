"use client";
import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";
import { items, track } from "@/lib/client-analytics";
import { useShop } from "./shop-provider";
import { CodeForm, Line, Totals } from "./cart-parts";
import { Suggestions } from "./suggestions";

export function CartDrawer() {
  const { cart, bagOpen, setBagOpen, message } = useShop(), path = usePathname();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setBagOpen(false); }, [path]);
  useEffect(() => { if (bagOpen) track("view_cart", { currency: cart.currency, value: cart.total / 100, items: items(cart.lines.map((l) => ({ id: l.productId, name: l.name, price: l.unit }))) }); }, [bagOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={bagOpen} onClose={() => setBagOpen(false)} kind="drawer" className="sm:max-w-[28rem]" label="Your bag">
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 pb-2 pt-[max(.75rem,env(safe-area-inset-top))]"><h2 className="t-h3">Your bag{cart.count > 0 && ` (${cart.count})`}</h2><button type="button" className="icon-btn -mr-2" aria-label="Close bag" onClick={() => setBagOpen(false)}><Icon name="close" /></button></div>
        <p role="status" className="sr-only">{bagOpen ? message : ""}</p>
        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 pb-16 text-center"><Sticker name="bag" size={132} tilt={-6} /><h3 className="t-h3">Nothing in here yet</h3><p className="max-w-xs text-muted">Pick a printable and it will wait for you here, even if you close the page.</p><Link href="/shop" className="btn btn-primary" onClick={() => setBagOpen(false)}>Explore printables</Link></div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5"><ul className="divide-y divide-line">{cart.lines.map((l) => <Line key={l.variantId} l={l} />)}</ul><Suggestions /></div>
            <div className="shrink-0 border-t border-line px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
              <CodeForm cart={cart} /><div className="mt-2"><Totals cart={cart} /></div>
              <Link href="/checkout" className="btn btn-primary mt-4 w-full" onClick={() => setBagOpen(false)}>Check out</Link>
              <div className="mt-1 flex items-center justify-between text-sm"><Link href="/cart" className="link inline-flex min-h-11 items-center" onClick={() => setBagOpen(false)}>View full bag</Link><span className="text-muted">Digital download, nothing is shipped.</span></div>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
