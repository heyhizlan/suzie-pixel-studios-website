import type { Metadata } from "next";
import Link from "next/link";
import { dates } from "@/server/admin/core";
import { ProductList } from "@/components/admin/product-list";
import { Head, Pager, PRODUCT_STATUS, SearchBox, Tabs, type Q } from "@/components/admin/ui";
import { listAdminProducts } from "@/server/admin/products";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { plural } from "@/lib/util";
export const metadata: Metadata = { title: "Products" };
const FLAG: Record<string, string> = { "no-file": "without a file", "no-image": "without a picture", "check-image": "with a picture to check", "no-category": "without a category" };
export default async function Products({ searchParams }: { searchParams: Promise<Q> }) {
  const formatDate = await dates();
  await requireStaff("catalog");
  const s = await searchParams, page = Math.max(1, Number(s.page) || 1), q: Q = { q: s.q, status: s.status, flag: s.flag, kind: s.kind, category: /^[0-9a-f-]{36}$/.test(s.category ?? "") ? s.category : undefined };
  const { rows, total, pages } = await listAdminProducts({ ...q, page }), cats = await query("select id, name from categories order by name"), cols = await query("select id, name from collections order by name"), base = "/admin/products";
  return (
    <>
      <Head title="Products" text={`${plural(total, "product")}${q.flag && FLAG[q.flag] ? ` ${FLAG[q.flag]}` : ""}`}><a download href="/api/admin/export?what=products" className="btn btn-outline btn-sm">Export CSV</a><Link href="/admin/import" className="btn btn-outline btn-sm">Import</Link><Link href="/admin/products/new" className="btn btn-primary btn-sm">Add a product</Link></Head>
      <Tabs base={base} q={q} param="status" tabs={[["", "All"], ["published", "In the shop"], ["draft", "Drafts"], ["scheduled", "Scheduled"], ["archived", "Archived"]]} />
      <div className="flex flex-wrap items-start gap-x-6"><div className="min-w-72 flex-1"><SearchBox base={base} q={q} placeholder="Name, SKU or address" /></div>{q.flag || q.kind || q.category ? <Link href={base} className="link py-2">Clear filters</Link> : <p className="flex flex-wrap gap-x-4 py-2 text-[.9375rem]"><span className="text-muted">Find:</span>{Object.entries(FLAG).map(([k, l]) => <Link key={k} className="font-semibold text-cobalt hover:underline" href={`${base}?flag=${k}`}>{l}</Link>)}</p>}</div>
      <ProductList empty={`Nothing here. ${q.q ? "Try another word." : "Add a product to get going."}`} key={JSON.stringify([q, page])} statuses={PRODUCT_STATUS} categories={cats.map((c) => [c.id, c.name])} collections={cols.map((c) => [c.id, c.name])} rows={rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, status: r.status, image: r.image, category: r.category, price: r.price_minor, sale: r.sale_price_minor, currency: (r.currency ?? "USD").trim(), files: r.files, items: r.items, sold: r.sold, check: r.check_image, when: r.status === "scheduled" ? formatDate(r.publish_at, true) : null, featured: r.is_featured }))} />
      <Pager base={base} q={q} page={page} pages={pages} />
    </>
  );
}
