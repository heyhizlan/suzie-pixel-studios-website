"use client";
const WIDTHS = [320, 480, 720, 960, 1280, 1600];
/** Makes the smaller WebP copies in the browser, so uploads need no image server. The original goes up unchanged. */
export async function uploadImage(productId: string, file: Blob, opts: { name: string; alt?: string; sourceUrl?: string }): Promise<void> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error(`${opts.name} is not a picture this browser can open. Use JPG, PNG or WebP.`); }
  const f = new FormData();
  f.set("productId", productId); f.set("original", file, opts.name); f.set("width", String(bmp.width)); f.set("height", String(bmp.height));
  if (opts.alt) f.set("alt", opts.alt);
  if (opts.sourceUrl) f.set("sourceUrl", opts.sourceUrl);
  for (const w of WIDTHS) {
    if (w > bmp.width && w !== WIDTHS.find((x) => x >= bmp.width)) continue;
    const width = Math.min(w, bmp.width), c = document.createElement("canvas");
    c.width = width; c.height = Math.round((bmp.height * width) / bmp.width);
    const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.84));
    if (b?.type === "image/webp") f.set(`v${w}`, b, `${w}.webp`);
  }
  bmp.close();
  const r = await fetch("/api/admin/images", { method: "POST", body: f });
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "The picture did not upload. Try again.");
}
