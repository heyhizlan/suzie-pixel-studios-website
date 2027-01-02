/** Bundle covers, built from the real listing pictures.  Usage: node scripts/build-bundle-covers.mjs spec.json pictures.json [slug]  (needs Playwright with Chromium)
 *  spec: [{ slug, name, tint, items, cover: [5 listing slugs] }], pictures: { listing slug: picture address }. Writes public/covers. */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)("playwright");
const [specFile, picFile, only] = process.argv.slice(2), spec = JSON.parse(readFileSync(specFile, "utf8")), pics = JSON.parse(readFileSync(picFile, "utf8"));
const data = (b, t) => `data:${t};base64,${Buffer.from(b).toString("base64")}`, file = (f, t) => data(readFileSync(f), t);
const picture = async (slug) => { const r = await fetch(pics[slug]); if (!r.ok) throw new Error(`${slug}: ${r.status}`); return data(await r.arrayBuffer(), "image/webp"); };
const esc = (t) => t.replace(/[&<]/g, (c) => ({ "&": "&amp;", "<": "&lt;" })[c]);
// left, top, width, tilt. The last one lies on top.
const SPOTS = [[-50, 70, 720, -7], [930, 50, 720, 6], [-30, 520, 700, 5], [940, 510, 700, -6], [380, 210, 840, -1.5]];
const css = `@font-face{font-family:D;src:url(${file("public/fonts/momo-trust-display.woff2", "font/woff2")})}@font-face{font-family:G;src:url(${file("public/fonts/google-sans.woff2", "font/woff2")})}
*{margin:0;box-sizing:border-box}body{width:1600px;height:1280px;position:relative;overflow:hidden}
.p{position:absolute;aspect-ratio:5/4;border:12px solid #fff;border-radius:22px;box-shadow:0 3px 5px rgb(33 25 51/.14),0 18px 34px rgb(33 25 51/.22);object-fit:cover}
main{position:absolute;left:110px;right:110px;bottom:64px;background:#fffcf8;border:7px solid #211933;border-radius:60px;box-shadow:0 16px 0 #211933;padding:38px 50px 42px;text-align:center;color:#211933}
h1{font:84px/1.05 D;letter-spacing:-.02em;text-wrap:balance}p{font:600 42px/1.2 G;margin-top:16px;color:#5933b9}`;
mkdirSync("public/covers", { recursive: true });
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1600, height: 1280 } });
for (const x of spec.filter((s) => !only || s.slug === only)) {
  const im = await Promise.all([...x.cover.slice(1), x.cover[0]].map(picture));
  await page.setContent(`<style>${css}body{background:linear-gradient(rgb(33 25 51/.07) 4px,transparent 4px) 0 0/100px 100px,linear-gradient(90deg,rgb(33 25 51/.07) 4px,transparent 4px) 0 0/100px 100px,${x.tint}}</style>
${im.map((src, i) => { const [l, t, w, r] = SPOTS[i]; return `<img class="p" src="${src}" style="left:${l}px;top:${t}px;width:${w}px;rotate:${r}deg">`; }).join("")}
<main><h1>${esc(x.name)}</h1><p>${x.items.length} printables</p></main>`);
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  const shot = await page.screenshot();
  for (const w of [480, 960, 1600]) await sharp(shot).resize({ width: w }).webp({ quality: 80 }).toFile(`public/covers/${x.slug}-${w}.webp`);
}
await b.close();
