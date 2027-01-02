import type { Metadata } from "next";
import Link from "next/link";
import { LibraryCard } from "@/components/shop/library";
import { projectNames } from "@/lib/util";
import { env } from "@/server/env";
import { OrderRow } from "@/components/shop/order-row";
import { ProductGrid } from "@/components/shop/product-card";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";
import { signOut } from "@/app/actions";
import { getLibrary, getOrders } from "@/server/account";
import { requireUser } from "@/server/auth";
import { getRelated, listProducts } from "@/server/catalog";
export const metadata: Metadata = { title: "Your account" };
export default async function Account() {
  const u = await requireUser(), [lib, orders] = [await getLibrary(u.id), await getOrders(u.id)], mine = new Set(lib.map((l) => l.productId));
  const ideas = (lib[0] ? await getRelated(lib[0].productId, 12) : (await listProducts({ kind: "single", min: 1, perPage: 12 })).items).filter((p) => !mine.has(p.id)).slice(0, 3);
  return (
    <>
      <div className="flex items-center justify-between gap-5"><h1 className="t-h1">Hi{u.firstName ? `, ${u.firstName}` : " there"}</h1><Sticker name="sun" size={92} tilt={8} eager /></div>
      <Link href="/suzie-plus" className="link">Suzie+ membership</Link>
      {lib.length ? <section className="mt-8"><div className="flex items-end justify-between"><h2 className="t-h2">Ready to print</h2><Link href="/account/downloads" className="view-all">All downloads <Icon name="arrow" size={18} /></Link></div><ul className="mt-4">{lib.slice(0, 3).map((i) => <LibraryCard key={i.productId} i={i} siteKey={env.turnstile()?.siteKey ?? null} projects={projectNames(lib)} compact />)}</ul></section>
        : <p className="mt-4 max-w-xl text-lg">Your downloads will live here. Start with <Link href="/free-printables" className="link">a free printable</Link> or <Link href="/shop" className="link">browse the shop</Link>.</p>}
      {orders.length > 0 && <section className="mt-10"><div className="flex items-end justify-between"><h2 className="t-h2">Recent orders</h2><Link href="/account/orders" className="view-all">All orders <Icon name="arrow" size={18} /></Link></div><ul className="mt-3">{orders.slice(0, 3).map((o) => <OrderRow key={o.id} o={o} />)}</ul></section>}
      {ideas.length > 0 && <section className="mt-14"><h2 className="t-h2 mb-6">Might be handy next</h2><ProductGrid items={ideas} className="lg:grid-cols-3" /></section>}
      <form action={signOut} className="mt-12 lg:hidden"><button className="btn btn-outline">Sign out</button></form>
    </>
  );
}
