import type { Metadata } from "next";
import Link from "next/link";
import { dates } from "@/server/admin/core";
import { reviewOp } from "@/app/admin-actions";
import { Op } from "@/components/admin/form";
import { Empty, Head, Tabs, type Q } from "@/components/admin/ui";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Reviews" };
export default async function Reviews({ searchParams }: { searchParams: Promise<Q> }) {
  const formatDate = await dates();
  await requireStaff("reviews");
  const s = await searchParams, st = ["published", "hidden"].includes(s.status ?? "") ? s.status! : "pending", rows = await query("select r.*, p.name, p.slug, exists (select 1 from entitlements e where e.user_id = r.user_id and e.product_id = r.product_id) as owns from reviews r join products p on p.id = r.product_id where r.status = $1 order by r.created_at desc limit 200", [st]);
  return <><Head title="Reviews" text="Only people who own a printable can review it. Nothing shows in the shop until you publish it. Reviews cannot be written or edited here." />
    <Tabs base="/admin/reviews" q={{ status: st === "pending" ? undefined : st }} param="status" tabs={[["", "Waiting"], ["published", "Published"], ["hidden", "Hidden"]]} />
    {rows.length ? <ul className="max-w-3xl">{rows.map((r) => <li key={r.id} className="border-b border-line py-5"><p className="font-semibold text-ink">{r.rating} out of 5, {r.display_name}</p><p className="text-sm text-muted">{formatDate(r.created_at)} about <Link className="link" href={`/products/${r.slug}`}>{r.name}</Link>{r.owns ? ". Owns it." : ". No longer owns it."}</p>{r.body && <p className="mt-2 whitespace-pre-line">{r.body}</p>}<div className="mt-3 flex flex-wrap gap-2.5">{st !== "published" && <Op action={reviewOp} fields={{ id: r.id, op: "published" }} className="btn btn-primary btn-sm">Publish</Op>}{st !== "hidden" && <Op action={reviewOp} fields={{ id: r.id, op: "hidden" }}>Hide</Op>}<Op action={reviewOp} fields={{ id: r.id, op: "delete" }} className="btn btn-danger btn-sm" confirm="Delete this review for good?">Delete</Op></div></li>)}</ul> : <Empty>{st === "pending" ? "Nothing waiting. New reviews land here first." : "None yet."}</Empty>}</>;
}
