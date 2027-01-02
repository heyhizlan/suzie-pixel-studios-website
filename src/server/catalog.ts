import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import type { Fx } from "@/lib/currencies";
import { CURRENCY, getFx, LIST_PRICE, PRICE_NOW } from "./currency";
import { query, one } from "./db";

export interface ImageDTO { url: string; alt: string; width: number; height: number; variants: { w: number; fmt: string; url: string }[]; fit: string | null; focus: string | null; background: string | null }
export interface CardDTO {
  id: string; slug: string; kind: "single" | "bundle"; name: string; format: string; isEditable: boolean; variantId: string; variantCount: number;
  price: number; was: number | null; currency: string; images: ImageDTO[]; fit: string; focus: string; background: string | null;
  category: string | null; publishedAt: string | null; ratingAvg: number | null; ratingCount: number; itemCount: number;
}
export interface VariantDTO { id: string; name: string; licenseType: string; price: number; was: number | null; currency: string }
export interface ProductDTO extends CardDTO {
  shortDescription: string; description: string; dimensions: string | null; pageCount: number | null; software: string | null; included: string[];
  howToUse: string; printing: string; licenseNote: string; faqs: { q: string; a: string }[]; ages: string[]; grades: string[]; occasions: string[]; tags: string[];
  variants: VariantDTO[]; categorySlug: string | null; parentSlug: string | null; parentName: string | null; seoTitle: string | null; seoDescription: string | null; files: { label: string; kind: string }[]; updatedAt: string; status: string;
}
export interface CategoryDTO { id: string; parentId: string | null; slug: string; name: string; shortName: string; description: string; sticker: string | null; seoTitle: string | null; seoDescription: string | null; count: number }
export interface CollectionDTO { id: string; slug: string; name: string; tagline: string; description: string; tint: string; seoTitle: string | null; seoDescription: string | null; count: number }

export const LIVE = "(p.status = 'published' or (p.status = 'scheduled' and p.publish_at <= now()))";
const IMG = "jsonb_build_object('url', i.url, 'alt', i.alt, 'width', i.width, 'height', i.height, 'variants', i.variants, 'fit', i.fit, 'focus', i.focus, 'background', i.background)";

const CARD_COLS = (fx: Fx) => `p.id, p.slug, p.kind, p.name, p.format, p.is_editable, p.image_fit, p.image_focus, p.image_background, coalesce(p.published_at, p.publish_at) as published_at,
  v.id as variant_id, ${LIST_PRICE("v", fx)} as price_minor, ${PRICE_NOW("v", fx)} as price_now, ${CURRENCY("v", fx)} as currency, c.name as category_name,
  (select count(*)::int from product_variants x where x.product_id = p.id and x.is_active) as variant_count,
  (select count(*)::int from bundle_items b where b.bundle_id = p.id) as item_count,
  coalesce((select jsonb_agg(${IMG} order by i.position) from (select * from product_images where product_id = p.id order by position limit 3) i), '[]') as images,
  r.rating_avg, coalesce(r.rating_count, 0) as rating_count`;
const CARD_FROM = `from products p
  join lateral (select * from product_variants x where x.product_id = p.id and x.is_active order by x.position, x.price_minor limit 1) v on true
  left join categories c on c.id = p.primary_category_id
  left join lateral (select round(avg(rating), 1)::float8 as rating_avg, count(*)::int as rating_count from reviews where product_id = p.id and status = 'published') r on true`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const iso = (d: any): string | null => (d ? new Date(d).toISOString() : null);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const card = (r: any): CardDTO => ({
  id: r.id, slug: r.slug, kind: r.kind, name: r.name, format: r.format, isEditable: r.is_editable, variantId: r.variant_id, variantCount: r.variant_count,
  price: r.price_now, was: r.price_now < r.price_minor ? r.price_minor : null, currency: r.currency.trim(), images: r.images, fit: r.image_fit, focus: r.image_focus, background: r.image_background,
  category: r.category_name, publishedAt: iso(r.published_at), ratingAvg: r.rating_avg, ratingCount: r.rating_count, itemCount: r.item_count,
});

