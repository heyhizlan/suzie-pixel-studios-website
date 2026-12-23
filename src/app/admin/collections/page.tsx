import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Head, Scroll } from "@/components/admin/ui";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Collections" };
export default async function Collections() {
  await requireStaff("catalog");
  const rows = await query("select c.*, (select count(*)::int from collection_products where collection_id = c.id) as n from collections c order by position");
  return <><Head title="Collections" text="Hand-picked sets around a moment, like Teacher appreciation week. They can be featured on the homepage."><Link href="/admin/collections/new" className="btn btn-primary btn-sm">Make a collection</Link></Head>
    {rows.length ? <Scroll><table className="tbl min-w-[32rem]"><thead><tr><th>Collection</th><th>Showing</th><th className="num">Printables</th><th className="num">Order</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/admin/collections/${r.id}`} className="flex items-center gap-3 font-semibold text-ink hover:text-cobalt"><span className="h-9 w-11 shrink-0 rounded" style={{ background: r.tint }} /><span>{r.name}<span className="block text-sm font-normal text-muted">{r.tagline}</span></span></Link></td><td>{r.is_published ? "Yes" : "No"}</td><td className="num">{r.n}</td><td className="num">{r.position}</td></tr>)}</tbody></table></Scroll> : <Empty>No collections yet.</Empty>}</>;
}
