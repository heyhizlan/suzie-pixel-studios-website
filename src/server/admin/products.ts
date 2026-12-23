import "server-only";
import { query, type Sql } from "../db";
import { slugify } from "@/lib/util";

/** What still has to happen before customers can buy this. Empty means ready. */
export async function missing(q: Sql, id: string): Promise<string[]> {
  const [p] = await q(`select p.kind, p.name, (select count(*)::int from product_images where product_id = p.id) as images, (select count(*)::int from product_variants where product_id = p.id and is_active) as prices,
      (select count(*)::int from product_files f join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = p.id) as files,
      (select count(*)::int from product_file_versions v join product_files f on f.id = v.product_file_id where f.product_id = p.id and v.is_current and v.status in ('missing', 'error')) as broken,
      (select count(*)::int from bundle_items where bundle_id = p.id) as items,
      (select count(*)::int from bundle_items b join products x on x.id = b.product_id where b.bundle_id = p.id and not exists (select 1 from product_files f join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = x.id)) as empty_items
    from products p where p.id = $1`, [id]);
  if (!p) return ["The product no longer exists."];
  return [
    !p.images && "Add at least one picture", !p.prices && "Set a price", p.kind === "single" && !p.files && "Add the file customers will download", p.kind === "single" && p.broken && "Fix the file that could not be found",
    p.kind === "bundle" && p.items < 2 && "Put at least two printables in the bundle", p.kind === "bundle" && p.empty_items && "One of the printables inside has no file yet",
  ].filter(Boolean) as string[];
}
export async function freeSlug(q: Sql, base: string, table: "products" | "categories" | "collections" = "products", not?: string) {
  const s = slugify(base) || "untitled";
  const taken = new Set((await q(`select slug from ${table} where slug like $1 and id is distinct from $2::uuid`, [`${s}%`, not ?? null])).map((r) => r.slug));
  for (let i = 1; ; i++) { const t = i === 1 ? s : `${s}-${i}`; if (!taken.has(t)) return t; }
}

const THUMB = `(select coalesce((select x->>'url' from jsonb_array_elements(i.variants) x where (x->>'w')::int >= 320 order by (x->>'w')::int, x->>'fmt' desc limit 1), i.url) from product_images i where i.product_id = p.id order by i.position limit 1)`;
export interface PickItem { id: string; slug: string; name: string; kind: string; status: string; image: string | null; price: number }
export const pickList = async (): Promise<PickItem[]> => (await query(`select p.id, p.slug, p.name, p.kind, p.status, ${THUMB} as image, coalesce((select price_minor from product_variants where product_id = p.id and is_active order by position limit 1), 0) as price from products p where p.status <> 'archived' order by p.name`)) as PickItem[];

export const STATUSES = ["published", "draft", "scheduled", "archived"] as const;
export async function listAdminProducts(f: { q?: string; status?: string; kind?: string; flag?: string; category?: string; page: number }) {
  const w = ["true"], p: unknown[] = [], b = (v: unknown) => `$${p.push(v)}`;
  if (f.q) w.push(`(p.name ilike ${b(`%${f.q.replace(/[\\%_]/g, "\\$&")}%`)} or p.sku ilike $${p.length} or p.slug ilike $${p.length})`);
  if (f.status) w.push(`p.status = ${b(f.status)}`); else w.push("p.status <> 'archived'");
  if (f.kind) w.push(`p.kind = ${b(f.kind)}`);
  if (f.category) w.push(`exists (select 1 from product_categories pc where pc.product_id = p.id and pc.category_id = ${b(f.category)}::uuid)`);
  if (f.flag === "no-file") w.push("p.kind = 'single' and not exists (select 1 from product_files f join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = p.id)");
  if (f.flag === "no-image") w.push("not exists (select 1 from product_images i where i.product_id = p.id)");
  if (f.flag === "check-image") w.push("exists (select 1 from product_images i where i.product_id = p.id and i.needs_replacement)");
  if (f.flag === "no-category") w.push("p.primary_category_id is null");
  const sql = w.join(" and "), per = 40, total = (await query(`select count(*)::int as n from products p where ${sql}`, p))[0].n as number;
  const rows = await query(`select p.id, p.slug, p.name, p.kind, p.status, p.publish_at, p.updated_at, p.is_featured, c.name as category, ${THUMB} as image, v.price_minor, v.sale_price_minor, v.currency,
      (select count(*)::int from product_files f join product_file_versions x on x.product_file_id = f.id and x.is_current where f.product_id = p.id) as files, (select count(*)::int from bundle_items where bundle_id = p.id) as items,
      exists (select 1 from product_images i where i.product_id = p.id and i.needs_replacement) as check_image,
      (select count(*)::int from order_items oi join orders o on o.id = oi.order_id where oi.product_id = p.id and o.paid_at is not null) as sold
    from products p left join categories c on c.id = p.primary_category_id left join lateral (select * from product_variants where product_id = p.id and is_active order by position, price_minor limit 1) v on true
    where ${sql} order by p.updated_at desc, p.id limit ${per} offset ${b((f.page - 1) * per)}::int`, p);
  return { rows, total, pages: Math.max(1, Math.ceil(total / per)) };
}
export async function getAdminProduct(id: string, tz: string) {
  const [p] = await query(`select p.*, to_char(p.publish_at at time zone $2, 'YYYY-MM-DD"T"HH24:MI') as publish_local from products p where id = $1`, [id, tz]);
  if (!p) return null;
  const variants = await query(`select *, to_char(sale_starts_at at time zone $2, 'YYYY-MM-DD"T"HH24:MI') as sale_from, to_char(sale_ends_at at time zone $2, 'YYYY-MM-DD"T"HH24:MI') as sale_to from product_variants where product_id = $1 order by position`, [id, tz]);
  const images = await query("select * from product_images where product_id = $1 order by position", [id]);
  const files = await query(`select f.*, v.id as version_id, v.version, v.provider, v.storage_ref, v.file_name, v.mime_type, v.size_bytes, v.status, v.status_message, v.checked_at,
      (select count(*)::int from product_file_versions x where x.product_file_id = f.id) as versions from product_files f left join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = $1 order by f.position`, [id]);
  const cats = (await query("select category_id from product_categories where product_id = $1", [id])).map((r) => r.category_id as string);
  const cols = (await query("select collection_id from collection_products where product_id = $1", [id])).map((r) => r.collection_id as string);
  const items = (await query("select product_id from bundle_items where bundle_id = $1 order by position", [id])).map((r) => r.product_id as string);
  const inBundles = await query("select b.id, b.name from bundle_items bi join products b on b.id = bi.bundle_id where bi.product_id = $1", [id]);
  return { p, variants, images, files, cats, cols, items, inBundles, missing: await missing(query, id) };
}