const TAG = "catalog";
const cached = <A extends unknown[], T>(name: string, fn: (...a: A) => Promise<T>) => unstable_cache(fn, ["v1", name], { tags: [TAG], revalidate: 120 });
/** Same, for anything with a price in it: kept apart per currency, in the currency of whoever is asking. */
function priced<A extends unknown[], T>(name: string, fn: (fx: Fx, ...a: A) => Promise<T>) {
  const c = cached(name, fn);
  return async (...a: A) => c(await getFx(), ...a);
}
/** Call after any admin change that customers should see straight away. */
export const refreshCatalog = () => revalidateTag(TAG, { expire: 0 });

// ── categories & collections ────────────────────────────────────────────────
export const getCategories = cached("categories", async (): Promise<CategoryDTO[]> => (await query(
  `select c.*, (select count(distinct p.id)::int from products p join product_categories pc on pc.product_id = p.id
      where ${LIVE} and pc.category_id in (select id from categories where id = c.id or parent_id = c.id)) as count
   from categories c where c.is_visible order by c.position, c.name`))
  .map((c) => ({ id: c.id, parentId: c.parent_id, slug: c.slug, name: c.name, shortName: c.short_name ?? c.name, description: c.description, sticker: c.sticker, seoTitle: c.seo_title, seoDescription: c.seo_description, count: c.count })));

export const getCollections = cached("collections", async (): Promise<CollectionDTO[]> => (await query(
  `select c.*, (select count(*)::int from collection_products cp join products p on p.id = cp.product_id where cp.collection_id = c.id and ${LIVE}) as count
   from collections c where c.is_published order by c.position, c.name`))
  .map((c) => ({ id: c.id, slug: c.slug, name: c.name, tagline: c.tagline, description: c.description, tint: c.tint, seoTitle: c.seo_title, seoDescription: c.seo_description, count: c.count })));

// ── listing ─────────────────────────────────────────────────────────────────
export const SORTS = { featured: "Featured", newest: "Newest", "price-asc": "Price, low to high", "price-desc": "Price, high to low", name: "Name, A to Z" } as const;
export type Sort = keyof typeof SORTS;
export interface ListInput {
  q?: string; category?: string; collection?: string; kind?: "single" | "bundle"; free?: boolean; ages?: string[]; grades?: string[]; formats?: string[]; occasions?: string[];
  editable?: "yes" | "no"; min?: number; max?: number; sort?: Sort; page?: number; perPage?: number;
}
const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;

