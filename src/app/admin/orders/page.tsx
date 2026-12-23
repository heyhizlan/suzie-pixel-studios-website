import type { Metadata } from "next";
import Link from "next/link";
import { dates } from "@/server/admin/core";
import { Empty, Head, Pager, Scroll, SearchBox, StatusTag, Tabs, type Q } from "@/components/admin/ui";
import { can, requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { plural } from "@/lib/util";
export const metadata: Metadata = { title: "Orders" };
const WHERE: Record<string, string> = { "": "o.paid_at is not null", attention: "(o.needs_review or o.status in ('disputed', 'processing'))", refunded: "o.refunded_minor > 0", open: "o.paid_at is null", free: "o.total_minor = 0 and o.paid_at is not null" };
export default async function Orders({ searchParams }: { searchParams: Promise<Q> }) {
  const formatDate = await dates();
  const u = await requireStaff("orders"), s = await searchParams, q: Q = { q: s.q?.trim(), status: s.status && s.status in WHERE ? s.status : undefined }, page = Math.max(1, Number(s.page) || 1), per = 40, p: unknown[] = [];
  let w = WHERE[q.status ?? ""];
  if (q.q) { p.push(`%${q.q.replace(/[\\%_]/g, "\\$&")}%`); w = `(o.number ilike $1 or o.email ilike $1 or o.customer_name ilike $1 or exists (select 1 from order_items i where i.order_id = o.id and i.product_name ilike $1))`; }
  const total = (await query(`select count(*)::int as n from orders o where ${w}`, p))[0].n as number;
  const rows = await query(`select o.*, (select string_agg(product_name, ', ') from order_items where order_id = o.id) as items from orders o where ${w} order by coalesce(o.paid_at, o.created_at) desc limit ${per} offset ${(page - 1) * per}`, p);
  return (
    <><Head title="Orders" text={plural(total, "order")}>{can(u, "analytics") && <a download href="/api/admin/export?what=orders" className="btn btn-outline btn-sm">Export CSV</a>}</Head>
      <Tabs base="/admin/orders" q={q} param="status" tabs={[["", "Paid"], ["attention", "Needs a look"], ["refunded", "Refunded"], ["open", "Not paid"], ["free", "Free"]]} />
      <SearchBox base="/admin/orders" q={q} placeholder="Order number, name, email or product" />
      {rows.length ? <Scroll><table className="tbl min-w-[44rem]"><thead><tr><th>Order</th><th>Customer</th><th>What</th><th>Status</th><th className="num">Total</th></tr></thead><tbody>{rows.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`} className="font-semibold text-ink hover:text-cobalt">{o.number}</Link><span className="block whitespace-nowrap text-sm text-muted">{formatDate(o.paid_at ?? o.created_at, true)}</span></td><td>{o.customer_name || "No name"}<span className="block text-sm text-muted">{o.email}</span></td><td className="max-w-xs"><span className="line-clamp-2">{o.items}</span></td><td><StatusTag status={o.status} />{o.needs_review && <span className="block text-sm font-semibold text-brick">Needs a look</span>}{o.is_test && <span className="block text-sm text-muted">Test</span>}</td><td className="num">{formatMoney(o.total_minor, o.currency.trim())}{o.refunded_minor > 0 && <span className="block text-sm text-muted">{formatMoney(o.refunded_minor, o.currency.trim())} back</span>}</td></tr>)}</tbody></table></Scroll> : <Empty>{q.q ? "No orders match that search." : "No orders here."}</Empty>}
      <Pager base="/admin/orders" q={q} page={page} pages={Math.ceil(total / per)} /></>
  );
}
