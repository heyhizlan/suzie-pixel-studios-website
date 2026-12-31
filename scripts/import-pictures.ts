import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { connect } from "./env";
import { parseCsv } from "../src/lib/etsy-csv";

/**
 * npm run import:pictures            shows what would happen, and puts one test picture through the storage
 * npm run import:pictures -- --save  puts each listing's main picture on its product
 *
 * Reads ~/Downloads/suzie-etsy-thumbnails (or a folder you name) and its index.csv. A picture finds its product by its Etsy link, never by its name.
 * Safe to run again: a product that already has the picture is skipped. Nothing gets published.
 */
const args = process.argv.slice(2), save = args.includes("--save"), dir = args.find((a) => !a.startsWith("--")) ?? join(homedir(), "Downloads/suzie-etsy-thumbnails");
const WIDTHS = [320, 480, 720, 960, 1280, 1600];
const { db, host } = await connect();
try {
  const need = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_MEDIA_BUCKET", "R2_MEDIA_PUBLIC_URL"], v = need.map((k) => process.env[k]?.trim() ?? ""), gone = need.filter((_, i) => !v[i]);
  if (gone.length) throw new Error(`Still empty in .env.local: ${gone.join(", ")}`);
  const [accountId, accessKeyId, secretAccessKey, bucket] = v, base = v[4].replace(/\/+$/, ""), c = { accountId, accessKeyId, secretAccessKey, bucket };
  if (!/^https:\/\/[^/]+$/.test(base) || base.includes("cloudflarestorage.com")) throw new Error("R2_MEDIA_PUBLIC_URL should be the public address, like https://pub-something.r2.dev");
  const { r2Fetch } = await import("../src/server/storage/r2");
  const put = async (key: string, body: Buffer, type: string) => {
    for (let i = 1; ; i++) {
      const r = await r2Fetch(c, "PUT", key, new Uint8Array(body), { "content-type": type, "cache-control": "public, max-age=31536000, immutable" }).catch(() => null);
      if (r?.ok) return `${base}/${key}`;
      if (r?.status === 403 || r?.status === 401) throw new Error("Cloudflare refused the key. Check that it has Object Read & Write for this bucket.");
      if (r?.status === 404) throw new Error(`Cloudflare has no bucket called ${bucket}.`);
      if (i === 3) throw new Error(`The storage did not answer${r ? ` (${r.status})` : ""}.`);
      await new Promise((ok) => setTimeout(ok, i * 1000));
    }
  };
  const [head, ...lines] = parseCsv(readFileSync(join(dir, "index.csv"), "utf8").replace(/^\uFEFF/, "")), col = (n: string) => { const i = head.indexOf(n); if (i < 0) throw new Error(`index.csv has no ${n} column.`); return i; };
  const f = col("file"), u = col("image_url"), files = new Map(lines.filter((l) => l[u]).map((l) => [l[u].trim(), l[f].trim().split("/").pop()!]));
  const rows = (await db.query(`select distinct on (p.id) p.id, p.slug, p.name, r.id as row, r.image_urls[1] as src, exists (select 1 from product_images i where i.product_id = p.id and i.source_url = r.image_urls[1]) as has
    from import_rows r join products p on p.id = r.product_id where r.status = 'imported' and cardinality(r.image_urls) > 0 order by p.id, r.id`)).rows;
  const go = rows.filter((r) => !r.has && files.has(r.src)), lost = rows.filter((r) => !r.has && !files.has(r.src));
  console.log(`${host}: ${rows.length} listings, ${files.size} pictures in the folder. To add: ${go.length}. Already there: ${rows.length - go.length - lost.length}. No picture found: ${lost.length}.`);

  const test = await put("check/test.webp", await sharp({ create: { width: 8, height: 8, channels: 3, background: "#3150f5" } }).webp().toBuffer(), "image/webp"), seen = await fetch(test).catch(() => null);
  if (!seen?.ok) throw new Error(`The upload worked, but ${base} does not show it (${seen?.status ?? "no answer"}). Check R2_MEDIA_PUBLIC_URL and that the public address is on.`);
  await r2Fetch(c, "DELETE", "check/test.webp");
  console.log("Picture storage works.");

  if (!save) console.log("Nothing was added to the shop. Add --save to do it.");
  else {
    let done = 0; const bad: string[] = [];
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let r = go.shift(); r; r = go.shift()) {
        try {
          const original = readFileSync(join(dir, files.get(r.src)!)), { width, height } = await sharp(original).metadata(), at = `products/${r.id}/${crypto.randomUUID()}`;
          const sizes = WIDTHS.filter((w, i) => w <= width || (WIDTHS[i - 1] ?? 0) < width), variants = [];
          for (const w of sizes) variants.push({ w: Math.min(w, width), fmt: "webp", url: await put(`${at}/${r.slug}-${w}.webp`, await sharp(original).resize({ width: Math.min(w, width) }).webp({ quality: 84 }).toBuffer(), "image/webp") });
          const url = await put(`${at}/${r.slug}-original.jpg`, original, "image/jpeg");
          await db.query(`with i as (insert into product_images (product_id, position, url, alt, width, height, variants, needs_replacement, source_url)
              select $1, (select coalesce(min(position), 1) - 1 from product_images where product_id = $1), $2, $3, $4, $5, $6::jsonb, true, $7 where not exists (select 1 from product_images where product_id = $1 and source_url = $7) returning 1)
            update import_rows set images_done = greatest(images_done, 1) where id = $8`, [r.id, url, r.name, width, height, JSON.stringify(variants), r.src, r.row]);
          if (++done % 25 === 0) console.log(`  ${done} added`);
        } catch (e) { bad.push(`${files.get(r.src)}: ${(e as Error).message}`); if (bad.length > 5) go.length = 0; }
      }
    }));
    bad.forEach((b) => console.log(`  ${b}`));
    console.log(`Done. Pictures added: ${done}. Failed: ${bad.length}.${bad.length ? " Run it again, it carries on where it stopped." : ""}`);
    if (bad.length) process.exitCode = 1;
  }
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { await db.end(); }
process.exit();
