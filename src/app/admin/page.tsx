import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Stat } from "@/components/admin/bars";
import { SalesChart } from "@/components/admin/chart";
import { Empty, Head, Scroll, Section, StatusTag } from "@/components/admin/ui";
import { can, requireStaff } from "@/server/auth";
import { currency, dates } from "@/server/admin/core";
import { period, report, testMode, todo } from "@/server/admin/report";
import { query } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { plural } from "@/lib/util";
export const metadata: Metadata = { title: "Overview" };
export default async function Overview({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const formatDate = await dates();
  const u = await requireStaff("overview"), cur = await currency(), test = await testMode(), money = can(u, "analytics"), p = await period({ range: "30" }), r = money ? await report(p, test) : null, tasks = await todo();
  const orders = await query("select o.*, (select string_agg(product_name, ', ') from order_items where order_id = o.id) as items from orders o where paid_at is not null order by paid_at desc limit 6"), m = (n: number) => formatMoney(n, cur);
  return (
    <>
      <Head title={u.firstName ? `Hi, ${u.firstName}` : "Overview"}>{can(u, "catalog") && <Link href="/admin/products/new" className="btn btn-primary btn-sm">Add a product</Link>}</Head>
      {(await searchParams).denied && <p role="alert" className="mb-6 rounded-lg bg-[#fff3c9] px-4 py-3 font-semibold text-ink">Your role does not include that page. An owner can change that in Settings.</p>}
      {test && <p className="mb-6 rounded-lg bg-peri px-4 py-3 text-[.9375rem] text-ink">These numbers come from test orders, because live payments are not switched on yet.</p>}
      {tasks.length > 0 && <section aria-label="Needs attention" className="mb-9"><h2 className="a-h2 mb-1">Needs you</h2><ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">{tasks.map((t) => <li key={t.text} className="border-b border-line"><Link href={t.href} className="flex min-h-12 items-baseline gap-3 py-2 hover:text-cobalt"><span className="min-w-7 font-display text-xl font-extrabold text-ink">{t.n}</span><span className="hover:underline">{t.text}</span></Link></li>)}</ul></section>}
      {r && <><h2 className="a-h2 mb-4">Last 30 days</h2><div className="grid grid-cols-2 gap-x-6 gap-y-6 xl:grid-cols-4"><Stat label="Net sales" value={m(r.now.net)} now={r.now.net} before={r.before.net} /><Stat label="Orders" value={String(r.now.orders)} now={r.now.orders} before={r.before.orders} /><Stat label="Average order" value={r.now.aov === null ? "" : m(Math.round(r.now.aov))} none={r.now.aov === null} now={r.now.aov} before={r.before.aov} /><Stat label="Downloads" value={String(r.now.downloads)} now={r.now.downloads} before={r.before.downloads} /></div>
        <Section title="Sales after discounts" side={<Link href="/admin/analytics" className="link">All numbers</Link>}><SalesChart data={r.chart} currency={cur} step={r.step} /></Section></>}
      <div className="grid gap-x-12 *:min-w-0 xl:grid-cols-[1.6fr_1fr]">
        <Section title="Latest orders" side={<Link href="/admin/orders" className="link">All orders</Link>}>{orders.length ? <Scroll><table className="tbl min-w-[34rem]"><thead><tr><th>Order</th><th>What</th><th>Status</th><th className="num">Total</th></tr></thead><tbody>{orders.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`} className="whitespace-nowrap font-semibold text-ink hover:text-cobalt">{o.number}</Link><span className="block whitespace-nowrap text-sm text-muted">{formatDate(o.paid_at)}</span></td><td><span className="line-clamp-2">{o.items}</span><span className="text-sm text-muted">{o.customer_name || o.email}</span></td><td><StatusTag status={o.status} /></td><td className="num">{formatMoney(o.total_minor, o.currency.trim())}</td></tr>)}</tbody></table></Scroll> : <Empty>No orders yet. They show up here the moment a payment is confirmed.</Empty>}</Section>
        {r && <Section title="Selling well" text="By sales, last 30 days">{r.products.some((x) => x.sold) ? <Bars rows={r.products.filter((x) => x.sold).slice(0, 6).map((x) => ({ label: x.name, value: x.revenue, note: `${plural(x.sold, "sale")}` }))} format={m} /> : <Empty>Nothing sold in this period.</Empty>}</Section>}
      </div>
    </>
  );
}
