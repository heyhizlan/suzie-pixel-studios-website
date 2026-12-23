import type { Sql } from "@/server/db";
import { BUNDLES, COLLECTIONS, PRODUCTS, type DemoProduct } from "./catalog";
import images from "./images.json";

type Img = { width: number; height: number; variants: { w: number; fmt: string; url: string }[] };
const IMAGES = images as unknown as Record<string, Img[]>;
const HOW = "1. Buy or claim the printable and open **My downloads**.\n2. Download the file to a computer for the best print dialog.\n3. Print what you need, as often as you need.";
const HOW_EDIT = "1. Open **My downloads** and download the PDF.\n2. Follow the link inside to open your own copy in Canva.\n3. Change the words, then download it as a print-ready PDF or an image.";
const PRINT = "Print at **100%** or **Actual size** so nothing gets trimmed. Plain paper is fine for worksheets. For signs, tags and certificates we like 65 to 110 lb cardstock.";

async function addImages(q: Sql, id: string, slug: string, name: string) {
  const alts = [`${name} on a pastel desk`, `${name}, full page`, `Close-up of ${name}`];
  for (const [i, im] of (IMAGES[slug] ?? []).entries()) {
    const largest = [...im.variants].filter((v) => v.fmt === "webp").sort((a, b) => b.w - a.w)[0];
    await q("insert into product_images (product_id, position, url, alt, width, height, variants) values ($1,$2,$3,$4,$5,$6,$7::jsonb)", [id, i, largest.url, alts[i], im.width, im.height, JSON.stringify(im.variants)]);
  }
}

async function addProduct(q: Sql, p: DemoProduct, cats: Map<string, string>) {
  const [{ id }] = await q<{ id: string }>(
    `insert into products (slug, sku, name, short_description, description, status, published_at, primary_category_id, format, dimensions, page_count, is_editable, software,
      whats_included, how_to_use, printing_instructions, faqs, age_groups, grade_levels, occasions, tags, is_featured, featured_rank, image_background, source)
     values ($1,$2,$3,$4,$5,'published', now() - make_interval(days => $6::int), $7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,$18,$19,$20,$21,$22,$23,$24::jsonb) returning id`,
    [p.slug, `DEMO-${p.slug.slice(0, 24).toUpperCase()}`, p.name, p.short, p.about, p.daysAgo, cats.get(p.cat), p.format ?? "PDF", p.size, p.pages, !!p.editable, p.editable ? "A free Canva account" : "Any PDF reader, such as Adobe Acrobat Reader",
      p.included, p.editable ? HOW_EDIT : HOW, PRINT,
      JSON.stringify(p.editable
        ? [{ q: "Do I need Canva Pro?", a: "No. Every element in the template works with a free Canva account." }, { q: "Can I change the fonts and colors?", a: "Yes. The text, colors and pictures can all be changed." }]
        : [{ q: "Can I edit the text?", a: "No, this one is print-ready. Editable products are marked with an Editable label." }, { q: "Can a print shop print it?", a: "Yes. The files are high-resolution PDFs, so any print shop can use them." }]),
      p.ages ?? [], p.grades ?? [], p.occasions ?? [], p.tags, !!p.featured, p.featured ?? 0, p.bg, JSON.stringify({ demo: true })]);
  await q("insert into product_variants (product_id, name, license_type, price_minor, sale_price_minor) values ($1,'Personal and classroom','personal',$2,$3)", [id, p.price, p.sale ?? null]);
  if (p.school) await q("insert into product_variants (product_id, name, license_type, price_minor, position) values ($1,'School-wide','extended',$2,1)", [id, p.school]);
  for (const c of new Set([p.cat, ...(p.extra ?? [])])) await q("insert into product_categories values ($1,$2)", [id, cats.get(c)]);
  await addImages(q, id, p.slug, p.name);
  const files = p.editable ? [["Template link and instructions", "pdf"]] : [["Print-ready PDF", "pdf"], ...(p.pages && p.pages > 10 ? [["Ink-saving version", "pdf"]] : [])];
  for (const [i, [label]] of files.entries()) {
    const [f] = await q<{ id: string }>("insert into product_files (product_id, label, instructions, position) values ($1,$2,$3,$4) returning id", [id, label, p.editable ? "Open the PDF and follow the link to make your own copy in Canva." : "Print at 100% for the best fit.", i]);
    await q("insert into product_file_versions (product_file_id, version, provider, storage_ref, file_name, size_bytes, status, checked_at) values ($1,1,'demo',$2,$3,2400,'ok',now())", [f.id, `${p.slug}/${i}`, `${p.slug}${i ? "-ink-saving" : ""}.pdf`]);
  }
  return id;
}

