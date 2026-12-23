import type { Metadata } from "next";
import Link from "next/link";
import { CategoryForm, type CatRow } from "@/components/admin/category-form";
import { Head } from "@/components/admin/ui";
import { Sticker } from "@/components/ui/sticker";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { plural } from "@/lib/util";
export const metadata: Metadata = { title: "Categories" };
export default async function Categories() {
  await requireStaff("catalog");
  const rows = (await query("select c.id, c.slug, c.name, c.short_name, c.description, c.sticker, c.parent_id, c.position, c.is_visible, c.seo_title, c.seo_description, (select count(*)::int from product_categories pc join products p on p.id = pc.product_id and p.status <> 'archived' where pc.category_id = c.id) as count from categories c order by c.position, c.name")) as unknown as CatRow[];
  const mains = rows.filter((r) => !r.parent_id), parents = mains.map((m) => [m.id, m.name] as [string, string]);
  const item = (c: CatRow, sub?: boolean) => <details key={c.id} className={sub ? "ml-6 border-t border-line sm:ml-14" : "border-t border-line"}><summary className="flex min-h-14 items-center gap-3 py-1.5">{!sub && c.sticker && <Sticker name={c.sticker} size={36} />}<span className="font-semibold text-ink">{c.name}</span>{!c.is_visible && <span className="text-sm text-muted">Hidden</span>}<span className="ml-auto text-[.9375rem] text-muted">{plural(c.count, "product")}</span></summary><div className="pb-5 pt-1"><p className="mb-3"><Link href={`/admin/products?category=${c.id}`} className="font-semibold text-cobalt hover:underline">See its products</Link></p><CategoryForm c={c} parents={parents} /></div></details>;
  return <><Head title="Categories" text="Main categories show in the menu and on the homepage. Open one to edit it." /><div className="max-w-4xl">{mains.map((m) => <div key={m.id}>{item(m)}{rows.filter((r) => r.parent_id === m.id).map((s) => item(s, true))}</div>)}<details className="mt-8"><summary className="btn btn-outline btn-sm list-none [&::-webkit-details-marker]:hidden">Add a category</summary><div className="mt-4"><CategoryForm parents={parents} /></div></details></div></>;
}
