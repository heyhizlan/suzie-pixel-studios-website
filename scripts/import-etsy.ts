import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { connect } from "./env";
import { foreignCurrency, guessMapping, parseCsv, pictureId, toRows, type ImportRow } from "../src/lib/etsy-csv";
import { slugify } from "../src/lib/util";

/**
 * npm run import:etsy -- path/to/listings.csv             shows what would happen
 * npm run import:etsy -- path/to/listings.csv --save      adds the listings as drafts
 *
 * npm run import:etsy -- path/to/listings.csv --save --publish   and puts every imported draft in the shop, even without a picture or file
 *
 * Same rules as Admin, Import from Etsy, for when nobody can sign in to the admin yet. Safe to run again: what is already there is skipped.
 */
const [file] = process.argv.slice(2).filter((a) => !a.startsWith("--")), save = process.argv.includes("--save"), publish = process.argv.includes("--publish");
if (!file) { console.error("Say which file: npm run import:etsy -- listings.csv"); process.exit(1); }
const { db, host } = await connect();
try {
  const { store, currencies } = Object.fromEntries((await db.query("select key, value from site_settings where key in ('store', 'currencies')")).rows.map((r) => [r.key, r.value]));
  if (!currencies) throw new Error("The database is behind. Run npm run db:migrate first.");
  const [head, ...lines] = parseCsv(readFileSync(file, "utf8")), map = guessMapping(head), from = foreignCurrency(lines, map, store.currency), rate = from && currencies[from];
  if (from && !rate) throw new Error(`The file is priced in ${from}. Add its rate in Admin, Settings, Other currencies.`);
  const known = (await db.query("select coalesce(source->>'title', name) as title, coalesce(sku, '') as sku, coalesce(source->'images', '[]'::jsonb) as images from products")).rows.map((k) => ({ title: k.title, sku: k.sku, images: (k.images as string[]).map(pictureId) }));
  const cats = (await db.query("select slug from categories order by position, name")).rows.map((c) => c.slug as string);
  const rows = toRows(lines, map, cats, known, store.currency, from ? { from, rate } : undefined), bad = rows.filter((r) => r.errors.length), dup = rows.filter((r) => r.duplicate && !r.errors.length), go = rows.filter((r) => !r.duplicate && !r.errors.length);
  console.log(`${host}: ${rows.length} listings${from ? `, 1 ${store.currency} = ${rate} ${from}` : ""}. To add: ${go.length}. Already there: ${dup.length}. Not usable: ${bad.length}.`);
  bad.forEach((r) => console.log(`  Row ${r.row}: ${r.errors.join(", ")}`));
  if (!save) console.log("Nothing was changed. Add --save to import.");
  else if (go.length) {
    const { saveImportRows } = await import("../src/server/admin/import");
    const batch = (await db.query("insert into import_batches (file_name) values ($1) returning id", [basename(file)])).rows[0].id as string;
    // The database can be far away, so six rows travel at once. Rows with the same name stay in one line, or they would fight over the web address.
    const groups = [...go.reduce((m, r) => m.set(slugify(r.name), [...(m.get(slugify(r.name)) ?? []), r]), new Map<string, ImportRow[]>()).values()], count: Record<string, number> = {};
    let n = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let g = groups.shift(); g; g = groups.shift()) for (const r of await saveImportRows(batch, g, store.currency)) { count[r.status] = (count[r.status] ?? 0) + 1; if (r.status === "failed") console.log(`  Row ${r.row}: ${r.message}`); if (++n % 50 === 0) console.log(`  ${n} of ${go.length}`); }
    }));
    console.log(`Done. Drafts added: ${count.imported ?? 0}. Skipped: ${count.skipped ?? 0}. Failed: ${count.failed ?? 0}.`);
    if (count.failed) process.exitCode = 1;
  }
  if (save && publish) {
    const n = (await db.query("update products set status = 'published', publish_at = null where status = 'draft' and source ->> 'from' = 'etsy'")).rowCount;
    const [t] = (await db.query("select count(*)::int as live, count(*) filter (where not exists (select 1 from product_images i where i.product_id = p.id))::int as nopic, count(*) filter (where not exists (select 1 from product_files f where f.product_id = p.id))::int as nofile from products p where status = 'published'")).rows;
    console.log(`Published now: ${n}. In the shop: ${t.live}, of which ${t.nopic} without a picture and ${t.nofile} without a file to download.`);
  }
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { await db.end(); }
process.exit();
