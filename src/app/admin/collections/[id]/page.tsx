import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveCollection } from "@/app/admin-actions";
import { ActionForm, Check, Field, Op, Picker } from "@/components/admin/form";
import { Head } from "@/components/admin/ui";
import { pickList } from "@/server/admin/products";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Collection" };
export default async function Collection({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("catalog");
  const { id } = await params, isNew = id === "new", [c] = isNew ? [] : /^[0-9a-f-]{36}$/.test(id) ? await query("select * from collections where id = $1", [id]) : [];
  if (!isNew && !c) notFound();
  const items = c ? (await query("select product_id from collection_products where collection_id = $1 order by position, product_id", [id])).map((r) => r.product_id as string) : [];
  return (
    <><p className="mb-2"><Link href="/admin/collections" className="link text-[.9375rem]">All collections</Link></p>
      <Head title={c?.name ?? "New collection"}>{c?.is_published && <Link href={`/collections/${c.slug}`} target="_blank" className="btn btn-outline btn-sm">See it in the shop</Link>}</Head>
      <ActionForm key={c?.slug ?? "new"} action={saveCollection} className="grid max-w-3xl gap-5" save={c ? "Save collection" : "Create collection"} extra={c && <Op action={saveCollection} fields={{ id, op: "delete", name: c.name }} className="btn btn-danger btn-sm" confirm={`Delete "${c.name}"? The printables stay in the shop.`}>Delete</Op>}>
        {c && <input type="hidden" name="id" value={id} />}
        <Field label="Name" name="name" required defaultValue={c?.name} maxLength={80} /><Field label="One line for the homepage" name="tagline" defaultValue={c?.tagline} maxLength={160} /><Field label="Description" name="description" area rows={3} defaultValue={c?.description} />
        <div className="grid gap-5 sm:grid-cols-3"><Field label="Web address" name="slug" defaultValue={c?.slug} /><Field label="Order" name="position" inputMode="numeric" defaultValue={c?.position} /><div><label className="label" htmlFor="tint">Background color</label><input id="tint" type="color" name="tint" defaultValue={c?.tint ?? "#E3E8FF"} className="h-12 w-20 cursor-pointer" /></div></div>
        <Picker name="items" label="Printables, in this order" items={await pickList()} value={items} />
        <Check name="published" label="Show in the shop" defaultChecked={c?.is_published ?? false} />
        <details><summary className="min-h-9 font-semibold text-cobalt">Search engines</summary><div className="mt-2 grid gap-4"><Field label="Search title" name="seoTitle" defaultValue={c?.seo_title ?? ""} /><Field label="Search description" name="seoDescription" area rows={2} defaultValue={c?.seo_description ?? ""} /></div></details>
      </ActionForm></>
  );
}
