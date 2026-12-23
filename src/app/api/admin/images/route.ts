import { requireStaff } from "@/server/auth";
import { refreshCatalog } from "@/server/catalog";
import { one, query } from "@/server/db";
import { json } from "@/server/http";
import { putMedia, sniffImage } from "@/server/media";
import { sameOrigin } from "@/server/security";
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const WIDTHS = [320, 480, 720, 960, 1280, 1600];
/** Receives the original plus the smaller versions the browser made. The original is stored untouched. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Not allowed" }, 403);
  await requireStaff("catalog");
  if (Number(req.headers.get("content-length") ?? 0) > 40e6) return json({ error: "That picture is too large. Keep it under 25 MB." }, 413);
  const f = await req.formData(), productId = String(f.get("productId")), original = f.get("original"), width = Number(f.get("width")), height = Number(f.get("height"));
  if (!/^[0-9a-f-]{36}$/i.test(productId) || !(original instanceof File) || !(width > 0 && width < 20000) || !(height > 0 && height < 20000)) return json({ error: "The upload was incomplete. Try again." }, 400);
  if (original.size > 25e6) return json({ error: "That picture is too large. Keep it under 25 MB." }, 413);
  const p = await one("select slug, name from products where id = $1", [productId]);
  if (!p) return json({ error: "Save the product first." }, 404);
  const bytes = new Uint8Array(await original.arrayBuffer()), type = sniffImage(bytes);
  if (!type) return json({ error: "Use a JPG, PNG, WebP, AVIF or GIF picture." }, 415);
  const base = `products/${productId}/${crypto.randomUUID()}`;
  try {
    const variants: { w: number; fmt: string; url: string }[] = [];
    for (const w of WIDTHS) {
      const v = f.get(`v${w}`);
      if (!(v instanceof File) || v.size > 5e6) continue;
      const b = new Uint8Array(await v.arrayBuffer());
      if (sniffImage(b) === "image/webp") variants.push({ w: Math.min(w, Math.round(width)), fmt: "webp", url: await putMedia(`${base}/${p.slug}-${w}.webp`, b, "image/webp") });
    }
    const url = await putMedia(`${base}/${p.slug}-original.${EXT[type]}`, bytes, type), source = String(f.get("sourceUrl") ?? "") || null;
    const r = await one("insert into product_images (product_id, position, url, alt, width, height, variants, needs_replacement, source_url) values ($1, (select coalesce(max(position), 0) + 1 from product_images where product_id = $1), $2,$3,$4,$5,$6::jsonb,$7,$8) returning id", [productId, url, String(f.get("alt") ?? "").slice(0, 300) || p.name, Math.round(width), Math.round(height), JSON.stringify(variants), !!source, source]);
    await query("update products set updated_at = now() where id = $1", [productId]);
    refreshCatalog();
    return json({ id: r!.id });
  } catch (e) { console.error("Image upload failed:", (e as Error).message); return json({ error: "The picture could not be stored. Try again in a minute." }, 502); }
}