export async function seedDemo(q: Sql) {
  const cats = new Map((await q<{ slug: string; id: string }>("select slug, id from categories")).map((c) => [c.slug, c.id]));
  const ids = new Map<string, string>();
  for (const p of PRODUCTS) ids.set(p.slug, await addProduct(q, p, cats));
  for (const b of BUNDLES) {
    const id = await addProduct(q, { ...b, daysAgo: 50, included: b.items.map((s) => PRODUCTS.find((p) => p.slug === s)!.name), pages: undefined, size: "Listed on each printable", format: b.slug === "pta-event-bundle" ? "Canva template" : "PDF" }, cats);
    await q("update products set kind = 'bundle' where id = $1", [id]);
    await q("delete from product_files where product_id = $1", [id]); // a bundle delivers its items' files
    for (const [i, s] of b.items.entries()) await q("insert into bundle_items values ($1,$2,$3)", [id, ids.get(s), i]);
    ids.set(b.slug, id);
  }
  for (const [i, c] of COLLECTIONS.entries()) {
    const [{ id }] = await q<{ id: string }>("insert into collections (slug, name, tagline, tint, is_published, position) values ($1,$2,$3,$4,true,$5) returning id", [c.slug, c.name, c.tagline, c.tint, i]);
    for (const [j, s] of c.items.entries()) await q("insert into collection_products values ($1,$2,$3)", [id, ids.get(s), j]);
  }
  const set = (key: string, patch: object) => q("update homepage_sections set content = content || $2::jsonb where key = $1", [key, JSON.stringify(patch)]);
  await set("hero", { sheets: [{ slug: "morning-routine-chart", image: 1 }, { slug: "coffee-teacher-appreciation-sign", image: 1 }, { slug: "classroom-rules-poster", image: 1 }] });
  await set("collections", { slugs: COLLECTIONS.map((c) => c.slug) });
  await set("bundle", { slug: "teacher-appreciation-week-bundle" });
  await q("insert into discount_codes (code, description, kind, value) values ('HELLO10', 'Demo code: 10% off', 'percent', 10)");
  await q("insert into discount_codes (code, description, kind, value, is_automatic, min_subtotal_minor) values (null, 'Spend $25, save $3', 'fixed', 300, true, 2500)");

  // People and test orders, so the admin has something to show. Everything is flagged is_test.
  const user = async (email: string, first: string, daysAgo: number) => (await q<{ id: string }>("insert into auth.users (email, raw_user_meta_data, created_at) values ($1, $2::jsonb, now() - make_interval(days => $3::int)) returning id", [email, JSON.stringify({ first_name: first }), daysAgo]))[0].id;
  const owner = await user("owner@example.com", "Suzie", 120);
  await q("insert into user_roles (user_id, role) values ($1, 'owner')", [owner]);
  const names = ["Maya", "Jordan", "Priya", "Elena", "Tom", "Aisha", "Grace", "Noah"];
  const people: [string, string, string][] = [];
  for (const [i, n] of names.entries()) people.push([await user(`${n.toLowerCase()}@example.com`, n, 58 - i * 6), `${n.toLowerCase()}@example.com`, n]);
  await q("update profiles p set created_at = u.created_at from auth.users u where u.id = p.id");
  const sold = PRODUCTS.filter((p) => p.price > 0);
  for (let i = 0; i < 34; i++) {
    const [uid, email, first] = people[(i * 5 + (i >> 2)) % people.length], day = Math.max(0, 56 - Math.floor(i * 1.66));
    const picks = [sold[(i * 7) % 12], ...(i % 3 === 0 ? [sold[(i * 11 + 5) % sold.length]] : [])].filter((p, k, a) => a.findIndex((x) => x.slug === p.slug) === k);
    const total = picks.reduce((s, p) => s + (p.sale ?? p.price), 0), status = i === 9 ? "refunded" : i === 20 ? "failed" : "paid";
    const [o] = await q<{ id: string }>("insert into orders (user_id, email, customer_name, status, currency, subtotal_minor, total_minor, refunded_minor, paid_at, created_at) values ($1,$2,$3,$4,'USD',$5,$5,$6, case when $4 = 'failed' then null else now() - make_interval(days => $7::int, hours => $8::int) end, now() - make_interval(days => $7::int, hours => $8::int)) returning id", [uid, email, first, status, total, status === "refunded" ? total : 0, day, (i * 5) % 11]);
    for (const p of picks) {
      const [v] = await q<{ id: string }>("select id from product_variants where product_id = $1 and license_type = 'personal'", [ids.get(p.slug)]);
      const price = p.sale ?? p.price;
      const [it] = await q<{ id: string }>("insert into order_items (order_id, product_id, variant_id, kind, product_name, product_slug, variant_name, license_type, image_url, unit_price_minor, list_price_minor, total_minor, currency) values ($1,$2,$3,'single',$4,$5,'Personal and classroom','personal',$6,$7,$8,$7,'USD') returning id", [o.id, ids.get(p.slug), v.id, p.name, p.slug, `/demo/${p.slug}-1-480.webp`, price, p.price]);
      if (status !== "failed") await q("insert into entitlements (user_id, product_id, source, order_id, order_item_id, status) values ($1,$2,'purchase',$3,$4,$5)", [uid, ids.get(p.slug), o.id, it.id, status === "refunded" ? "revoked" : "active"]);
    }
    await q("insert into payments (order_id, provider, status, amount_minor, currency, method_type) values ($1,'demo',$2,$3,'USD','card')", [o.id, status === "paid" ? "succeeded" : status, total]);
    await q("insert into order_events (order_id, type, message) values ($1,'demo','Demo order, created with the sample data')", [o.id]);
  }
}
