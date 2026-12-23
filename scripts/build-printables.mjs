/**
 * Renders the demo printables: sheet pages first, then flat-lay covers built from those sheets.
 * Output: public/demo/<slug>-<n>-<width>.(webp|avif) plus src/demo/images.json (dimensions + variants).
 *   npm run art:printables [slug …]     needs Playwright's Chromium on NODE_PATH
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { SHEETS } from "./printables/sheets.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const root = resolve("."), only = process.argv.slice(2), tmp = resolve(".data/art");
mkdirSync(tmp, { recursive: true }); mkdirSync("public/demo", { recursive: true });
const ff = (n, p, w) => `@font-face{font-family:${n};src:url(file://${root}/node_modules/${p});font-weight:${w}}`;
const FONTS = `<style>${ff("Fredoka", "@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2", "300 700")}${ff("Shrikhand", "@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2", 400)}${ff("'Lilita One'", "@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2", 400)}${ff("Caveat", "@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2", "400 700")}${ff("Jak", "@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2", "200 800")}${ff("Bric", "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2", "200 800")}
*{box-sizing:border-box;margin:0}body{width:max-content;overflow:hidden}</style>`;

// ── covers ──────────────────────────────────────────────────────────────────
const clip = (x, y, c, r) => `<svg viewBox="0 0 90 100" style="position:absolute;left:${x}px;top:${y}px;width:118px;transform:rotate(${r}deg);filter:drop-shadow(0 10px 8px #10194b44)"><path d="M26 34C22 8 32 4 45 4s23 4 19 30" fill="none" stroke="#C6CCDC" stroke-width="6"/><path d="M12 34h66l8 50a6 6 0 0 1-6 7H10a6 6 0 0 1-6-7z" fill="${c}"/><path d="M12 34h66l1.500 9h-69z" fill="#fff" opacity=".25"/><path d="M5 76h80l1 8a6 6 0 0 1-6 7H10a6 6 0 0 1-6-7z" fill="#10194B" opacity=".18"/></svg>`;
const pencil = (x, y, r, len = 760) => `<svg viewBox="0 0 ${len} 46" style="position:absolute;left:${x}px;top:${y}px;width:${len}px;transform:rotate(${r}deg);filter:drop-shadow(8px 16px 10px #10194b40)"><rect width="34" height="46" rx="14" fill="#FF8FAE"/><rect x="24" width="40" height="46" fill="#C6CCDC"/><path d="M34 0v46M44 0v46M54 0v46" stroke="#99A2BC" stroke-width="3"/><rect x="64" width="${len - 150}" height="46" fill="#FFD84D"/><rect x="64" width="${len - 150}" height="14" fill="#FFE88A"/><rect x="64" y="32" width="${len - 150}" height="14" fill="#EDB12B"/><path d="M${len - 86} 0L${len - 4} 23 ${len - 86} 46q-10-8 0-15-10-8 0-16-10-7 0-15z" fill="#F6CFA0"/><path d="M${len - 26} 16.500L${len - 4} 23 ${len - 26} 29.500z" fill="#10194B"/></svg>`;
const tape = (x, y, r, c = "#FFD84Dcc") => `<div style="position:absolute;left:${x}px;top:${y}px;width:190px;height:54px;background:${c};transform:rotate(${r}deg);clip-path:polygon(0 0,2% 12%,0 25%,2% 37%,0 50%,2% 62%,0 75%,2% 87%,0 100%,100% 100%,98% 87%,100% 75%,98% 62%,100% 50%,98% 37%,100% 25%,98% 12%,100% 0)"></div>`;
const crayons = (x, y, cs) => cs.map((c, i) => `<svg viewBox="0 0 50 210" style="position:absolute;left:${x + i * 62}px;top:${y + (i % 2) * 26}px;width:56px;transform:rotate(${-14 + i * 11}deg);filter:drop-shadow(6px 10px 7px #10194b3a)"><path d="M13 36L19 8a6 4 0 0 1 12 0l6 28z" fill="${c}"/><rect x="4" y="36" width="42" height="170" rx="5" fill="${c}"/><rect x="4" y="66" width="42" height="108" fill="#fff" opacity=".35"/><rect x="4" y="36" width="11" height="170" fill="#fff" opacity=".22"/></svg>`).join("");
const sticker = (n, x, y, w, r) => `<img src="file://${root}/public/stickers/${n}.svg" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);filter:drop-shadow(0 2px 2px #10194b40) drop-shadow(0 12px 14px #10194b30)">`;
const sheet = (slug, x, y, w, r = 0, z = 1) => { const [sw, sh] = SHEETS[slug].size; return `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${(w * sh) / sw}px;transform:rotate(${r}deg);z-index:${z};box-shadow:0 1px 2px #10194b38,0 14px 22px -6px #10194b38,14px 38px 56px -12px #10194b3d;background:#fff"><img src="file://${tmp}/${slug}.png" style="width:100%;height:100%;display:block"><div style="position:absolute;inset:0;background:linear-gradient(115deg,#ffffff50,#ffffff00 32%,#10194b00 68%,#10194b14)"></div></div>`; };
const light = `<div style="position:absolute;inset:0;z-index:20;background:linear-gradient(118deg,#fff8 0,#fff0 34%);mix-blend-mode:soft-light"></div><svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;z-index:20;filter:blur(26px);opacity:.10;mix-blend-mode:multiply"><path d="M62-5L100 40v24L48-5zM86-5l14 16v12L76-5z" fill="#10194B"/></svg>`;
const badge = (t, x, y, bg = "#FF5946", c = "#fff", r = -8) => `<div style="position:absolute;left:${x}px;top:${y}px;z-index:30;background:${bg};color:${c};font:700 40px/1.05 Fredoka;padding:24px 34px;border-radius:20px;transform:rotate(${r}deg);text-align:center;box-shadow:0 8px 18px #10194b33">${t}</div>`;
const words = (t, sub, c = "#10194B", x = 100, y = 300, w = 640, fs = 112) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;color:${c};z-index:9"><div style="font:700 ${fs}px/.98 Fredoka">${t}</div><div style="font:600 40px/1.3 Jak;margin-top:28px">${sub}</div></div>`;
const W = 1600, H = 1280;
const single = (bg, r = -4, extra = "", w = 800, x = 400, y = 120) => ({ size: [W, H], bg, body: (s) => sheet(s, x, y, w, r, 3) + extra });
const land = (bg, r = -3, extra = "", w = 1220) => ({ size: [W, H], bg, body: (s) => sheet(s, (W - w) / 2, (H - w * 0.773) / 2, w, r, 3) + extra });
const split = (bg, t, sub, bd, c, extra = "", o = {}) => ({ size: [W, H], bg, body: (s) => sheet(s, 770, 90, 850, 5, 3) + words(t, sub, c, 90, o.y ?? 330, 640, o.fs) + (bd ? badge(bd, 610, 1010) : "") + extra });
const duo = (bg, other, extra = "") => ({ size: [W, H], bg, body: (s) => sheet(other, 800, 170, 700, 8, 2) + sheet(s, 180, 130, 760, -5, 3) + extra });

const COVERS = {
  "coffee-teacher-appreciation-sign": single("#E3E8FF", -4, clip(210, 170, "#FF5946", -20) + crayons(1300, 860, ["#2447F5", "#FFD84D", "#FF8FAE"])),
  "donut-staff-appreciation-sign": single("#FFF3C9", 5, pencil(-190, 1010, -22) + clip(1330, 180, "#2447F5", 14)),
  "morning-routine-chart": split("#FFDCE6", "Morning routine chart", "Six picture steps with tick boxes", "Letter + A4", "#10194B"),
  "bedtime-routine-chart": single("#C9B8FF", 4, clip(1260, 150, "#FFD84D", 12) + sticker("bear", 60, 780, 380, -10)),
  "feelings-check-in-poster": single("#FFE3CF", -3, crayons(90, 880, ["#4FBF80", "#FF5946", "#2447F5"]) + tape(700, 80, -4)),
  "all-about-me-worksheet": single("#FFE88A", 5, crayons(1270, 830, ["#FF5946", "#2447F5", "#4FBF80", "#FF8FAE"]) + pencil(-260, 260, 24)),
  "my-family-tree": { size: [1280, 1600], bg: "#DDF3E5", body: (s) => sheet(s, 170, 170, 940, -3, 3) + pencil(720, 1420, -12, 620) },
  "first-day-of-school-sign": land("#FFF3C9", -3, pencil(900, 1130, -8) + clip(90, 90, "#FF5946", -16)),
  "grade-level-first-day-signs": { size: [W, H], bg: "#DDF3E5", body: (s) => sheet("first-day-of-school-sign", 560, 90, 980, 7, 2) + sheet(s, 100, 400, 1080, -5, 3) + badge("PreK to<br>Grade 5", 1220, 900, "#10194B", "#FFD84D", 8) },
  "pta-membership-flyer": split("#FFD84D", "PTA membership flyer", "Edit every word in Canva", "Editable<br>template", "#10194B"),
  "volunteer-sign-up-sheet": single("#E3E8FF", -5, pencil(980, 1000, -34) + clip(740, 40, "#10194B", 2)),
  "bake-sale-flyer": single("#8FB0FF", 4, badge("Editable<br>in Canva", 90, 880, "#FFD84D", "#10194B")),
  "spring-carnival-flyer": duo("#FFE3CF", "bake-sale-flyer", badge("Editable<br>in Canva", 1180, 1010, "#2447F5", "#fff", 7)),
  "family-movie-night-flyer": single("#FFB3C7", -5, badge("Editable<br>in Canva", 1180, 140, "#FFD84D", "#10194B", 9)),
  "teacher-favorite-things-questionnaire": single("#DDF3E5", 3, pencil(-120, 880, -40) + sticker("apple", 1230, 820, 330, 10)),
  "getting-to-know-your-child-form": duo("#FFE88A", "all-about-me-worksheet", pencil(620, 1130, -7)),
  "daycare-daily-report": split("#E3E8FF", "Daycare daily report", "Meals, naps, diapers and moods on one page", "Print and<br>go", "#2447F5"),
  "childcare-enrollment-packet": duo("#FFDCE6", "daycare-daily-report", badge("6 forms", 1240, 1030, "#2447F5", "#fff", -6)),
  "kindness-award-certificate": land("#DDF3E5", 3, crayons(60, 940, ["#FF5946", "#FFD84D"])),
  "preschool-graduation-certificate": land("#FFE3CF", -3, badge("Editable<br>names", 1230, 950, "#FF5946", "#fff", 7)),
  "monthly-calendar-2027": land("#FFD84D", -4, clip(760, 50, "#10194B", -4) + pencil(80, 1150, -4)),
  "weekly-teacher-planner": single("#E9D9FF", -4, pencil(1000, 1010, -46) + sticker("planner", 70, 120, 330, -8)),
  "family-meal-planner": single("#FFF3C9", 4, clip(770, 30, "#4FBF80", 3) + pencil(-300, 900, -18)),
  "thank-you-gift-tags": { size: [1600, 1600], bg: "#FFDCE6", body: (s) => sheet(s, 270, 250, 1100, -4, 3) + clip(1330, 130, "#FFD84D", 18) + `<svg viewBox="0 0 600 260" style="position:absolute;left:60px;bottom:10px;width:640px;z-index:6;filter:drop-shadow(4px 9px 6px #10194b33)"><path d="M10 210C120 60 210 260 300 160S480 60 590 190" fill="none" stroke="#FF5946" stroke-width="11" stroke-linecap="round" stroke-dasharray="22 3"/></svg>` },
  "birthday-crown-craft": land("#8FB0FF", -4, crayons(1230, 960, ["#FFD84D", "#FF5946", "#8ED9AE"])),
  "alphabet-tracing-worksheets": split("#DDF3E5", "Alphabet tracing", "26 letters, 52 pages", "Ages<br>3 to 6", "#10194B", crayons(130, 930, ["#FF5946", "#2447F5", "#FFD84D"])),
  "counting-to-ten-worksheets": duo("#FFDCE6", "alphabet-tracing-worksheets", pencil(700, 1150, -5)),
  "school-year-memory-book": single("#FFE3CF", -5, badge("Preschool<br>to Grade 5", 1170, 890, "#10194B", "#fff", 6) + tape(330, 210, -48, "#FF8FAEcc")),
  "tooth-fairy-letter": single("#8FB0FF", 5, sticker("envelope", 70, 760, 420, -12)),
  "classroom-rules-poster": single("#E3E8FF", 3, tape(720, 90, 6, "#FF8FAEcc") + sticker("pencil", 60, 700, 380, -10)),
  "weekly-reading-log": single("#8ED9AE", -4, pencil(960, 1040, -38)),
  "kindness-bingo": single("#FFF3C9", 5, crayons(100, 860, ["#2447F5", "#FF5946", "#4FBF80"])),
  "thank-you-coloring-card": land("#FFDCE6", -4, crayons(1160, 930, ["#4FBF80", "#2447F5", "#FFD84D", "#FF5946"])),
};
const fan = (bg, list, extra = "") => ({ size: [W, H], bg, body: () => list.map(([s, x, y, w, r], i) => sheet(s, x, y, w, r, i + 1)).join("") + extra });
Object.assign(COVERS, {
  "teacher-appreciation-week-bundle": fan("#FFD84D", [["teacher-favorite-things-questionnaire", 40, 90, 620, -13], ["donut-staff-appreciation-sign", 960, 80, 620, 12], ["thank-you-gift-tags", 60, 720, 560, 6], ["coffee-teacher-appreciation-sign", 440, 130, 740, -2]], sticker("apple", 1210, 850, 340, 10)),
  "calm-days-routine-bundle": fan("#C9B8FF", [["feelings-check-in-poster", 960, 100, 640, 11], ["bedtime-routine-chart", 30, 110, 660, -10], ["morning-routine-chart", 440, 150, 740, 2]], sticker("clock", 60, 860, 340, -10)),
  "back-to-school-bundle": fan("#DDF3E5", [["all-about-me-worksheet", 30, 60, 640, -11], ["classroom-rules-poster", 990, 40, 600, 10], ["getting-to-know-your-child-form", 480, 60, 640, 2], ["first-day-of-school-sign", 260, 640, 980, -4]], sticker("pencil", 1200, 800, 360, 6)),
  "pta-event-bundle": fan("#8FB0FF", [["volunteer-sign-up-sheet", 30, 160, 600, -14], ["family-movie-night-flyer", 330, 90, 640, -6], ["bake-sale-flyer", 960, 200, 620, 13], ["spring-carnival-flyer", 640, 120, 680, 4]], sticker("popper", 40, 850, 380, -6)),
});

// ── render ──────────────────────────────────────────────────────────────────
const browser = await chromium.launch();
const pool = async (items, fn, n = 4) => { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { const page = await browser.newPage(); for (let it; (it = q.shift()); ) await fn(page, it); await page.close(); })); };
const shoot = async (page, html, [w, h], out, scale = 1) => {
  const f = `${out}.html`; writeFileSync(f, `<!doctype html><meta charset=utf-8>${FONTS}<div id=r style="position:relative;width:${w}px;height:${h}px;overflow:hidden">${html}</div>`);
  await page.setViewportSize({ width: Math.round(w * scale), height: Math.round(h * scale) }); await page.goto(`file://${f}`); if (scale !== 1) await page.evaluate((s) => { document.body.style.zoom = s; }, scale);
  await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: `${out}.png`, clip: { x: 0, y: 0, width: Math.round(w * scale), height: Math.round(h * scale) } });
};
const pick = (o) => Object.keys(o).filter((k) => !only.length || only.includes(k));
await pool(only.length ? pick(SHEETS) : Object.keys(SHEETS), (p, s) => shoot(p, SHEETS[s].html, SHEETS[s].size, `${tmp}/${s}`, 1.6));
const covers = pick(COVERS);
await pool(covers, async (p, s) => {
  const c = COVERS[s]; await shoot(p, `<div style="position:absolute;inset:0;background:${c.bg}"></div>${c.body(s)}${light}`, c.size, `${tmp}/${s}-cover`);
  if (SHEETS[s]) { const [sw, sh] = SHEETS[s].size, w = sw > sh ? 1900 : 1560; await shoot(p, `<div style="position:absolute;inset:0;background:${c.bg}"></div>${sheet(s, sw > sh ? -160 : 60, sw > sh ? -120 : -190, w, -9, 1)}${light}`, [W, H], `${tmp}/${s}-detail`); }
});
await browser.close();

const manifest = existsSync("src/demo/images.json") ? JSON.parse(readFileSync("src/demo/images.json", "utf8")) : {};
mkdirSync("src/demo", { recursive: true });
const jobs = covers.flatMap((s) => [[s, 1, `${tmp}/${s}-cover.png`], ...(SHEETS[s] ? [[s, 2, `${tmp}/${s}.png`], [s, 3, `${tmp}/${s}-detail.png`]] : [])]);
for (const s of covers) manifest[s] = [];
const enc = async ([s, n, src]) => {
  const meta = await sharp(src).metadata(), widths = n === 1 ? [480, 960, 1600] : [480, 1200], variants = [];
  for (const w0 of widths) { const w = Math.min(w0, meta.width);
    for (const fmt of n === 1 && w0 < 1600 ? ["avif", "webp"] : ["webp"]) {
      const url = `/demo/${s}-${n}-${w0}.${fmt}`; const im = sharp(src).resize({ width: w }); await (fmt === "avif" ? im.avif({ quality: 58, effort: 3 }) : im.webp({ quality: 80 })).toFile(`public${url}`);
      variants.push({ w, fmt, url }); } }
  manifest[s][n - 1] = { width: meta.width, height: meta.height, variants };
};
for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map(enc));
writeFileSync("src/demo/images.json", JSON.stringify(manifest, null, 1));
console.log(`${covers.length} covers, ${jobs.length} images`);
