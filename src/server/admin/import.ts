import "server-only";
import { query, tx } from "../db";
import { freeSlug } from "./products";
import { isCode, minimum } from "@/lib/currencies";
import { key, samePictures, type ImportRow } from "@/lib/etsy-csv";
import { formatMoney } from "@/lib/money";

const J = JSON.stringify;
class BadRow extends Error {}
export type ImportResult = { row: number; status: "imported" | "skipped" | "failed"; message: string };
/** Shared by the admin page and scripts/import-etsy.ts. Whoever calls it checks permission first. */
export async function saveImportRows(batch: string, rows: ImportRow[], cur: string): Promise<ImportResult[]> {
  const cats = Object.fromEntries((await query("select id, slug, parent_id from categories")).map((c) => [c.slug, c])), out: ImportResult[] = [];
  for (const r of rows) {
    const t = (v: unknown, n: number) => String(v ?? "").slice(0, n).trim(), source = t(r.sourceTitle, 500), name = t(r.name, 200), images = (Array.isArray(r.images) ? r.images : []).map(String).filter((u) => /^https:\/\//.test(u)).slice(0, 20), sku = t(r.sku, 80) || null;
    let res: ImportResult, pid: string | null = null;
    try {
      if (!name || !source) throw new BadRow("No title");
      if (!Number.isInteger(r.price) || r.price! < 0 || (r.price! > 0 && r.price! < 50) || r.price! > 1e7) throw new BadRow("The price is missing or not valid");
      const from = t(r.currency, 3) || cur, original = Number.isInteger(r.sourcePrice) ? r.sourcePrice : r.price;
      // Etsy lets several listings share a title, so a matching title alone is not a match: the pictures decide.
      const dup = (await query("select sku, source->>'key' as key, source->'images' as images from products where source->>'key' = $1 or (sku is not null and lower(sku) = lower($2))", [key(source), sku])).some((p) => (!!sku && p.sku?.toLowerCase() === sku.toLowerCase()) || (p.key === key(source) && samePictures(p.images ?? [], images)));
      if (dup) res = { row: r.row, status: "skipped", message: "Already in the shop" };
      else {
        pid = await tx(async (q) => {
          const c = cats[t(r.category, 90)], tags = (Array.isArray(r.tags) ? r.tags : []).map((x) => t(x, 40).toLowerCase()).filter(Boolean).slice(0, 30), text = t(r.description, 12000);
          const id = (await q("insert into products (slug, name, sku, description, short_description, tags, primary_category_id, status, is_editable, format, source) values ($1,$2,$3,$4,$5,$6::text[],$7::uuid,'draft',$8,$9,$10::jsonb) returning id",
            [await freeSlug(q, name), name, sku, text, "", tags, c?.id ?? null, r.editable === true, t(r.format, 60) || "PDF", J({ from: "etsy", key: key(source), title: source, tags: r.tags, materials: t(r.materials, 1000), currency: from, price: original, images })]))[0].id as string;
          // The price on Etsy stays exact in its own currency. The others are worked out from the shop's price.
          const local = from !== cur && isCode(from) && r.price && original! >= minimum(from) && original! <= 1e8 ? { [from]: original } : {};
          await q("insert into product_variants (product_id, price_minor, currency, local_prices) values ($1,$2,$3,$4::jsonb)", [id, r.price, cur, J(local)]);
          if (c) await q("insert into product_categories (product_id, category_id) values ($1,$2)", [id, c.id]);
          return id;
        });
        res = { row: r.row, status: "imported", message: from !== cur ? `Draft added. ${formatMoney(original!, from)} on Etsy, ${formatMoney(r.price!, cur)} here` : "Draft added" };
      }
    } catch (e) { res = { row: r.row, status: "failed", message: e instanceof BadRow ? e.message : "This row could not be saved" }; if (!(e instanceof BadRow)) console.error("Import row failed:", (e as Error).message); }
    await query(`insert into import_rows (batch_id, row_number, title, status, message, product_id, raw, image_urls) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::text[]) on conflict (batch_id, row_number) do update set status = excluded.status, message = excluded.message, product_id = coalesce(excluded.product_id, import_rows.product_id), raw = excluded.raw`,
      [batch, Math.trunc(Number(r.row)) || 0, source, res.status, res.message, pid, J({ ...r, description: t(r.description, 12000), sourceDescription: t(r.sourceDescription, 12000) }), images]);
    out.push(res);
  }
  return out;
}
