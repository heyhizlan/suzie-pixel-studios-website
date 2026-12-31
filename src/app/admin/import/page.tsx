import type { Metadata } from "next";
import Link from "next/link";
import { Importer } from "@/components/admin/importer";
import { Head, Section } from "@/components/admin/ui";
import { pictureId } from "@/lib/etsy-csv";
import { currency, dates } from "@/server/admin/core";
import { requireStaff } from "@/server/auth";
import { getRates } from "@/server/currency";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Import from Etsy" };
export default async function Import() {
  const formatDate = await dates();
  await requireStaff("catalog");
  const known = await query("select coalesce(source->>'title', name) as title, coalesce(sku, '') as sku, coalesce(source->'images', '[]'::jsonb) as images from products"), cats = await query("select slug, name from categories order by position, name"), past = await query("select b.id, b.file_name, b.created_at, count(r.id) filter (where r.status = 'imported')::int as ok, count(r.id) filter (where r.status = 'failed')::int as bad, coalesce(sum(cardinality(r.image_urls)) filter (where r.product_id is not null and r.images_done < cardinality(r.image_urls)), 0)::int as pics from import_batches b left join import_rows r on r.batch_id = b.id group by b.id order by b.created_at desc limit 10");
  return <><Head title="Import from Etsy" text="A one-time move of your listings. In Etsy: Shop Manager, Settings, Options, Download data, then the listings CSV. Customers and orders are not imported." /><Importer currency={await currency()} rates={(await getRates()).rates} categories={cats.map((c) => ({ slug: c.slug, name: c.name }))} known={known.map((k) => ({ title: k.title, sku: k.sku, images: (k.images as string[]).map(pictureId) }))} />
    {past.length > 0 && <Section title="Earlier imports"><ul className="max-w-3xl border-t border-line">{past.map((b) => <li key={b.id} className="border-b border-line py-3"><Link href={`/admin/import/${b.id}`} className="font-semibold text-ink hover:text-cobalt">{b.file_name}</Link><span className="block text-sm text-muted">{formatDate(b.created_at, true)}. {b.ok} added, {b.bad} not added{b.pics > 0 && ", pictures still to copy"}.</span></li>)}</ul></Section>}</>;
}
