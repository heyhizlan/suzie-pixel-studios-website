import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PrintButton } from "@/components/shop/print-button";
import { StatusTag } from "@/components/shop/order-row";
import { Logo } from "@/components/ui/logo";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/util";
import { getOrder } from "@/server/account";
import { requireUser } from "@/server/auth";
export const metadata: Metadata = { title: "Order" };
export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await requireUser("/account/orders"), o = z.uuid().safeParse(id).success ? await getOrder(u.id, id) : null;
  if (!o) notFound();
  const m = (n: number) => formatMoney(n, o.currency.trim()), good = ["paid", "partially_refunded"].includes(o.status);
  return (
    <>
      <Link href="/account/orders" className="no-print link inline-flex min-h-11 items-center">All orders</Link>
      <div className="receipt-cut mt-4 max-w-2xl"><div className="receipt px-5 pb-10 pt-7 sm:px-9">
        <div className="flex items-start justify-between gap-4"><Logo className="h-10 w-auto" /><StatusTag status={o.status} /></div>
        <h1 className="mt-6 text-3xl">Receipt {o.number}</h1><p className="mt-1 text-muted">{formatDate(o.paid_at ?? o.created_at, true)}, {o.email}</p>{o.is_test && <p className="mt-1 text-sm font-semibold text-brick">Test order. No money changed hands.</p>}
        <ul className="mt-6 border-y-2 border-dashed border-line py-2">{o.items.map((i: { id: string; product_name: string; variant_name: string; unit_price_minor: number; refunded_minor: number }) => <li key={i.id} className="flex justify-between gap-4 py-2"><span><span className="font-semibold text-ink">{i.product_name}</span><span className="block text-sm text-muted">{i.variant_name} license{i.refunded_minor > 0 && ", refunded"}</span></span><span>{m(i.unit_price_minor)}</span></li>)}</ul>
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1"><dt>Subtotal</dt><dd className="text-right">{m(o.subtotal_minor)}</dd>{o.discount_minor > 0 && <><dt>Discount</dt><dd className="text-right">&minus;{m(o.discount_minor)}</dd></>}<dt>Tax</dt><dd className="text-right">{m(o.tax_minor)}</dd><dt className="font-display text-xl font-extrabold text-ink">Total</dt><dd className="text-right font-display text-xl font-extrabold text-ink">{m(o.total_minor)}</dd>{o.refunded_minor > 0 && <><dt className="font-semibold text-brick">Refunded</dt><dd className="text-right font-semibold text-brick">&minus;{m(o.refunded_minor)}</dd></>}</dl>
        <p className="mt-5 text-sm text-muted">Digital products. No physical item was shipped.</p>
      </div></div>
      <p className="no-print mt-9 flex flex-wrap gap-3">{good && <Link href="/account/downloads" className="btn btn-primary">Go to My downloads</Link>}<PrintButton />{o.payment?.receipt_url && <a href={o.payment.receipt_url} className="btn btn-outline" rel="noopener" target="_blank">Stripe receipt</a>}</p>
      <p className="no-print mt-5">Something not right? <Link href={`/contact?order=${o.number}`} className="link">Contact us about this order</Link></p>
    </>
  );
}