function where(f: ListInput, fx: Fx) {
  const now = PRICE_NOW("v", fx);
  const w = [LIVE], p: unknown[] = [];
  const bind = (v: unknown) => `$${p.push(v)}`;
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  for (const t of words) { const stem = t.length > 4 ? t.replace(/(ies|es|s)$/, "") : t; w.push(`p.search_text like ${bind(like(stem))}`); }
  if (f.category) w.push(`exists (select 1 from product_categories pc join categories k on k.id = pc.category_id left join categories kp on kp.id = k.parent_id where pc.product_id = p.id and (k.slug = ${bind(f.category)} or kp.slug = $${p.length}))`);
  if (f.collection) w.push(`exists (select 1 from collection_products cp join collections k on k.id = cp.collection_id where cp.product_id = p.id and k.is_published and k.slug = ${bind(f.collection)})`);
  if (f.kind) w.push(`p.kind = ${bind(f.kind)}`);
  if (f.free) w.push(`${now} = 0`);
  for (const [col, v] of [["age_groups", f.ages], ["grade_levels", f.grades], ["occasions", f.occasions]] as const) if (v?.length) w.push(`p.${col} && ${bind(v)}::text[]`);
  if (f.formats?.length) w.push(`p.format = any(${bind(f.formats)}::text[])`);
  if (f.editable) w.push(`p.is_editable = ${bind(f.editable === "yes")}::boolean`);
  if (f.min != null) w.push(`${now} >= ${bind(f.min)}::int`);
  if (f.max != null) w.push(`${now} <= ${bind(f.max)}::int`);
  return { sql: w.join(" and "), params: p, bind };
}
const ORDER = (fx: Fx): Record<Sort, string> => ({
  featured: "p.is_featured desc, p.featured_rank, coalesce(p.published_at, p.publish_at) desc", newest: "coalesce(p.published_at, p.publish_at) desc", name: "p.name",
  "price-asc": `${PRICE_NOW("v", fx)}, p.name`, "price-desc": `${PRICE_NOW("v", fx)} desc, p.name`,
});
export const listProducts = priced("list", async (fx, f: ListInput): Promise<{ items: CardDTO[]; total: number; page: number; pages: number }> => {
  const perPage = f.perPage ?? 24, { sql, params, bind } = where(f, fx);
  const total = (await one<{ n: number }>(`select count(*)::int as n ${CARD_FROM} where ${sql}`, params))!.n;
  const pages = Math.max(1, Math.ceil(total / perPage)), page = Math.min(Math.max(1, f.page ?? 1), pages);
  let order = ORDER(fx)[f.sort ?? "featured"];
  if (f.q && !f.sort) order = `(lower(p.name) like ${bind(like(f.q.toLowerCase().trim()))}) desc, extensions.similarity(lower(p.name), ${bind(f.q.toLowerCase())}) desc, ${order}`;
  if (f.collection && !f.sort) order = `(select cp.position from collection_products cp join collections k on k.id = cp.collection_id where cp.product_id = p.id and k.slug = ${bind(f.collection)})`;
  const rows = await query(`select ${CARD_COLS(fx)} ${CARD_FROM} where ${sql} order by ${order}, p.id limit ${bind(perPage)}::int offset ${bind((page - 1) * perPage)}::int`, params);
  return { items: rows.map(card), total, page, pages };
});

/** Which filter values exist, so the shop never offers a filter that leads nowhere. */
export const getFacets = cached("facets", async () => {
  const col = async (c: string) => (await query<{ v: string }>(`select distinct unnest(p.${c}) as v from products p where ${LIVE}`)).map((r) => r.v);
  const [ages, grades, occasions, formats] = [await col("age_groups"), await col("grade_levels"), await col("occasions"), (await query<{ v: string }>(`select distinct p.format as v from products p where ${LIVE}`)).map((r) => r.v)];
  const g = ["Preschool", "Kindergarten"], num = (s: string) => (g.includes(s) ? g.indexOf(s) - 5 : Number(s.match(/\d+/)?.[0] ?? 99));
  return { ages: ages.sort((a, b) => num(a) - num(b)), grades: grades.sort((a, b) => num(a) - num(b)), occasions: occasions.sort(), formats: formats.sort() };
});

export const getCardsBySlug = priced("bySlug", async (fx, slugs: string[]): Promise<CardDTO[]> => slugs.length
  ? (await query(`select ${CARD_COLS(fx)} ${CARD_FROM} where ${LIVE} and p.slug = any($1::text[]) order by array_position($1::text[], p.slug)`, [slugs])).map(card) : []);
export const getCardsById = priced("byId", async (fx, ids: string[]): Promise<CardDTO[]> => ids.length
  ? (await query(`select ${CARD_COLS(fx)} ${CARD_FROM} where ${LIVE} and p.id = any($1::uuid[]) order by array_position($1::uuid[], p.id)`, [ids])).map(card) : []);

/** Bestsellers come from paid, non-test orders only. */
export const getBestsellers = priced("best", async (fx, limit: number, includeTest: boolean): Promise<CardDTO[]> =>
  (await query(`select ${CARD_COLS(fx)} ${CARD_FROM} join (select oi.product_id, count(*) as sold from order_items oi join orders o on o.id = oi.order_id
     where o.status in ('paid', 'partially_refunded') and (o.is_test = false or $2::boolean) and oi.unit_price_minor > 0 group by 1) s on s.product_id = p.id where ${LIVE} order by s.sold desc, p.name limit $1::int`, [limit, includeTest])).map(card));

