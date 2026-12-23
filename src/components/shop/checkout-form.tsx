"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { checkout } from "@/app/actions";
import { Submit } from "@/components/ui/submit";
import { items } from "@/lib/client-analytics";
import { formatMoney } from "@/lib/money";
import { CodeForm, Line, Totals } from "./cart-parts";
import { useShop } from "./shop-provider";
export function CheckoutForm({ email }: { email: string }) {
  const { cart, ready } = useShop(), [s, act] = useActionState(checkout, null), sent = useRef(false);
  useEffect(() => { if (ready && cart.lines.length && !sent.current) { sent.current = true; import("@/lib/client-analytics").then((m) => m.gtag("event", "begin_checkout", { currency: cart.currency, value: cart.total / 100, items: items(cart.lines.map((l) => ({ id: l.productId, name: l.name, price: l.unit }))) })); } }, [ready, cart]);
  if (!ready) return <div className="skeleton h-52" aria-label="Loading your bag" />;
  if (!cart.lines.length) return <div className="rounded-2xl bg-peri p-7"><h2 className="t-h3">Your bag is empty</h2><p className="mt-2">Add a printable first, then come back here.</p><Link href="/shop" className="btn btn-primary mt-4">Explore printables</Link></div>;
  return (
    <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1.4fr_1fr]">
      <section><h2 className="t-h3">Your printables</h2><ul className="mt-2 divide-y divide-line border-y border-line">{cart.lines.map((l) => <Line key={l.variantId} l={l} />)}</ul><h2 className="t-h3 mt-8">Where they go</h2><p className="mt-2">Straight to the account for <strong>{email}</strong>. No physical item will be shipped, so there is no address to fill in here.</p></section>
      <section className="rounded-2xl bg-peri p-6 lg:sticky lg:top-28"><h2 className="t-h3 mb-2">Total</h2><CodeForm cart={cart} /><div className="mt-3"><Totals cart={cart} /></div>
        <form action={act} className="mt-5"><Submit className="btn btn-primary w-full" pending="Opening payment…" disabled={cart.notices.length > 0}>{cart.total === 0 ? "Complete order" : `Pay ${formatMoney(cart.total, cart.currency)}`}</Submit>{s?.error && <p role="alert" className="mt-3 rounded-lg bg-white px-3.5 py-2.5 font-semibold text-brick">{s.error}</p>}</form>
        <p className="mt-3 text-sm">You pay on Stripe&rsquo;s page, by card or digital wallet. By paying you accept the <Link href="/terms" className="link">terms</Link> and <Link href="/refunds" className="link">refund policy</Link>.</p>
      </section>
    </div>
  );
}
