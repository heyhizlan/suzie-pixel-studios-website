import "server-only";
import { ownedBy } from "./licenses";
import { asUser, query, type Row } from "./db";

export interface LibraryFile { id: string; label: string; kind: string; type: string; size: number | null; version: number; instructions: string; ready: boolean }
export interface LibraryItem {
  productId: string; slug: string; kind: string; name: string; image: string | null; background: string | null; format: string; license: string; source: string; since: string; orderNumber: string | null; orderId: string | null; live: boolean;
  files: LibraryFile[]; howTo: string; printing: string; lastDownloaded: string | null; updatedSince: boolean;
  /** Bought, a gift from the studio, or Suzie+: no bot check, and can be downloaded in bulk. */
  paid: boolean; licenses: { number: string; project: string; since: string }[];
}
const TYPES: Record<string, string> = { "application/pdf": "PDF", "application/zip": "ZIP", "image/png": "PNG", "image/jpeg": "JPG" };

export async function getLibrary(userId: string): Promise<LibraryItem[]> {
  const owned = await ownedBy(userId);
  if (!owned.length) return [];
  const products = await query(`select p.id, p.slug, p.kind, p.name, p.format, p.status, p.image_background, p.how_to_use, p.printing_instructions,
      (select x ->> 'url' from product_images i, jsonb_array_elements(i.variants) x where i.product_id = p.id and x ->> 'fmt' = 'webp' order by i.position, (x ->> 'w')::int limit 1) as image,
      (select max(created_at) from download_logs d where d.user_id = $2 and d.product_id = p.id and d.outcome = 'started') as last_download,
      coalesce((select jsonb_agg(jsonb_build_object('number', l.number, 'project', l.project, 'since', l.created_at) order by l.created_at desc, l.number) from licenses l where l.user_id = $2 and l.product_id = p.id), '[]') as licenses,
      coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'label', f.label, 'kind', f.kind, 'instructions', f.instructions, 'type', v.mime_type, 'provider', v.provider, 'size', v.size_bytes, 'version', v.version, 'status', v.status, 'created', v.created_at) order by f.position)
        from product_files f left join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = p.id), '[]') as files
    from products p where p.id = any($1::uuid[])`, [owned.map((o) => o.product_id), userId]);
  const by = new Map(products.map((p) => [p.id, p]));
  return owned.map((o): LibraryItem => {
    const p = by.get(o.product_id)!;
    return {
      productId: p.id, slug: p.slug, kind: p.kind, name: p.name, image: p.image, background: p.image_background, format: p.format, license: o.license_type, source: o.source, since: new Date(o.granted_at).toISOString(), orderNumber: o.number, orderId: o.order_id, live: p.status === "published",
      howTo: p.how_to_use, printing: p.printing_instructions, lastDownloaded: p.last_download ? new Date(p.last_download).toISOString() : null,
      updatedSince: !!p.last_download && p.files.some((f: Row) => f.version > 1 && new Date(f.created) > new Date(p.last_download)),
      paid: o.paid, licenses: p.licenses,
      files: p.files.map((f: Row): LibraryFile => ({ id: f.id, label: f.label, kind: f.kind, type: f.provider === "external_link" ? "Link" : TYPES[f.type] ?? "File", size: f.size, version: f.version ?? 0, instructions: f.instructions, ready: !!f.version && f.status !== "missing" })),
    };
  }).sort((a, b) => b.since.localeCompare(a.since));
}

const SHOWN = "o.status not in ('pending', 'cancelled')";
export const getOrders = (userId: string) => asUser(userId, (q) => q(`select o.id, o.number, o.status, o.total_minor, o.refunded_minor, o.currency, o.created_at, o.is_test,
   (select jsonb_agg(jsonb_build_object('name', i.product_name, 'image', i.image_url)) from order_items i where i.order_id = o.id) as items from orders o where ${SHOWN} order by o.created_at desc limit 200`));
export const getOrder = (userId: string, id: string) => asUser(userId, async (q) => {
  const [o] = await q("select * from orders o where id = $1", [id]);
  if (!o) return null;
  return { ...o, items: await q("select * from order_items where order_id = $1 order by product_name", [id]), payment: (await q("select status, method_type, receipt_url from payments where order_id = $1 order by created_at desc limit 1", [id]))[0] ?? null, refunds: await q("select amount_minor, status, created_at from refunds where order_id = $1 order by created_at", [id]) } as Row;
});
export const getWishlistIds = async (userId: string) => (await asUser(userId, (q) => q("select product_id from wishlists order by created_at desc"))).map((r) => r.product_id as string);
export const setWish = (userId: string, productId: string, on: boolean) => asUser(userId, (q) => on ? q("insert into wishlists (user_id, product_id) values ($1,$2) on conflict do nothing", [userId, productId]) : q("delete from wishlists where user_id = $1 and product_id = $2", [userId, productId]));
/** product id → licences owned, for "already purchased" states. */
export async function getOwned(userId: string): Promise<Record<string, string[]>> {
  const rows = await asUser(userId, (q) => q("select product_id, array_agg(distinct license_type) as l from entitlements where status = 'active' group by 1"));
  const out: Record<string, string[]> = Object.fromEntries(rows.map((r) => [r.product_id, r.l]));
  const bundles = await query("select bundle_id, array_agg(product_id::text) as items from bundle_items group by 1");
  for (const b of bundles) if (b.items.every((i: string) => out[i])) out[b.bundle_id] = ["personal"];
  return out;
}
