/**
 * Shows the shop to anyone with the link before launch, and keeps it out of search engines.
 *
 * It runs on the real database, so it shows the real listings. There is no sample data here at all: without
 * DATABASE_URL it stops. Payments stay off, because the Stripe keys are never passed on (see `PASS`).
 * The admin stays behind a password on top of its own sign-in.
 *
 *   PREVIEW_PASSWORD=at-least-12-characters DATABASE_URL=... R2_MEDIA_PUBLIC_URL=... node preview/server.mjs
 */
import { spawn } from "node:child_process";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import http from "node:http";

const PORT = Number(process.env.PORT ?? 8080), INNER = 3999, INNER_ORIGIN = `http://localhost:${INNER}`;
const PASSWORD = process.env.PREVIEW_PASSWORD?.trim() ?? "";
if (PASSWORD.length < 12) { console.error("Set PREVIEW_PASSWORD to at least 12 characters. The preview does not start without it."); process.exit(1); }
const missing = ["DATABASE_URL", "R2_MEDIA_PUBLIC_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"].filter((k) => !process.env[k]?.trim());
if (missing.length) { console.error(`Set ${missing.join(", ")}. The preview shows the real shop and has no samples to fall back on.`); process.exit(1); }
const SITE = process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : INNER_ORIGIN;

const COOKIE = "suzie_preview", DAYS = 14, MAX_BODY = 8 * 1024 * 1024;
const sign = (v) => createHmac("sha256", `suzie-preview:${PASSWORD}`).update(v).digest("base64url");
const same = (a, b) => timingSafeEqual(createHmac("sha256", "cmp").update(a).digest(), createHmac("sha256", "cmp").update(b).digest());
const newPass = () => { const v = `${Date.now() + DAYS * 864e5}.${randomBytes(9).toString("base64url")}`; return `${v}.${sign(v)}`; };
const cookies = (req) => (req.headers.cookie ?? "").split(/;\s*/).filter(Boolean);
function allowed(req) {
  const raw = cookies(req).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "", i = raw.lastIndexOf(".");
  return i > 0 && same(raw.slice(i + 1), sign(raw.slice(0, i))) && Number(raw.split(".")[0]) > Date.now();
}

// Guessing limits: 10 wrong tries per address, 100 in total, every 15 minutes.
const misses = new Map(); let windowEnds = 0, total = 0;
const ipOf = (req) => String(req.headers["x-real-ip"] ?? req.socket.remoteAddress ?? "");
function tooMany(req) {
  if (Date.now() > windowEnds) { misses.clear(); total = 0; windowEnds = Date.now() + 9e5; }
  return total >= 100 || (misses.get(ipOf(req)) ?? 0) >= 10;
}
const miss = (req) => { total++; misses.set(ipOf(req), (misses.get(ipOf(req)) ?? 0) + 1); };

