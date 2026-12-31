/** Link preview picture and phone icon, built from the current logo, stickers and fonts.  Usage: npm run art:share  (needs Playwright with Chromium) */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)("playwright");
const uri = (f, t) => `data:${t};base64,${readFileSync(f).toString("base64")}`, svg = (f) => uri(`public/${f}.svg`, "image/svg+xml");
const s = (n, css) => `<img src="${svg(`stickers/${n}`)}" style="position:absolute;filter:drop-shadow(0 2px 2px rgb(33 29 22/.1)) drop-shadow(0 7px 9px rgb(33 29 22/.18));${css}">`;
const html = `<style>@font-face{font-family:D;src:url(${uri("public/fonts/paytone-one.woff2", "font/woff2")})}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;position:relative;overflow:hidden;background:linear-gradient(#fdba96 4px,transparent 4px) 0 -40px/150px 150px,linear-gradient(90deg,#fdba96 4px,transparent 4px) 0 0/150px 150px,#ffcfb1}
main{position:absolute;inset:78px 90px;background:#fffbf3;border:6px solid #211d16;border-radius:56px;box-shadow:0 14px 0 #211d16;display:grid;place-content:center;justify-items:center;gap:36px}
p{font:46px/1.1 D;letter-spacing:-.02em;color:#211d16;text-align:center}</style>
<main><img src="${svg("brand/logo")}" width="700"><p>Little printables.<br>Big everyday wins.</p></main>
${s("pixel", "width:230px;right:26px;bottom:14px;rotate:6deg")}${s("sun", "width:170px;left:22px;top:20px;rotate:-10deg")}${s("pencil", "width:170px;left:34px;bottom:22px;rotate:-12deg")}${s("heart", "width:140px;right:44px;top:26px;rotate:12deg")}`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(html); await p.evaluate(() => document.fonts.ready);
await sharp(await p.screenshot()).png({ palette: true }).toFile("public/brand/share.png");
await b.close();
await sharp("public/brand/mark.svg", { density: 144 }).resize(180, 180).flatten({ background: "#FFCFB1" }).png().toFile("public/brand/apple-touch-icon.png");
console.log("share.png and apple-touch-icon.png written");
