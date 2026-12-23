import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Head, PRODUCT_STATUS, Scroll, StatusTag, Thumb } from "@/components/admin/ui";
import { listAdminProducts } from "@/server/admin/products";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { formatMoney } from "@/lib/money";
export const metadata: Metadata = { title: "Bundles" };
export default async function Bundles() {
  await requireStaff("catalog");
  const { rows } = await listAdminProducts({ kind: "bundle", page: 1 });
  const sums = Object.fromEntries((await query("select b.bundle_id, sum(v.price_minor)::int as total from bundle_items b join product_variants v on v.product_id = b.product_id and v.license_type = 'personal' and v.is_active group by 1")).map((r) => [r.bundle_id, r.total as number]));
  return (
    <>
      <Head title="Bundles" text="Several printables for one price. Customers get every printable inside in their downloads."><Link href="/admin/products/new?kind=bundle" className="btn btn-primary btn-sm">Make a bundle</Link></Head>
      {rows.length ? <Scroll><table className="tbl min-w-[42rem]"><thead><tr><th>Bundle</th><th>Status</th><th className="num">Inside</th><th className="num">Bought separately</th><th className="num">Bundle price</th><th className="num">Saving</th><th className="num">Sold</th></tr></thead><tbody>{rows.map((r) => { const cur = (r.currency ?? "USD").trim(), price = r.sale_price_minor ?? r.price_minor ?? 0, sum = sums[r.id] ?? 0; return <tr key={r.id}><td><Link href={`/admin/products/${r.id}`} className="flex items-center gap-3 font-semibold text-ink hover:text-cobalt"><Thumb src={r.image} />{r.name}</Link></td><td><StatusTag status={r.status} map={PRODUCT_STATUS} /></td><td className="num">{r.items}</td><td className="num">{formatMoney(sum, cur)}</td><td className="num">{formatMoney(price, cur)}</td><td className={`num ${sum > price ? "" : "font-semibold text-brick"}`}>{sum > price ? `${Math.round((1 - price / sum) * 100)}%` : "None"}</td><td className="num">{r.sold}</td></tr>; })}</tbody></table></Scroll> : <Empty>No bundles yet.</Empty>}
    </>
  );
}