/** Private pages. Anything that cannot be read as one plain path counts as private too. */
function isPrivate(url) {
  let p = url.split(/[?#]/)[0];
  try { for (let i = 0; i < 3; i++) p = decodeURIComponent(p); } catch { return true; }
  if (!p.startsWith("/") || /\/\/|\\|%|\/\.{1,2}(\/|$)/.test(p)) return true;
  return /^\/(admin|api\/admin|dev\/mailbox)/i.test(p);
}

const guard = { "x-robots-tag": "noindex, nofollow, noarchive", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer", "strict-transport-security": "max-age=31536000" };
const page = (error = "") => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Suzie Pixel Studio preview</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;background:#ffcfb1;color:#211d16;font:16px/1.5 system-ui,sans-serif}main{width:100%;max-width:400px}h1{font-size:34px;line-height:1.1;letter-spacing:-.03em;margin:0 0 8px}p{margin:0 0 24px}label{display:block;font-weight:600;margin-bottom:6px}input,button{width:100%;height:48px;border-radius:999px;font:inherit}input{border:3px solid #211d16;padding:0 18px;background:#fff;color:inherit}button{margin-top:12px;border:3px solid #211d16;background:#ffe7a0;color:#211d16;box-shadow:0 5px 0 #211d16;font-weight:700;cursor:pointer}:focus-visible{outline:3px solid #211d16;outline-offset:2px}.e{margin:10px 0 0;color:#8f1a10;font-weight:600}</style>
<main><h1>This part is private.</h1><p>The admin needs a password. <a href="/">The shop is open</a>.</p><form method="post" action="/__preview"><label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus${error ? ' aria-describedby="e" aria-invalid="true"' : ""}>${error ? `<p class="e" id="e" role="alert">${error}</p>` : ""}<button>Open</button></form></main></html>`;
const html = (res, status, body, extra = {}) => { res.writeHead(status, { ...guard, "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'", ...extra }); res.end(body); };

async function login(req, res) {
  if (tooMany(req)) return html(res, 429, page("Too many tries. Wait 15 minutes, then try again."));
  let body = "";
  for await (const chunk of req) { body += chunk; if (body.length > 2000) return html(res, 413, page("That is too long.")); }
  if (!same(new URLSearchParams(body).get("password")?.trim() ?? "", PASSWORD)) { miss(req); return html(res, 401, page("That is not the password.")); }
  res.writeHead(303, { ...guard, location: "/admin", "cache-control": "no-store", "set-cookie": `${COOKIE}=${newPass()}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DAYS * 86400}` });
  res.end();
}

function forward(req, res) {
  const headers = { ...req.headers }, outer = req.headers.host;
  for (const h of Object.keys(headers)) if (/^(x-forwarded-|x-real-ip|x-railway-|forwarded$|cf-|true-client-ip|x-middleware-|connection$|upgrade$)/.test(h)) delete headers[h];
  headers.host = `localhost:${INNER}`; headers["x-forwarded-for"] = ipOf(req);
  headers.cookie = cookies(req).filter((c) => !c.startsWith(`${COOKIE}=`)).join("; ");
  if (!headers.cookie) delete headers.cookie;
  // Only our own address is translated. Any other site keeps its real origin, so the shop still refuses it.
  for (const h of ["origin", "referer"]) if (headers[h]) try { const u = new URL(headers[h]); if (u.host === outer) headers[h] = h === "origin" ? INNER_ORIGIN : INNER_ORIGIN + u.pathname + u.search; } catch { delete headers[h]; }
  const up = http.request({ host: "127.0.0.1", port: INNER, method: req.method, path: req.url, headers }, (r) => {
    const out = { ...r.headers, ...guard };
    if (out.location) out.location = out.location.replace(INNER_ORIGIN, "") || "/";
    if (out["cache-control"]) out["cache-control"] = out["cache-control"].replace(/\bpublic\b/, "private").replace(/,?\s*s-maxage=\d+/, "");
    res.writeHead(r.statusCode, out); r.pipe(res);
  });
  up.on("error", () => { if (!res.headersSent) html(res, 502, "<!doctype html><title>Waking up</title><meta http-equiv=refresh content=3><p>Waking up. This page reloads by itself."); else res.destroy(); });
  let size = 0; req.on("data", (c) => { if ((size += c.length) > MAX_BODY) { up.destroy(); req.destroy(); } });
  res.on("close", () => up.destroy()); req.pipe(up);
}

http.createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  if (path === "/__preview/health") { const r = http.get({ host: "127.0.0.1", port: INNER, path: "/icon.svg" }, (x) => { x.resume(); res.writeHead(x.statusCode === 200 ? 200 : 503, guard).end(); }); return void r.on("error", () => res.writeHead(503, guard).end()); }
  // Crawling is allowed on purpose: a blocked crawler never sees the noindex header and may list the bare address.
  if (path === "/robots.txt") return void res.writeHead(200, { ...guard, "content-type": "text/plain" }).end("User-agent: *\nAllow: /\n");
  if (path === "/__preview" && req.method === "POST") return void login(req, res).catch(() => res.destroy());
  if (isPrivate(req.url ?? "/") && !allowed(req)) { req.resume(); return html(res, 401, page()); }
  forward(req, res);
}).listen(PORT, "0.0.0.0", () => console.log(`Preview gate on ${PORT}`));

// A short list on purpose: whatever else is set on this machine, the shop never sees it. No Stripe keys, so nobody can be charged.
const PASS = ["PATH", "HOME", "DATABASE_URL", "R2_MEDIA_PUBLIC_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];
const childEnv = { ...Object.fromEntries(PASS.flatMap((k) => (process.env[k]?.trim() ? [[k, process.env[k].trim()]] : []))), NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", NODE_OPTIONS: "--max-old-space-size=256", NEXT_PUBLIC_SITE_URL: SITE, HASH_SALT: createHmac("sha256", PASSWORD).update("suzie-hash-salt").digest("base64url") };
const shop = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(INNER), "-H", "127.0.0.1"], { env: childEnv, stdio: "inherit" });
shop.on("exit", (code) => { console.error("The shop stopped."); process.exit(code || 1); });
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { shop.kill(s); process.exit(0); });
