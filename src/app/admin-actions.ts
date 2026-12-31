"use server";
import { redirect } from "next/navigation";
import type { FormState as S } from "./actions";
import { auth, audit, getUser, requireStaff, type Role } from "@/server/auth";
import { checkFile } from "@/server/downloads";
import { one, query, tx } from "@/server/db";
import { env, siteUrl } from "@/server/env";
import { liveProblem } from "@/server/payments/stripe";
import { flushOutbox, queueEmail } from "@/server/email";
import { accountNotice } from "@/server/email/templates";
import { queueOrderEmail, reconcile, refundOrder } from "@/server/orders";
import { driveIdFrom } from "@/server/storage/google-drive";
import { allow } from "@/server/security";
import { all, currency, int, lines, localTime, money, on, opt, position, Problem, redirectFrom, run, SavedBut, slugOk, str, uuid, words, zone } from "@/server/admin/core";
import { freeSlug, missing } from "@/server/admin/products";
import { key, samePictures, type ImportRow } from "@/lib/etsy-csv";
import { CODES, isCode, minimum } from "@/lib/currencies";
import { formatMoney } from "@/lib/money";
import { productPath, slugify } from "@/lib/util";

const J = JSON.stringify;
// ── products ────────────────────────────────────────────────────────────────
function faqs(f: FormData) {
  return str(f, "faqs", 12000).split(/\n{2,}/).map((b) => { const [q, ...a] = b.trim().split("\n"); return { q: q.trim(), a: a.join(" ").trim() }; }).filter((x) => x.q).map((x) => { if (!x.a) throw new Problem(`Add an answer under "${x.q}", or leave an empty line between questions.`); return x; });
}
export async function saveProduct(_: S, f: FormData): Promise<S> {
  let created: string | null = null;
  const r = await run("catalog", async (u) => {
    const id = opt(f, "id"), tz = await zone(), cur = await currency(), name = str(f, "name", 200), kind = str(f, "kind") === "bundle" ? "bundle" : "single", want = str(f, "status");
    if (!name) throw new Problem("Give the product a name.");
    const status = ["draft", "published", "scheduled", "archived"].includes(want) ? want : "draft", publishAt = localTime(f, "publishAt");
    if (status === "scheduled" && !publishAt) throw new Problem("Pick the date and time it should go live.");
    const price = money(f, "price", "Price", cur), sale = money(f, "sale", "Sale price", cur), ext = on(f, "extended") ? money(f, "extPrice", "School-wide price", cur) : null;
    if (price === null) throw new Problem("Set a price. Use 0 for a free printable.");
    if (sale !== null && sale >= price) throw new Problem("The sale price has to be lower than the normal price.");
    if (on(f, "extended") && !ext) throw new Problem("Set a price for the school-wide license.");
    if (kind === "bundle" && price === 0) throw new Problem("A bundle needs a price. Free printables work one at a time.");
    const local: Record<string, number> = {};
    for (const c of CODES) if (c !== cur) { const m = money(f, `local${c}`, `Price in ${c}`, c); if (m === null) continue; if (price === 0) throw new Problem("A free printable is free in every currency. Leave the other prices empty."); if (m < minimum(c)) throw new Problem(`The price in ${c} has to be at least ${formatMoney(minimum(c), c)}.`); local[c] = m; }
    const from = localTime(f, "saleFrom"), to = localTime(f, "saleTo");
    if (from && to && to <= from) throw new Problem("The sale has to end after it starts.");
    const background = opt(f, "background", 9);
    if (background && !/^#[0-9a-f]{6}$/i.test(background)) throw new Problem("The background color should look like #FFE3CF.");
    const primary = opt(f, "category"), cats = [...new Set([primary, ...all(f, "categories")].filter(Boolean) as string[])], items = all(f, "items");
    let note = "Saved";
    await tx(async (q) => {
      const old = id ? (await q("select id, slug, kind, status from products where id = $1 for update", [uuid(id)]))[0] : null;
      if (id && !old) throw new Problem("This product no longer exists.");
      const typed = slugify(str(f, "slug", 90)), slug = typed || (await freeSlug(q, name, "products", id ?? undefined));
      if (!slugOk(slug)) throw new Problem("The web address can only use letters, numbers and dashes.");
      const v = [slug, opt(f, "sku", 80), name, str(f, "shortDescription", 300), str(f, "description", 12000), primary, str(f, "format", 60) || "PDF", opt(f, "dimensions", 120), int(f, "pageCount", "Pages", 1, 5000), on(f, "isEditable"), opt(f, "software", 200), lines(f, "included"), str(f, "howToUse", 8000), str(f, "printing", 8000), str(f, "licenseNote", 4000), J(faqs(f)),
        words(f, "ages"), words(f, "grades"), words(f, "occasions"), words(f, "tags"), on(f, "isFeatured"), int(f, "featuredRank", "Order") ?? 0, str(f, "fit") === "cover" ? "cover" : "contain", /^\d{1,3}% \d{1,3}%$/.test(str(f, "focus")) ? str(f, "focus") : "50% 50%", background, opt(f, "seoTitle", 120), opt(f, "seoDescription", 320), kind];
      const cols = "slug, sku, name, short_description, description, primary_category_id, format, dimensions, page_count, is_editable, software, whats_included, how_to_use, printing_instructions, license_note, faqs, age_groups, grade_levels, occasions, tags, is_featured, featured_rank, image_fit, image_focus, image_background, seo_title, seo_description, kind".split(", ");
      const cast = (i: number) => `$${i + 1}${({ primary_category_id: "::uuid", faqs: "::jsonb", whats_included: "::text[]", age_groups: "::text[]", grade_levels: "::text[]", occasions: "::text[]", tags: "::text[]" } as Record<string, string>)[cols[i]] ?? ""}`;
      const pid = old ? (await q(`update products set ${cols.map((c, i) => `${c} = ${cast(i)}`).join(", ")} where id = $${v.length + 1} returning id`, [...v, old.id]))[0].id : (await q(`insert into products (${cols.join(", ")}) values (${cols.map((_c, i) => cast(i)).join(", ")}) returning id`, v))[0].id;
      if (!old) created = pid;
      await q(`insert into product_variants (product_id, license_type, name, price_minor, sale_price_minor, sale_starts_at, sale_ends_at, currency, local_prices) values ($1,'personal','Personal and classroom',$2,$3,$4::timestamp at time zone $6,$5::timestamp at time zone $6,$7,$8::jsonb)
        on conflict (product_id, license_type) do update set price_minor = excluded.price_minor, sale_price_minor = excluded.sale_price_minor, sale_starts_at = excluded.sale_starts_at, sale_ends_at = excluded.sale_ends_at, currency = excluded.currency, local_prices = excluded.local_prices, is_active = true`, [pid, price, sale, sale === null ? null : from, sale === null ? null : to, tz, cur, J(local)]);
      if (ext) await q(`insert into product_variants (product_id, license_type, name, price_minor, currency, position) values ($1,'extended','School-wide',$2,$3,1) on conflict (product_id, license_type) do update set price_minor = excluded.price_minor, currency = excluded.currency, is_active = true`, [pid, ext, cur]);
      else await q("update product_variants set is_active = false where product_id = $1 and license_type = 'extended'", [pid]);
      await q("delete from product_categories where product_id = $1", [pid]);
      await q("insert into product_categories (product_id, category_id) select $1, x from unnest($2::uuid[]) x", [pid, cats]);
      const colIds = all(f, "collections");
      await q("delete from collection_products where product_id = $1 and collection_id <> all($2::uuid[])", [pid, colIds]);
      await q("insert into collection_products (product_id, collection_id, position) select $1, x, 1000 from unnest($2::uuid[]) x on conflict do nothing", [pid, colIds]);
      if (kind === "bundle") {
        if ((await q("select 1 from products where id = any($1::uuid[]) and kind <> 'single'", [items])).length) throw new Problem("A bundle can only hold single printables, not other bundles.");
        await q("delete from bundle_items where bundle_id = $1", [pid]);
        await q("insert into bundle_items (bundle_id, product_id, position) select $1, x, n from unnest($2::uuid[]) with ordinality t(x, n)", [pid, items]);
      }
      if (old && old.slug !== slug) await redirectFrom(q, productPath(old as never), productPath({ kind, slug }));
      // Saving never fails because a draft is unfinished; it only refuses to put something unsellable on the shelf.
      const gaps = status === "published" || status === "scheduled" ? await missing(q, pid) : [], final = gaps.length ? (old && ["published", "scheduled"].includes(old.status) ? "draft" : (old?.status ?? "draft")) : status;
      await q("update products set status = $2, publish_at = case when $2 = 'scheduled' then $3::timestamp at time zone $4 else null end where id = $1", [pid, final, publishAt, tz]);
      if (gaps.length) note = `Saved as a draft. Before it can go live: ${gaps.join(", ").toLowerCase()}.`;
      else if (old?.status !== final && final === "published") note = "Published. It is in the shop now.";
    });
    await audit(u, id ? "update" : "create", kind, id ?? created, name);
    return note;
  });
  if (r?.ok && created) redirect(`/admin/products/${created}?new=1`);
  return r;
}
export async function bulkProducts(_: S, f: FormData): Promise<S> {
  return run("catalog", async (u) => {
    const ids = all(f, "ids").map(uuid).slice(0, 500), op = str(f, "op");
    if (!ids.length) throw new Problem("Tick at least one product first.");
    let done = ids.length, note = "";
    if (op === "publish") {
      done = 0; let held = 0;
      for (const id of ids) if ((await missing(query, id)).length) held++; else { await query("update products set status = 'published', publish_at = null where id = $1", [id]); done++; }
      if (held) note = ` ${held} stayed as they were because a picture, price or file is missing.`;
    } else if (op === "draft" || op === "archive") await query("update products set status = $2, publish_at = null where id = any($1::uuid[])", [ids, op === "draft" ? "draft" : "archived"]);
    else if (op === "category") { const c = uuid(f.get("category")); await query("insert into product_categories (product_id, category_id) select x, $2 from unnest($1::uuid[]) x on conflict do nothing", [ids, c]); await query("update products set primary_category_id = $2 where id = any($1::uuid[]) and primary_category_id is null", [ids, c]); }
    else if (op === "collection") await query("insert into collection_products (product_id, collection_id, position) select x, $2, 1000 from unnest($1::uuid[]) x on conflict do nothing", [ids, uuid(f.get("collection"))]);
    else if (op === "sale") { const p = int(f, "percent", "Percent off", 1, 90); if (!p) throw new Problem("Type how many percent off, for example 20."); done = (await query("update product_variants set sale_price_minor = greatest(50, round(price_minor * (100 - $2::int) / 100.0)::int), sale_starts_at = null, sale_ends_at = null where product_id = any($1::uuid[]) and license_type = 'personal' and price_minor > 60 returning 1", [ids, p])).length; }
    else if (op === "endsale") await query("update product_variants set sale_price_minor = null, sale_starts_at = null, sale_ends_at = null where product_id = any($1::uuid[])", [ids]);
    else throw new Problem("Pick what to do with them.");
    await audit(u, `bulk ${op}`, "product", null, `${done} products`);
    return `${done} ${done === 1 ? "product" : "products"} updated.${note}`;
  });
}
export async function duplicateProduct(_: S, f: FormData): Promise<S> {
  let to = "";
  const r = await run("catalog", async (u) => {
    const id = uuid(f.get("id"));
    await tx(async (q) => {
      const [p] = await q("select name, kind from products where id = $1", [id]);
      if (!p) throw new Problem("This product no longer exists.");
      const cols = "kind, short_description, description, primary_category_id, format, dimensions, page_count, is_editable, software, whats_included, how_to_use, printing_instructions, license_note, faqs, age_groups, grade_levels, occasions, tags, image_fit, image_focus, image_background";
      const n = (await q(`insert into products (slug, name, status, ${cols}) select $2, $3, 'draft', ${cols} from products where id = $1 returning id`, [id, await freeSlug(q, `${p.name} copy`), `${p.name} (copy)`]))[0].id;
      await q("insert into product_variants (product_id, name, license_type, price_minor, currency, local_prices, is_active, position) select $2, name, license_type, price_minor, currency, local_prices, is_active, position from product_variants where product_id = $1", [id, n]);
      await q("insert into product_categories select $2, category_id from product_categories where product_id = $1", [id, n]);
      await q("insert into product_images (product_id, position, url, alt, width, height, variants, fit, focus, background, needs_replacement) select $2, position, url, alt, width, height, variants, fit, focus, background, needs_replacement from product_images where product_id = $1", [id, n]);
      await q("insert into bundle_items select $2, product_id, position from bundle_items where bundle_id = $1", [id, n]);
      to = n;
    });
    await audit(u, "duplicate", "product", to);
  });
  if (r?.ok) redirect(`/admin/products/${to}?new=1`);
  return r;
}

// ── product pictures ────────────────────────────────────────────────────────
export async function orderImages(productId: string, ids: string[]): Promise<S> {
  return run("catalog", async () => { await query("update product_images i set position = t.n from unnest($2::uuid[]) with ordinality t(id, n) where i.id = t.id and i.product_id = $1", [uuid(productId), ids.map(uuid)]); });
}
export async function saveImage(_: S, f: FormData): Promise<S> {
  return run("catalog", async () => {
    const id = uuid(f.get("id")), bg = opt(f, "background", 9), focus = `${int(f, "fx", "Focus", 0, 100) ?? 50}% ${int(f, "fy", "Focus", 0, 100) ?? 50}%`;
    if (str(f, "op") === "delete") { await query("delete from product_images where id = $1", [id]); return "Picture removed"; }
    await query("update product_images set alt = $2, fit = $3, focus = $4, background = $5, needs_replacement = $6 where id = $1", [id, str(f, "alt", 300), str(f, "fit") === "cover" ? "cover" : "contain", focus, bg && /^#[0-9a-f]{6}$/i.test(bg) ? bg : null, on(f, "needsReplacement")]);
  });
}

// ── customer files ──────────────────────────────────────────────────────────
function locate(f: FormData) {
  const provider = str(f, "provider"), ref = str(f, "ref", 1000);
  if (!ref) throw new Problem("Paste the link or file ID.");
  if (provider === "google_drive") { const id = driveIdFrom(ref); if (!id) throw new Problem("That is not a Google Drive file link. Open the file in Drive, choose Copy link, and paste it here."); return { provider, ref: id }; }
  if (provider === "external_link") { let u: URL; try { u = new URL(ref); } catch { throw new Problem("Paste the full link, starting with https://"); } if (u.protocol !== "https:") throw new Problem("The link has to start with https://"); if (/(^|\.)drive\.google\.com$/.test(u.hostname)) throw new Problem("Use the Google Drive option for Drive files, so the link stays private."); return { provider, ref: u.toString() }; }
  if (provider === "r2") { if (!env.r2Files()) throw new Problem("Private R2 storage is not set up yet."); if (!/^[\w\-./ ]+$/.test(ref) || ref.includes("..")) throw new Problem("That is not a valid file path."); return { provider, ref: ref.replace(/^\//, "") }; }
  if (provider === "demo" && env.drive().mode === "demo") return { provider, ref };
  throw new Problem("Pick where the file is stored.");
}
export async function saveFile(_: S, f: FormData): Promise<S> {
  return run("files", async (u) => {
    const productId = uuid(f.get("productId")), fileId = opt(f, "fileId"), label = str(f, "label", 120), { provider, ref } = locate(f);
    if (!label) throw new Problem("Give the file a name customers will recognize, like Print-ready PDF.");
    const [p] = await query("select slug, name from products where id = $1", [productId]);
    if (!p) throw new Problem("This product no longer exists.");
    const link = provider === "external_link", name = str(f, "fileName", 150).replace(/[\\/:*?"<>|\n]/g, " ").trim() || `${p.slug}${link ? "" : ".pdf"}`;
    const vid = await tx(async (q) => {
      const id = fileId ? (await q("update product_files set label = $2, kind = $3, instructions = $4 where id = $1 and product_id = $5 returning id", [uuid(fileId), label, link ? "link" : "file", str(f, "instructions", 1000), productId]))[0]?.id
        : (await q("insert into product_files (product_id, label, kind, instructions, position) values ($1,$2,$3,$4,(select coalesce(max(position), 0) + 1 from product_files where product_id = $1)) returning id", [productId, label, link ? "link" : "file", str(f, "instructions", 1000)]))[0].id;
      if (!id) throw new Problem("That file no longer exists.");
      const [cur] = await q("select id, provider, storage_ref from product_file_versions where product_file_id = $1 and is_current for update", [id]);
      if (cur && cur.provider === provider && cur.storage_ref === ref) { await q("update product_file_versions set file_name = $2 where id = $1", [cur.id, name]); return cur.id as string; }
      await q("update product_file_versions set is_current = false where product_file_id = $1", [id]);
      return (await q("insert into product_file_versions (product_file_id, version, provider, storage_ref, file_name, created_by) values ($1, (select coalesce(max(version), 0) + 1 from product_file_versions where product_file_id = $1), $2,$3,$4,$5) returning id", [id, provider, ref, name, u.id]))[0].id as string;
    });
    await checkFile(vid);
    const v = (await one("select status, status_message from product_file_versions where id = $1", [vid]))!;
    await audit(u, fileId ? "new version" : "add file", "file", vid, `${p.name}: ${label}`);
    if (v.status === "missing" || v.status === "error") throw new SavedBut(`Saved, but customers cannot download it yet. ${v.status_message}`);
    return "Saved and checked. Customers get this version from now on.";
  });
}
export async function fileOp(_: S, f: FormData): Promise<S> {
  return run("files", async (u) => {
    const id = uuid(f.get("id")), op = str(f, "op");
    if (op === "check") { await checkFile(id); const v = (await one("select status, status_message from product_file_versions where id = $1", [id]))!; if (v.status !== "ok") throw new SavedBut(v.status_message ?? "The file could not be read."); return v.status_message ?? "The file is there"; }
    if (op === "delete") { await query("delete from product_files where id = $1", [id]); await audit(u, "delete file", "file", id); return "File removed"; }
    if (op === "restore") {
      await tx(async (q) => { const [v] = await q("select product_file_id from product_file_versions where id = $1", [id]); if (!v) throw new Problem("That version no longer exists."); await q("update product_file_versions set is_current = false where product_file_id = $1", [v.product_file_id]); await q("update product_file_versions set is_current = true where id = $1", [id]); });
      await audit(u, "restore version", "file", id); return "That version is live again";
    }
  });
}
/** Checks the files that were looked at longest ago, a handful per click, so one request never runs too long. */
export async function checkFiles(): Promise<S> {
  return run("files", async () => {
    const rows = await query("select v.id from product_file_versions v join product_files f on f.id = v.product_file_id join products p on p.id = f.product_id where v.is_current and p.status <> 'archived' order by v.checked_at nulls first limit 25");
    for (let i = 0; i < rows.length; i += 5) await Promise.all(rows.slice(i, i + 5).map((r) => checkFile(r.id)));
    const [b] = await query("select count(*)::int as n from product_file_versions where id = any($1::uuid[]) and status <> 'ok'", [rows.map((r) => r.id)]);
    return `Checked ${rows.length}. ${b.n ? `${b.n} with a problem.` : "All of them can be downloaded."}`;
  });
}

// ── categories, collections ─────────────────────────────────────────────────
export async function saveCategory(_: S, f: FormData): Promise<S> {
  return run("catalog", async (u) => {
    const id = opt(f, "id"), name = str(f, "name", 80), parent = opt(f, "parent");
    if (str(f, "op") === "delete") { await query("delete from categories where id = $1", [uuid(id)]); await audit(u, "delete", "category", id, name); return "Category removed. Its printables are still in the shop."; }
    if (!name) throw new Problem("Give the category a name.");
    await tx(async (q) => {
      const old = id ? (await q("select slug from categories where id = $1", [uuid(id)]))[0] : null, slug = slugify(str(f, "slug", 90)) || (await freeSlug(q, name, "categories", id ?? undefined));
      if (parent && (parent === id || (id && (await q("select 1 from categories where parent_id = $1", [id])).length) || !(await q("select 1 from categories where id = $1 and parent_id is null", [uuid(parent)])).length)) throw new Problem("Categories go one level deep. Pick a main category as the parent.");
      const v = [slug, name, opt(f, "shortName", 40), str(f, "description", 600), opt(f, "sticker", 30), parent, int(f, "position", "Order") ?? (await position(q, "categories")), on(f, "visible"), opt(f, "seoTitle", 120), opt(f, "seoDescription", 320)];
      if (old) await q("update categories set slug=$1, name=$2, short_name=$3, description=$4, sticker=$5, parent_id=$6::uuid, position=$7, is_visible=$8, seo_title=$9, seo_description=$10 where id = $11", [...v, id]);
      else await q("insert into categories (slug, name, short_name, description, sticker, parent_id, position, is_visible, seo_title, seo_description) values ($1,$2,$3,$4,$5,$6::uuid,$7,$8,$9,$10)", v);
      if (old && old.slug !== slug) await redirectFrom(q, `/categories/${old.slug}`, `/categories/${slug}`);
    });
    await audit(u, id ? "update" : "create", "category", id, name);
  });
}
export async function saveCollection(_: S, f: FormData): Promise<S> {
  let created = "", gone = false;
  const r = await run("catalog", async (u) => {
    const id = opt(f, "id"), name = str(f, "name", 80), tint = str(f, "tint", 9) || "#E3E8FF";
    if (str(f, "op") === "delete") { await query("delete from collections where id = $1", [uuid(id)]); await audit(u, "delete", "collection", id, name); gone = true; return; }
    if (!name) throw new Problem("Give the collection a name.");
    if (!/^#[0-9a-f]{6}$/i.test(tint)) throw new Problem("Pick a background color.");
    await tx(async (q) => {
      const old = id ? (await q("select slug from collections where id = $1", [uuid(id)]))[0] : null, slug = slugify(str(f, "slug", 90)) || (await freeSlug(q, name, "collections", id ?? undefined));
      const v = [slug, name, str(f, "tagline", 160), str(f, "description", 600), tint, on(f, "published"), int(f, "position", "Order") ?? (await position(q, "collections")), opt(f, "seoTitle", 120), opt(f, "seoDescription", 320)];
      const cid = old ? id! : (await q("insert into collections (slug, name, tagline, description, tint, is_published, position, seo_title, seo_description) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id", v))[0].id;
      if (old) await q("update collections set slug=$1, name=$2, tagline=$3, description=$4, tint=$5, is_published=$6, position=$7, seo_title=$8, seo_description=$9 where id = $10", [...v, id]); else created = cid;
      await q("delete from collection_products where collection_id = $1", [cid]);
      await q("insert into collection_products (collection_id, product_id, position) select $1, x, n from unnest($2::uuid[]) with ordinality t(x, n)", [cid, all(f, "items")]);
      if (old && old.slug !== slug) await redirectFrom(q, `/collections/${old.slug}`, `/collections/${slug}`);
    });
    await audit(u, id ? "update" : "create", "collection", id ?? created, name);
  });
  if (r?.ok && (created || gone)) redirect(gone ? "/admin/collections" : `/admin/collections/${created}`);
  return r;
}

// ── orders ──────────────────────────────────────────────────────────────────
export async function orderOp(_: S, f: FormData): Promise<S> {
  const op = str(f, "op");
  return run(op === "refund" ? "refunds" : "orders", async (u) => {
    const id = uuid(f.get("id"));
    if (op === "refund") {
      const items = str(f, "scope") === "all" ? null : all(f, "items").map(uuid);
      if (!on(f, "sure")) throw new Problem("Tick the box to confirm. A refund cannot be undone.");
      await refundOrder(id, items, str(f, "reason", 300), u.id);
      await audit(u, "refund", "order", id, str(f, "reason", 300));
      return "Refund sent. Access to the refunded downloads ends once it is confirmed.";
    }
    if (op === "resend") {
      const [o] = await query("select status from orders where id = $1", [id]);
      if (!["paid", "partially_refunded"].includes(o?.status)) throw new Problem("Only paid orders have a confirmation to send.");
      if (!(await allow(`resend:${id}`, 5, 3600))) throw new Problem("That was sent several times already. Wait an hour.");
      await queueOrderEmail(query, id, "confirmation", `:resend:${Date.now()}`); await flushOutbox();
      await query("insert into order_events (order_id, type, message, actor_id) values ($1,'email','Confirmation email sent again',$2)", [id, u.id]);
      return "Confirmation email sent again";
    }
    if (op === "sync") { const r = await reconcile(id); return r.fixed ? "Stripe had news. The order is up to date now." : "Stripe has nothing new for this order."; }
    if (op === "reviewed") { await query("update orders set needs_review = false where id = $1", [id]); await query("insert into order_events (order_id, type, message, actor_id) values ($1,'note','Marked as checked',$2)", [id, u.id]); return "Marked as checked"; }
    if (op === "note") { const t = str(f, "note", 1000); if (!t) throw new Problem("Type a note first."); await query("insert into order_events (order_id, type, message, actor_id) values ($1,'note',$2,$3)", [id, t, u.id]); return "Note added"; }
  });
}
export async function accessOp(_: S, f: FormData): Promise<S> {
  return run("customers", async (u) => {
    const op = str(f, "op");
    if (op === "grant") {
      const user = uuid(f.get("userId")), product = uuid(f.get("productId"));
      if ((await query("select 1 from entitlements where user_id = $1 and product_id = $2 and status = 'active'", [user, product])).length) throw new Problem("This customer already has that printable.");
      const ids = (await query("select product_id as id from bundle_items where bundle_id = $1 union all select $1::uuid where (select kind from products where id = $1) = 'single'", [product])).map((r) => r.id);
      await query("insert into entitlements (user_id, product_id, source, status_reason) select $1, x, 'admin', $3 from unnest($2::uuid[]) x", [user, ids, str(f, "reason", 200) || null]);
      await audit(u, "grant access", "customer", user, `Product ${product}`);
      return "Added to their downloads";
    }
    const id = uuid(f.get("id")), active = op === "restore";
    const [e] = await query("update entitlements set status = $2, status_reason = $3, revoked_at = case when $2 = 'revoked' then now() end where id = $1 returning user_id", [id, active ? "active" : "revoked", active ? null : "Ended by the studio"]);
    await audit(u, active ? "restore access" : "end access", "customer", e?.user_id ?? null, id);
    return active ? "Access is back" : "Access ended. Downloads stop working right away.";
  });
}

// ── customers ───────────────────────────────────────────────────────────────
const ROLES: Role[] = ["owner", "manager", "support"];
export async function customerOp(_: S, f: FormData): Promise<S> {
  const op = str(f, "op"); let gone = false;
  const r = await run("settings", async (u) => {
    const id = uuid(f.get("id")), [p] = await query("select * from profiles where id = $1", [id]);
    if (!p) throw new Problem("This account no longer exists.");
    if (op === "role") {
      if (id === u.id) throw new Problem("You cannot change your own role. Ask another owner.");
      const role = str(f, "role") as Role | "";
      await tx(async (q) => { await q("delete from user_roles where user_id = $1", [id]); if (ROLES.includes(role as Role)) await q("insert into user_roles (user_id, role) values ($1,$2)", [id, role]); });
      await audit(u, "change role", "customer", id, `${p.email}: ${role || "none"}`);
      return role ? `They are now ${role}` : "Staff access removed";
    }
    if (op === "delete") {
      if (str(f, "confirm").toLowerCase() !== p.email.toLowerCase()) throw new Problem("Type their email address to confirm.");
      if ((await query("select 1 from user_roles where user_id = $1", [id])).length) throw new Problem("Remove their staff role first.");
      await query("update reviews set display_name = 'Former customer' where user_id = $1", [id]);
      await query("delete from marketing_consents where user_id = $1 or lower(email) = lower($2)", [id, p.email]);
      await query("delete from auth.users where id = $1", [id]);
      await audit(u, "delete account", "customer", id, "Account removed on request. Order records kept.");
      gone = true;
    }
  });
  if (r?.ok && gone) redirect("/admin/customers?deleted=1");
  return r;
}

// ── discounts, reviews ──────────────────────────────────────────────────────
export async function saveDiscount(_: S, f: FormData): Promise<S> {
  let left = false;
  const r = await run("discounts", async (u) => {
    const id = opt(f, "id"), cur = await currency(), tz = await zone(), auto = on(f, "automatic"), code = str(f, "code", 30).toUpperCase().replace(/\s/g, ""), kind = str(f, "kind") === "fixed" ? "fixed" : "percent";
    if (str(f, "op") === "delete") {
      const used = (await query("select 1 from discount_redemptions where discount_id = $1 limit 1", [uuid(id)])).length || (await query("select 1 from orders where discount_id = $1 limit 1", [id])).length;
      await query(used ? "update discount_codes set is_active = false where id = $1" : "delete from discount_codes where id = $1", [id]);
      await audit(u, used ? "switch off" : "delete", "discount", id); left = !used;
      return used ? "Orders used this discount, so it was switched off instead of deleted." : "Deleted";
    }
    if (!auto && !/^[A-Z0-9_-]{3,30}$/.test(code)) throw new Problem("A code is 3 to 30 letters and numbers, without spaces.");
    const value = kind === "percent" ? int(f, "value", "Percent off", 1, 100) : money(f, "value", "Amount off", cur);
    if (!value) throw new Problem("Set how much the discount is worth.");
    const from = localTime(f, "startsAt"), to = localTime(f, "endsAt"), scope = ["categories", "products"].includes(str(f, "scope")) ? str(f, "scope") : "all";
    if (from && to && to <= from) throw new Problem("It has to end after it starts.");
    const cats = all(f, "categories"), prods = all(f, "items");
    if ((scope === "categories" && !cats.length) || (scope === "products" && !prods.length)) throw new Problem("Pick what the discount applies to.");
    const v = [auto ? null : code, str(f, "description", 120) || (auto ? "Automatic discount" : code), kind, value, auto, on(f, "active"), money(f, "min", "Minimum spend", cur) ?? 0, from, to, tz, int(f, "max", "Total uses", 1), int(f, "perCustomer", "Uses per customer", 1), scope, scope === "categories" ? cats : [], scope === "products" ? prods : []];
    const sets = "code=$1, description=$2, kind=$3, value=$4, is_automatic=$5, is_active=$6, min_subtotal_minor=$7, starts_at=$8::timestamp at time zone $10, ends_at=$9::timestamp at time zone $10, max_redemptions=$11, per_customer_limit=$12, scope=$13, category_ids=$14::uuid[], product_ids=$15::uuid[]";
    if (id) await query(`update discount_codes set ${sets} where id = $16`, [...v, uuid(id)]);
    else await query("insert into discount_codes (code, description, kind, value, is_automatic, is_active, min_subtotal_minor, starts_at, ends_at, max_redemptions, per_customer_limit, scope, category_ids, product_ids) values ($1,$2,$3,$4,$5,$6,$7,$8::timestamp at time zone $10,$9::timestamp at time zone $10,$11,$12,$13,$14::uuid[],$15::uuid[])", v);
    await audit(u, id ? "update" : "create", "discount", id, code || String(v[1]));
    left = !id;
  });
  if (r?.ok && left) redirect("/admin/discounts");
  return r;
}
export async function reviewOp(_: S, f: FormData): Promise<S> {
  return run("reviews", async (u) => {
    const id = uuid(f.get("id")), to = str(f, "op");
    if (to === "delete") await query("delete from reviews where id = $1", [id]); else if (["published", "hidden"].includes(to)) await query("update reviews set status = $2 where id = $1", [id, to]);
    await audit(u, `review ${to}`, "review", id);
    return to === "published" ? "Published" : to === "hidden" ? "Hidden" : "Deleted";
  });
}

// ── homepage, pages, settings ───────────────────────────────────────────────
export async function saveSection(_: S, f: FormData): Promise<S> {
  return run("content", async (u) => {
    const k = str(f, "key", 30), op = str(f, "op"), [s] = await query("select * from homepage_sections where key = $1", [k]);
    if (!s) throw new Problem("That section no longer exists.");
    if (op === "toggle") { await query("update homepage_sections set is_visible = not is_visible where key = $1", [k]); await audit(u, "toggle", "homepage", k); return s.is_visible ? "Hidden" : "Showing"; }
    if (op === "up" || op === "down") {
      const order = (await query("select key from homepage_sections order by position")).map((r) => r.key as string), i = order.indexOf(k), j = op === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
      await query("update homepage_sections s set position = t.n * 10 from unnest($1::text[]) with ordinality t(key, n) where s.key = t.key", [order]);
      return "Moved";
    }
    const c: Record<string, unknown> = { ...s.content };
    for (const [name, v] of f.entries()) if (name.startsWith("c.") && typeof v === "string") c[name.slice(2)] = v.replace(/\r/g, "").trim().slice(0, 600);
    for (const h of ["ctaHref", "secondaryHref"]) if (c[h] && !/^(\/(?!\/)|https:\/\/)/.test(String(c[h]))) throw new Problem("Links start with / for this shop, or https:// for another site.");
    if (k === "hero") { c.sheets = all(f, "sheets").slice(0, 3).map((slug, i) => ({ slug, image: Number((s.content.sheets ?? []).find((x: { slug: string }) => x.slug === slug)?.image ?? all(f, "sheetImage")[i] ?? 1) })); c.stickers = all(f, "stickers").slice(0, 2); }
    if (k === "categories" || k === "collections") c.slugs = all(f, "slugs").slice(0, k === "categories" ? 6 : 4);
    if (k === "fresh") c.count = [4, 8, 12].includes(Number(c.count)) ? Number(c.count) : 8;
    await query("update homepage_sections set content = $2::jsonb where key = $1", [k, J(c)]);
    await audit(u, "update", "homepage", k);
  });
}
export async function savePage(_: S, f: FormData): Promise<S> {
  let to = "";
  const r = await run("content", async (u) => {
    const old = opt(f, "old", 90), title = str(f, "title", 140), kind = str(f, "kind") === "article" ? "article" : "page";
    if (str(f, "op") === "delete") { await query("delete from content_pages where slug = $1 and kind = 'article'", [old]); await audit(u, "delete", "page", old); to = "/admin/pages"; return; }
    if (!title) throw new Problem("Give the page a title.");
    const slug = old && kind === "page" ? old : slugify(str(f, "slug", 90) || title), v = [slug, kind, title, str(f, "excerpt", 300), str(f, "body", 60000), on(f, "published"), on(f, "needsReview"), opt(f, "seoTitle", 120), opt(f, "seoDescription", 320)];
    if (kind === "page" && !old) throw new Problem("Only guides can be added here.");
    if (old) await query("update content_pages set slug=$1, kind=$2, title=$3, excerpt=$4, body=$5, is_published=$6, needs_review=$7, seo_title=$8, seo_description=$9 where slug = $10", [...v, old]);
    else await query("insert into content_pages (slug, kind, title, excerpt, body, is_published, needs_review, seo_title, seo_description) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", v);
    if (old && old !== slug) await tx((q) => redirectFrom(q, `/guides/${old}`, `/guides/${slug}`));
    await audit(u, old ? "update" : "create", "page", slug, title);
    if (old !== slug) to = `/admin/pages/${slug}`;
  });
  if (r?.ok && to) redirect(to);
  return r;
}
export async function saveSettings(_: S, f: FormData): Promise<S> {
  return run("settings", async (u) => {
    const k = str(f, "key", 20);
    if (!["store", "downloads", "seo", "currencies"].includes(k)) throw new Problem("Unknown setting.");
    const [s] = await query("select value from site_settings where key = $1", [k]);
    if (!s) throw new Problem("Unknown setting.");
    const v = { ...s.value };
    if (k === "store") {
      for (const x of ["name", "tagline", "supportEmail", "pinterest", "instagram", "facebook"]) v[x] = str(f, x, 300);
      const cur = str(f, "currency", 3).toUpperCase(), tz = str(f, "timezone", 60), loc = str(f, "locale", 12);
      try { new Intl.NumberFormat(loc, { style: "currency", currency: cur }); } catch { throw new Problem("Check the currency code, for example USD."); }
      try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { throw new Problem("Pick a time zone from the list."); }
      if (!v.name) throw new Problem("The shop needs a name.");
      if (v.supportEmail && !/^\S+@\S+\.\S+$/.test(v.supportEmail)) throw new Problem("Check the contact email address.");
      for (const x of ["pinterest", "instagram", "facebook"]) if (v[x] && !/^https:\/\//.test(v[x])) throw new Problem("Social links start with https://");
      if (cur !== v.currency && (await query("select 1 from products limit 1")).length && !on(f, "currencySure")) throw new Problem("Changing the currency keeps every number as it is: 4.50 in the old currency becomes 4.50 in the new one. Tick the box to confirm.");
      if (cur !== v.currency) { await query("update product_variants set currency = $1", [cur]); await query("update site_settings set value = '{}'::jsonb where key = 'currencies'"); } // the rates were counted from the old currency
      Object.assign(v, { currency: cur, timezone: tz, locale: loc });
    } else if (k === "downloads") Object.assign(v, { perHour: int(f, "perHour", "Downloads per hour", 1, 1000) ?? v.perHour, perFilePerDay: int(f, "perFilePerDay", "Downloads per file", 1, 1000) ?? v.perFilePerDay });
    else if (k === "currencies") {
      const home = await currency();
      for (const c of CODES) { delete v[c]; const s = str(f, `rate${c}`, 12).replace(",", "."), n = Number(s); if (c === home || !s) continue; if (!/^\d+(\.\d+)?$/.test(s) || n < 0.0001 || n > 100000) throw new Problem(`Check the rate for ${c}, for example 1.30.`); v[c] = n; }
    }
    else if (k === "seo") Object.assign(v, { title: str(f, "title", 120) || v.title, description: str(f, "description", 320) || v.description });
    await query("update site_settings set value = $2::jsonb where key = $1", [k, J(v)]);
    await audit(u, "update", "settings", k);
  });
}
/** The Test / Live switch. Only owners have "settings", and going live is checked with Stripe first. */
export async function setPayments(_: S, f: FormData): Promise<S> {
  return run("settings", async (u) => {
    const mode = str(f, "mode", 4) === "live" ? "live" : "test";
    if (mode === "live") {
      if (env.stripe().mode === "demo") throw new Problem("This is the sample shop, so there is nothing to switch on.");
      if (!on(f, "sure")) throw new Problem("Tick the box first. After this, customers pay real money.");
      const wrong = await liveProblem(`${siteUrl()}/api/webhooks/stripe`);
      if (wrong) throw new Problem(`Still on test. ${wrong}`);
    }
    await query("insert into site_settings (key, value) values ('payments', $1::jsonb) on conflict (key) do update set value = excluded.value", [J({ mode })]);
    await audit(u, mode === "live" ? "turned on live" : "switched to test", "payments", null, mode === "live" ? "Customers are charged for real" : "Customers cannot pay");
    return mode === "live" ? "Live payments are on." : "Test mode is on. Nobody can be charged.";
  });
}
export async function addStaff(_: S, f: FormData): Promise<S> {
  return run("settings", async (u) => {
    const email = str(f, "email", 254).toLowerCase(), role = str(f, "role") as Role;
    if (!ROLES.includes(role)) throw new Problem("Pick a role.");
    const [p] = await query("select id from profiles where lower(email) = $1", [email]);
    if (!p) throw new Problem("Nobody has signed in with that address yet. Ask them to create a normal account first, then add them here.");
    if (p.id === u.id) throw new Problem("You cannot change your own role.");
    await tx(async (q) => { await q("delete from user_roles where user_id = $1", [p.id]); await q("insert into user_roles (user_id, role) values ($1,$2)", [p.id, role]); });
    await queueEmail(query, { key: `staff:${p.id}:${Date.now()}`, to: email, template: "notice", ...accountNotice("Your access has changed", `You can now help run the shop as ${role}.`) }); await flushOutbox();
    await audit(u, "change role", "customer", p.id, `${email}: ${role}`);
    return "Added";
  });
}
export async function retryEmails(): Promise<S> {
  return run("settings", async () => { await query("update email_outbox set status = 'queued', attempts = 0 where status = 'failed'"); await flushOutbox(25); const [r] = await query("select count(*)::int as n from email_outbox where status <> 'sent'"); return r.n ? `${r.n} still waiting` : "All sent"; });
}
export async function sendTestEmail(): Promise<S> {
  return run("settings", async (u) => {
    if (!(await allow(`testmail:${u.id}`, 5, 3600))) throw new Problem("That is enough test emails for this hour.");
    const k = `test:${Date.now()}`;
    await queueEmail(query, { key: k, to: u.email, template: "notice", ...accountNotice("Email works", "This is a test from the settings page. If it reached you, customers get their emails too.") }); await flushOutbox();
    const [m] = await query("select status, error from email_outbox where dedupe_key = $1", [k]);
    if (m.status !== "sent") throw new Problem(`It did not send: ${m.error ?? "unknown reason"}`);
    return "Sent to your own address";
  });
}

// ── import ──────────────────────────────────────────────────────────────────
export async function startImport(fileName: string): Promise<{ id: string }> {
  const u = await requireStaff("catalog");
  const id = (await one("insert into import_batches (file_name, created_by) values ($1,$2) returning id", [String(fileName).slice(0, 200), u.id]))!.id as string;
  await audit(u, "import", "product", id, String(fileName).slice(0, 200));
  return { id };
}
export type ImportResult = { row: number; status: "imported" | "skipped" | "failed"; message: string };
/** Everything lands as a draft. Rows are independent, so one bad row never stops the rest, and running the same file twice adds nothing twice. */
export async function importRows(batchId: string, rows: ImportRow[]): Promise<ImportResult[]> {
  await requireStaff("catalog");
  const cur = await currency(), cats = Object.fromEntries((await query("select id, slug, parent_id from categories")).map((c) => [c.slug, c])), out: ImportResult[] = [], batch = uuid(batchId);
  for (const r of rows.slice(0, 50)) {
    const t = (v: unknown, n: number) => String(v ?? "").slice(0, n).trim(), source = t(r.sourceTitle, 500), name = t(r.name, 200), images = (Array.isArray(r.images) ? r.images : []).map(String).filter((u) => /^https:\/\//.test(u)).slice(0, 20), sku = t(r.sku, 80) || null;
    let res: ImportResult, pid: string | null = null;
    try {
      if (!name || !source) throw new Problem("No title");
      if (!Number.isInteger(r.price) || r.price! < 0 || (r.price! > 0 && r.price! < 50) || r.price! > 1e7) throw new Problem("The price is missing or not valid");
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
    } catch (e) { res = { row: r.row, status: "failed", message: e instanceof Problem ? e.message : "This row could not be saved" }; if (!(e instanceof Problem)) console.error("Import row failed:", (e as Error).message); }
    await query(`insert into import_rows (batch_id, row_number, title, status, message, product_id, raw, image_urls) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::text[]) on conflict (batch_id, row_number) do update set status = excluded.status, message = excluded.message, product_id = coalesce(excluded.product_id, import_rows.product_id), raw = excluded.raw`,
      [batch, Math.trunc(Number(r.row)) || 0, source, res.status, res.message, pid, J({ ...r, description: t(r.description, 12000), sourceDescription: t(r.sourceDescription, 12000) }), images]);
    out.push(res);
  }
  return out;
}
export async function noteImageResult(rowId: string, done: number, error: string | null): Promise<void> {
  await requireStaff("catalog");
  await query("update import_rows set images_done = $2, image_error = $3 where id = $1", [uuid(rowId), Math.max(0, Math.trunc(done)) || 0, error?.slice(0, 200) ?? null]);
}

// ── two-step sign-in ────────────────────────────────────────────────────────
export async function mfaStart(): Promise<{ factorId: string; qr: string; secret: string } | { error: string }> {
  const u = await getUser(), a = await auth();
  if (!u?.roles.length || !a.mfa) return { error: "Two-step sign-in is not available here." };
  if ((await a.mfa.status()).enrolled && u.aal !== "aal2") return { error: "Two-step sign-in is already set up. Use the code from your app." };
  return a.mfa.enroll();
}
export async function mfaVerify(_: S, f: FormData): Promise<S> {
  const u = await getUser(), a = await auth(), code = str(f, "code", 10).replace(/\D/g, "");
  if (!u?.roles.length || !a.mfa) return { ok: false, error: "Two-step sign-in is not available here." };
  if (!(await allow(`mfa:${u.id}`, 10, 900))) return { ok: false, error: "Too many tries. Wait 15 minutes." };
  const st = await a.mfa.status(), id = st.enrolled ? st.factorId! : str(f, "factorId", 60);
  if (code.length !== 6 || !id) return { ok: false, error: "Type the six digits from your app." };
  const r = await a.mfa.verify(id, code);
  if (!r.ok) return { ok: false, error: r.error };
  redirect("/admin");
}
