import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { duplicateProduct } from "@/app/admin-actions";
import { Files } from "@/components/admin/files";
import { Op } from "@/components/admin/form";
import { Pictures } from "@/components/admin/pictures";
import { ProductEditor, type EditorProduct } from "@/components/admin/product-editor";
import { Head, PRODUCT_STATUS, Section, StatusTag } from "@/components/admin/ui";
import { currency, zone, dates } from "@/server/admin/core";
import { getAdminProduct, pickList } from "@/server/admin/products";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { env, siteUrl } from "@/server/env";
import { CODES } from "@/lib/currencies";
import { getRates } from "@/server/currency";
import { minorFactor } from "@/lib/money";
import { productPath } from "@/lib/util";
export const metadata: Metadata = { title: "Product" };
const NEW: EditorProduct = { kind: "single", slug: "", sku: "", name: "", shortDescription: "", description: "", status: "draft", publishAt: "", category: "", categories: [], collections: [], format: "PDF", dimensions: "US Letter", pageCount: "", isEditable: false, software: "", included: "", howToUse: "1. Buy or claim the printable and open **My downloads**.\n2. Download the file to a computer for the best print dialog.\n3. Print what you need, as often as you need.", printing: "- Print at 100% or \"actual size\".\n- Card stock works best for signs. Plain paper is fine for worksheets.", licenseNote: "", faqs: "", ages: [], grades: [], occasions: [], tags: [], isFeatured: false, featuredRank: "0", fit: "contain", focus: "50% 50%", background: "", seoTitle: "", seoDescription: "", price: "", local: {}, sale: "", saleFrom: "", saleTo: "", extended: false, extPrice: "", items: [], originalTitle: "" };
export default async function Product({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string; new?: string }> }) {
  const formatDate = await dates();
  await requireStaff("catalog");
  const { id } = await params, s = await searchParams, isNew = id === "new", tz = await zone(), cur = await currency(), d = isNew ? null : /^[0-9a-f-]{36}$/.test(id) ? await getAdminProduct(id, tz) : null;
  if (!isNew && !d) notFound();
  const money = (n: number | null | undefined) => (n == null ? "" : (n / minorFactor(cur)).toFixed(minorFactor(cur) === 1 ? 0 : 2)), distinct = async (c: string) => (await query(`select v from (select unnest(${c}) as v from products) x group by v order by count(*) desc, v limit 24`)).map((r) => r.v as string);
  const known = { categories: (await query("select id, name, parent_id from categories order by position, name")).map((c) => ({ id: c.id, name: c.name, parent: c.parent_id })), collections: (await query("select id, name from collections order by position")).map((c) => ({ id: c.id, name: c.name })), ages: await distinct("age_groups"), grades: await distinct("grade_levels"), occasions: await distinct("occasions"), tags: await distinct("tags"), products: await pickList(), currency: cur, rates: (await getRates()).rates, timezone: tz, site: siteUrl().replace(/^https?:\/\//, "") };
  const v = d?.variants.find((x) => x.license_type === "personal"), e = d?.variants.find((x) => x.license_type === "extended" && x.is_active), x = d?.p;
  const p: EditorProduct = !x ? { ...NEW, kind: s.kind === "bundle" ? "bundle" : "single" } : {
    id: x.id, kind: x.kind, slug: x.slug, sku: x.sku ?? "", name: x.name, shortDescription: x.short_description, description: x.description, status: x.status, publishAt: x.publish_local ?? "", category: x.primary_category_id ?? "", categories: d!.cats, collections: d!.cols, format: x.format, dimensions: x.dimensions ?? "", pageCount: x.page_count ? String(x.page_count) : "", isEditable: x.is_editable, software: x.software ?? "",
    included: x.whats_included.join("\n"), howToUse: x.how_to_use, printing: x.printing_instructions, licenseNote: x.license_note, faqs: x.faqs.map((f: { q: string; a: string }) => `${f.q}\n${f.a}`).join("\n\n"), ages: x.age_groups, grades: x.grade_levels, occasions: x.occasions, tags: x.tags, isFeatured: x.is_featured, featuredRank: String(x.featured_rank), fit: x.image_fit, focus: x.image_focus, background: x.image_background ?? "", seoTitle: x.seo_title ?? "", seoDescription: x.seo_description ?? "",
    price: money(v?.price_minor), local: Object.fromEntries(CODES.filter((c) => v?.local_prices?.[c] != null).map((c) => [c, (v!.local_prices[c] / 100).toFixed(2)])), sale: money(v?.sale_price_minor), saleFrom: v?.sale_from ?? "", saleTo: v?.sale_to ?? "", extended: !!e, extPrice: money(e?.price_minor), items: d!.items, originalTitle: x.source?.title ?? "",
  };
  const past = d?.files.length ? await query("select id, product_file_id, version, created_at from product_file_versions where product_file_id = any($1::uuid[]) and not is_current order by version desc", [d.files.map((f) => f.id)]) : [];
  const providers = ["google_drive", "external_link", ...(env.r2Files() ? ["r2"] : [])]; let demo = false; try { demo = env.drive().mode === "demo"; } catch {}
  if (demo) providers.unshift("demo");
  return (
    <>
      <p className="mb-2"><Link href={p.kind === "bundle" ? "/admin/bundles" : "/admin/products"} className="link text-[.9375rem]">{p.kind === "bundle" ? "All bundles" : "All products"}</Link></p>
      <Head title={isNew ? (p.kind === "bundle" ? "New bundle" : "New product") : p.name} text={isNew ? "Save it as a draft first. Pictures and files come right after." : undefined}>{d && <><StatusTag status={p.status} map={PRODUCT_STATUS} /><Link href={p.status === "published" ? productPath(p) : `/preview/${p.slug}`} target="_blank" className="btn btn-outline btn-sm">{p.status === "published" ? "See it in the shop" : "Preview"}</Link><Op action={duplicateProduct} fields={{ id }}>Duplicate</Op></>}</Head>
      {s.new && <p role="status" className="mb-6 rounded-lg bg-mint px-4 py-3 font-semibold text-ink">Draft saved. {p.kind === "bundle" ? "Add a picture" : "Add pictures and the customer file"}, then set the status to In the shop.</p>}
      <ProductEditor key={p.id ?? "new"} p={p} known={known} gaps={d?.missing ?? []} top={d && <>
        <Section title="Pictures" text="The first one is the cover. Drag to reorder. Pictures save on their own." className="mt-0"><Pictures productId={p.id!} fit={p.fit} background={p.background || null} images={d.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt, width: i.width, height: i.height, fit: i.fit, focus: i.focus, background: i.background, needs_replacement: i.needs_replacement, thumb: i.variants.find((z: { w: number; fmt: string }) => z.fmt === "webp" && z.w >= 480)?.url ?? i.url }))} /></Section>
        {p.kind === "single" && <Section title="Customer files" text="What people download after paying. Links stay on the server and are never shown to customers."><Files productId={p.id!} slug={p.slug} providers={providers} files={d.files.map((f) => ({ id: f.id, label: f.label, instructions: f.instructions, versionId: f.version_id, version: f.version, provider: f.provider, ref: f.storage_ref, fileName: f.file_name, size: f.size_bytes, status: f.status, message: f.status_message, versions: f.versions, checked: f.checked_at ? formatDate(f.checked_at) : null, past: past.filter((z) => z.product_file_id === f.id).map((z) => ({ id: z.id, version: z.version, date: formatDate(z.created_at) })) }))} /></Section>}
        {d.inBundles.length > 0 && <p className="mt-6 text-[.9375rem]">Part of {d.inBundles.map((b, i) => <span key={b.id}>{i > 0 && ", "}<Link className="link" href={`/admin/products/${b.id}`}>{b.name}</Link></span>)}.</p>}</>} />
    </>
  );
}
