"use client";
import Link from "next/link";
import { Sticker } from "@/components/ui/sticker";
import { CodeForm, Line, Totals } from "./cart-parts";
import { useShop } from "./shop-provider";
import { Suggestions } from "./suggestions";
export function CartPage({ cancelled }: { cancelled: boolean }) {
  const { cart, ready } = useShop();
  return (
    <>
      <h1 className="t-h1">Your bag</h1>
      {cancelled && <p role="status" className="mt-5 rounded-lg bg-[#fff3c9] px-4 py-3 text-ink">The payment was cancelled and nothing was charged. Your bag is just as you left it.</p>}
      {!ready ? <div className="skeleton mt-8 h-40 max-w-2xl" aria-label="Loading your bag" /> : !cart.lines.length ? (
        <div className="mt-8 flex flex-col items-start gap-6 rounded-2xl bg-peri p-8 sm:flex-row sm:items-center"><Sticker name="bag" size={128} tilt={-6} eager /><div><h2 className="t-h3">Nothing in here yet</h2><p className="mt-2 max-w-md">Pick a printable and it will wait for you here, even if you close the page.</p><p className="mt-4 flex flex-wrap gap-3"><Link href="/shop" className="btn btn-primary">Explore printables</Link><Link href="/free-printables" className="btn btn-outline">Try a free one</Link></p></div></div>
      ) : (
        <div className="mt-6 grid items-start gap-x-16 gap-y-8 lg:grid-cols-[1.6fr_1fr]">
          <ul className="divide-y divide-line border-y border-line">{cart.lines.map((l) => <Line key={l.variantId} l={l} large />)}</ul>
          <div className="lg:sticky lg:top-28"><h2 className="t-h3 mb-3">Summary</h2><CodeForm cart={cart} /><div className="mt-3"><Totals cart={cart} /></div><Link href="/checkout" className="btn btn-primary mt-5 w-full">Check out</Link><p className="mt-3 text-sm text-muted">Digital downloads only. No physical item will be shipped.</p></div>
        </div>
      )}
      <Suggestions grid />
    </>
  );
}
