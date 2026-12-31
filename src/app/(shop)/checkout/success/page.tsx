import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { TrackEvent } from "@/components/shop/consent";
import { AutoRefresh } from "@/components/shop/auto-refresh";
import { Sticker } from "@/components/ui/sticker";
import { formatMoney } from "@/lib/money";
import { getOrder } from "@/server/account";
import { requireUser } from "@/server/auth";
import { reconcile } from "@/server/orders";
export const metadata: Metadata = { title: "Your order", robots: { index: false } };
const olderThan = (d: string, ms: number) => Date.now() - new Date(d).getTime() > ms;
/** Reaching this page proves nothing. It only reports what the signed webhook has already recorded. */
export default async function Success({ searchParams }: { searchParams: Promise<{ order?: string; tries?: string }> }) {
  const id = z.uuid().safeParse((await searchParams).order), u = await requireUser("/account/orders");
  if (!id.success) notFound();
  let o = await getOrder(u.id, id.data);
  if (!o) notFound();
  if (o.status === "pending" && olderThan(o.created_at, 90_000)) { await reconcile(o.id).catch(() => {}); o = (await getOrder(u.id, id.data))!; }
  const paid = ["paid", "partially_refunded"].includes(o.status);
  const view = paid ? { s: "printer", h: "Thank you. Your files are ready.", p: `Order ${o.number} is in your account, and a confirmation is on its way to ${o.email}.` }
    : o.status === "processing" ? { s: "clock", h: "Your bank is still confirming", p: "Some payment methods take a little longer. We will email you the moment your downloads unlock." }
    : o.status === "pending" ? { s: "clock", h: "Checking your payment", p: "This usually takes a few seconds. You can stay here or find the order in your account later." }
    : { s: "envelope", h: "The payment did not go through", p: "Nothing was unlocked. Your bag is still there if you want to try again." };
  return (
    <div className="wrap max-w-3xl pt-12 lg:pt-20">
      {o.status === "pending" && <AutoRefresh every={2500} times={40} />}
      {paid && <><AutoRefresh every={0} times={0} refreshShop />{!o.is_test && <TrackEvent name="purchase" onceKey={`purchase_${o.id}`} params={{ transaction_id: o.number, currency: o.currency.trim(), value: o.total_minor / 100, tax: o.tax_minor / 100, items: o.items.map((i: { product_id: string; product_name: string; total_minor: number }) => ({ item_id: i.product_id, item_name: i.product_name, price: i.total_minor / 100, quantity: 1 })) }} />}</>}
      <Sticker name={view.s} size={136} tilt={-6} eager />
      <h1 className="t-h1 mt-5">{view.h}</h1><p role="status" className="mt-4 max-w-xl text-lg">{view.p}</p>
      <ul className="mt-8 divide-y divide-line border-y border-line">{o.items.map((i: { id: string; product_name: string; variant_name: string; total_minor: number }) => <li key={i.id} className="flex justify-between gap-4 py-3"><span><span className="font-semibold text-ink">{i.product_name}</span><span className="block text-sm text-muted">{i.variant_name} license</span></span><span>{formatMoney(i.total_minor, o.currency.trim())}</span></li>)}<li className="flex justify-between gap-4 py-3 font-bold text-ink"><span>Total</span><span>{formatMoney(o.total_minor, o.currency.trim())}</span></li></ul>
      <p className="mt-7 flex flex-wrap gap-3">{paid ? <Link href="/account/downloads" className="btn btn-primary">Go to My downloads</Link> : <Link href="/cart" className="btn btn-primary">Back to your bag</Link>}<Link href={`/account/orders/${o.id}`} className="btn btn-outline">View order</Link></p>
    </div>
  );
}
