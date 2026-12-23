import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { Crumbs } from "@/components/shop/crumbs";
import { requireUser } from "@/server/auth";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export default async function Checkout() {
  const u = await requireUser("/checkout");
  return <div className="wrap max-w-5xl pt-8 lg:pt-12"><Crumbs trail={[["Your bag", "/cart"], ["Checkout", "/checkout"]]} /><h1 className="t-h1 mb-7 mt-3">Checkout</h1><CheckoutForm email={u.email} /><p className="mt-10 text-sm text-muted">Questions before you pay? <Link className="link" href="/contact">Send a note</Link>.</p></div>;
}
