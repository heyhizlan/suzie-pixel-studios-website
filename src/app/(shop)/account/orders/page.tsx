import type { Metadata } from "next";
import Link from "next/link";
import { OrderRow } from "@/components/shop/order-row";
import { getOrders } from "@/server/account";
import { requireUser } from "@/server/auth";
export const metadata: Metadata = { title: "Orders" };
export default async function Orders() {
  const u = await requireUser("/account/orders"), list = await getOrders(u.id);
  return <><h1 className="t-h1">Orders</h1>{list.length ? <ul className="mt-6 border-b border-line">{list.map((o) => <OrderRow key={o.id} o={o} />)}</ul> : <p className="mt-4 text-lg">No orders yet. Free printables show up in <Link className="link" href="/account/downloads">My downloads</Link>, not here.</p>}</>;
}