// ── product page ────────────────────────────────────────────────────────────
async function loadProduct(fx: Fx, slug: string, preview = false): Promise<ProductDTO | null> {
  const r = await one(`select ${CARD_COLS(fx)}, p.short_description, p.description, p.dimensions, p.page_count, p.software, p.whats_included, p.how_to_use, p.printing_instructions, p.license_note, p.faqs,
      p.age_groups, p.grade_levels, p.occasions, p.tags, p.seo_title, p.seo_description, p.updated_at, p.status, c.slug as category_slug, cp.slug as parent_slug, cp.name as parent_name,
      coalesce((select jsonb_agg(${IMG} order by i.position) from product_images i where i.product_id = p.id), '[]') as images,
      coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'licenseType', x.license_type, 'price', ${PRICE_NOW("x", fx)}, 'list', ${LIST_PRICE("x", fx)}, 'currency', ${CURRENCY("x", fx)}) order by x.position, x.price_minor) from product_variants x where x.product_id = p.id and x.is_active), '[]') as variants,
      coalesce((select jsonb_agg(jsonb_build_object('label', f.label, 'kind', f.kind) order by f.position) from product_files f where f.product_id = p.id), '[]') as files
    ${CARD_FROM} left join categories cp on cp.id = c.parent_id where p.slug = $1 ${preview ? "" : `and ${LIVE}`}`, [slug]);
  if (!r) return null;
  return {
    ...card(r), shortDescription: r.short_description, description: r.description, dimensions: r.dimensions, pageCount: r.page_count, software: r.software, included: r.whats_included, howToUse: r.how_to_use,
    printing: r.printing_instructions, licenseNote: r.license_note, faqs: r.faqs, ages: r.age_groups, grades: r.grade_levels, occasions: r.occasions, tags: r.tags,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    variants: r.variants.map((v: any) => ({ id: v.id, name: v.name, licenseType: v.licenseType, price: v.price, was: v.price < v.list ? v.list : null, currency: v.currency.trim() })),
    categorySlug: r.category_slug, parentSlug: r.parent_slug, parentName: r.parent_name, seoTitle: r.seo_title, seoDescription: r.seo_description, files: r.files, updatedAt: iso(r.updated_at)!, status: r.status,
  };
}
export const getProduct = priced("product", (fx, slug: string) => loadProduct(fx, slug));
export const previewProduct = async (slug: string) => loadProduct(await getFx(), slug, true);

export const getBundleItems = priced("bundleItems", async (fx, bundleId: string): Promise<CardDTO[]> =>
  (await query(`select ${CARD_COLS(fx)} ${CARD_FROM} join bundle_items bi on bi.product_id = p.id where bi.bundle_id = $1 order by bi.position`, [bundleId])).map(card));
/** Smallest first, so a printable points to the set made for it before the one that holds the whole shop. */
export const getBundlesContaining = priced("bundlesWith", async (fx, productId: string): Promise<CardDTO[]> =>
  (await query(`select ${CARD_COLS(fx)} ${CARD_FROM} join bundle_items bi on bi.bundle_id = p.id where bi.product_id = $1 and ${LIVE} order by item_count, p.name`, [productId])).map(card));

/** Same category first, then shared tags and occasions. */
export const getRelated = priced("related", async (fx, productId: string, limit: number): Promise<CardDTO[]> =>
  (await query(`select ${CARD_COLS(fx)} ${CARD_FROM}, products me where me.id = $1 and p.id <> me.id and p.kind = 'single' and ${LIVE}
    order by (select count(*) from product_categories a join product_categories b using (category_id) where a.product_id = p.id and b.product_id = me.id) * 3
      + cardinality(array(select unnest(p.tags) intersect select unnest(me.tags))) * 2 + cardinality(array(select unnest(p.occasions) intersect select unnest(me.occasions))) desc,
      p.is_featured desc, p.published_at desc limit $2::int`, [productId, limit])).map(card));
