import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Head, Scroll } from "@/components/admin/ui";
import { currency, dates } from "@/server/admin/core";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { formatMoney } from "@/lib/money";
export const metadata: Metadata = { title: "Discounts" };
export default async function Discounts() {
  const formatDate = await dates();
  await requireStaff("discounts");
  const cur = await currency(), rows = await query("select d.*, (d.ends_at < now()) as over, (d.starts_at > now()) as soon, (select count(*)::int from discount_redemptions where discount_id = d.id) as uses, (select round(coalesce(sum(r.amount_minor / o.fx_rate), 0))::float8 from discount_redemptions r join orders o on o.id = r.order_id where r.discount_id = d.id) as given from discount_codes d order by is_active desc, created_at desc");
  return <><Head title="Discounts" text="Codes that customers type at checkout, or offers that apply on their own. Only one discount counts per order, the best one."><Link href="/admin/discounts/new" className="btn btn-primary btn-sm">Make a discount</Link></Head>
    {rows.length ? <Scroll><table className="tbl min-w-[40rem]"><thead><tr><th>Discount</th><th>Worth</th><th>When</th><th>Status</th><th className="num">Used</th><th className="num">Given away</th></tr></thead><tbody>{rows.map((d) => <tr key={d.id}><td><Link href={`/admin/discounts/${d.id}`} className="font-semibold text-ink hover:text-cobalt">{d.code ?? d.description}</Link><span className="block text-sm text-muted">{d.is_automatic ? "Applies on its own" : d.description !== d.code && d.description}</span></td><td>{d.kind === "percent" ? `${d.value}% off` : `${formatMoney(d.value, cur)} off`}{d.min_subtotal_minor > 0 && <span className="block text-sm text-muted">from {formatMoney(d.min_subtotal_minor, cur)}</span>}</td><td className="text-[.9375rem]">{d.starts_at || d.ends_at ? <>{d.starts_at && `From ${formatDate(d.starts_at)}`}{d.ends_at && ` until ${formatDate(d.ends_at)}`}</> : "Always"}</td><td>{!d.is_active ? "Off" : d.over ? "Ended" : d.soon ? "Starts later" : <strong className="text-leaf">Running</strong>}</td><td className="num">{d.uses}{d.max_redemptions && ` of ${d.max_redemptions}`}</td><td className="num">{formatMoney(d.given, cur)}</td></tr>)}</tbody></table></Scroll> : <Empty>No discounts yet.</Empty>}</>;
}