/** Only shown when real orders contain both products. */
export const getBoughtTogether = priced("together", async (fx, productId: string, limit: number): Promise<CardDTO[]> =>
  (await query(`select ${CARD_COLS(fx)} ${CARD_FROM} join (select b.product_id, count(distinct a.order_id) as n from order_items a join order_items b on a.order_id = b.order_id and a.product_id <> b.product_id
      join orders o on o.id = a.order_id and o.status = 'paid' and o.is_test = false where a.product_id = $1 group by 1 having count(distinct a.order_id) >= 2) s on s.product_id = p.id where ${LIVE} order by s.n desc limit $2::int`, [productId, limit])).map(card));

export interface ReviewDTO { id: string; name: string; rating: number; body: string; date: string; productName: string; productSlug: string }
export const getReviews = cached("reviews", async (productId: string | null, limit: number): Promise<ReviewDTO[]> =>
  (await query(`select r.*, p.name, p.slug from reviews r join products p on p.id = r.product_id where r.status = 'published' and ($1::uuid is null or r.product_id = $1::uuid) order by r.created_at desc limit $2::int`, [productId, limit]))
    .map((r) => ({ id: r.id, name: r.display_name, rating: r.rating, body: r.body, date: iso(r.created_at)!, productName: r.name, productSlug: r.slug })));

// ── search ──────────────────────────────────────────────────────────────────
export async function suggest(q: string) {
  const [res, categories] = await Promise.all([listProducts({ q, perPage: 5 }), getCategories()]);
  const s = q.toLowerCase();
  let items = res.items, total = res.total, corrected = false;
  if (!items.length && s.length > 2) {
    const fx = await getFx();
    const rows = await query(`select ${CARD_COLS(fx)} ${CARD_FROM} where ${LIVE} and extensions.word_similarity($1, p.search_text) > 0.34 order by extensions.word_similarity($1, p.search_text) desc limit 5`, [s]);
    items = rows.map(card); total = items.length; corrected = items.length > 0;
  }
  return { items, total, corrected, categories: categories.filter((c) => c.count && c.name.toLowerCase().includes(s)).slice(0, 4).map((c) => ({ slug: c.slug, name: c.name })) };
}

// ── content ─────────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface HomeSection { key: string; position: number; visible: boolean; content: Record<string, any> }
export const getHomeSections = cached("home", async (): Promise<HomeSection[]> =>
  (await query("select * from homepage_sections order by position")).map((s) => ({ key: s.key, position: s.position, visible: s.is_visible, content: s.content })));
export interface StoreSettings { timezone?: string; name: string; tagline: string; currency: string; locale: string; supportEmail: string; pinterest: string; instagram: string; facebook: string }
export const getSettings = cached("settings", async () => {
  const m = Object.fromEntries((await query("select key, value from site_settings")).map((r) => [r.key, r.value]));
  return { store: m.store as StoreSettings, downloads: m.downloads as { perHour: number; perFilePerDay: number }, seo: m.seo as { title: string; description: string } };
});
export interface PageDTO { slug: string; kind: string; title: string; excerpt: string; body: string; needsReview: boolean; seoTitle: string | null; seoDescription: string | null; publishedAt: string; updatedAt: string }
export const getPages = cached("pages", async (): Promise<PageDTO[]> => (await query("select * from content_pages where is_published and published_at <= now() order by published_at desc"))
  .map((r) => ({ slug: r.slug, kind: r.kind, title: r.title, excerpt: r.excerpt, body: r.body, needsReview: r.needs_review, seoTitle: r.seo_title, seoDescription: r.seo_description, publishedAt: iso(r.published_at)!, updatedAt: iso(r.updated_at)! })));
export const findRedirect = cached("redirect", async (path: string) => (await one<{ to_path: string }>("select to_path from slug_redirects where from_path = $1", [path]))?.to_path ?? null);
