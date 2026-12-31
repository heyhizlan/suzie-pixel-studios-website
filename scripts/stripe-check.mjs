/**
 * Buys, gets declined and refunds in the real Stripe test mode, through the shop's own pages.
 * Needs the shop running on localhost with sample data, STRIPE_SECRET_KEY (test) and any STRIPE_WEBHOOK_SECRET.
 *
 *   node scripts/stripe-check.mjs guard     only checks that the key is a test key
 *   node scripts/stripe-check.mjs run       the whole run
 *   node scripts/stripe-check.mjs dry       stops at Stripe's door, no key needed
 *
 * CHECK_CURRENCY=MYR (or USD, SGD, EUR) shops in that currency. Run once per currency.
 *
 * localhost cannot receive Stripe's messages, so this fetches the real events and hands them to the webhook route.
 * They are signed here with STRIPE_WEBHOOK_SECRET, so Stripe's own signature and delivery are NOT covered by this.
 */
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import Stripe from "stripe";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = process.env.CHECK_SITE ?? "http://localhost:3000", mode = process.argv[2] ?? "guard", OWNER = "owner@example.com", CURRENCY = process.env.CHECK_CURRENCY ?? "USD";
const secret = process.env.STRIPE_WEBHOOK_SECRET, stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "sk_test_missing", { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 1 });
const die = (m) => { console.error(`STOP: ${m}`); process.exit(1); };
const results = [], check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  (${extra})` : ""}`); };

/** Read-only, and always first. The name of a key proves nothing: ask Stripe which mode it opens. */
async function guard() {
  if (/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? "")) die("this is a live key. Nothing was sent.");
  const b = await stripe.balance.retrieve().catch((e) => die(`Stripe refused the key or could not be reached: ${e.type ?? e.message}`));
  if (b.livemode !== false) die("Stripe says this key is LIVE. Nothing was created.");
  console.log("Test mode confirmed by Stripe.");
}

const seen = new Map();
/** Hands every new event for this run to the shop. Returns the types it delivered. */
async function relay(since, twice = false) {
  const types = [];
  for (const e of (await stripe.events.list({ created: { gte: since }, limit: 100 })).data.reverse()) {
    if (e.livemode) die("a live event turned up");
    if (seen.has(e.id) && !twice) continue;
    const payload = JSON.stringify(e), signature = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
    const r = await fetch(`${SITE}/api/webhooks/stripe`, { method: "POST", body: payload, headers: { "content-type": "application/json", "stripe-signature": signature } });
    const answer = r.ok ? (await r.json()).result : `HTTP ${r.status}`;
    if (r.ok) seen.set(e.id, e.type);
    if (/^(checkout\.session\.completed|charge\.refunded)$/.test(e.type) && !twice) check(`${e.type} is in ${CURRENCY}`, e.data.object.currency === CURRENCY.toLowerCase(), `${e.data.object.amount_total ?? e.data.object.amount_refunded} ${e.data.object.currency}`);
    types.push([e.type, answer]);
  }
  return types;
}
async function relayUntil(since, wanted) {
  const all = [];
  for (let i = 0; i < 12; i++) { all.push(...(await relay(since))); const hit = all.find(([t, a]) => t === wanted && a === "processed"); if (hit) return all; await new Promise((r) => setTimeout(r, 2500)); }
  return all;
}

async function signIn(page) {
  await page.goto(`${SITE}/login`); await page.fill("#email", OWNER); await page.click("text=Email me a code"); await page.waitForSelector("#code");
  const box = await page.context().newPage(); await box.goto(`${SITE}/dev/mailbox`);
  const code = await box.locator(`[data-code="${OWNER}"]`).innerText(); await box.close();
  await page.fill("#code", code.trim()); await page.click("button:has-text('Continue')"); await page.waitForURL("**/account**");
}
async function toStripe(page, slug) {
  await page.goto(`${SITE}/products/${slug}`); await page.locator("button:has-text('Buy it now')").first().click(); await page.waitForURL("**/checkout");
  const button = page.locator("button:has-text('Pay ')"); console.log("Button says:", await button.innerText()); await button.click();
}
async function pay(page, card) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 45000 });
  if (!/cs_test_/.test(page.url())) die("Stripe opened a checkout that is not in test mode");
  const radio = page.locator('[data-testid="card-accordion-item-button"]'), number = page.locator("#cardNumber");
  await number.or(radio).first().waitFor({ timeout: 60000 }); // Stripe's form can be slow to appear
  if (!(await number.isVisible())) await radio.click({ force: true });
  await number.fill(card); await page.fill("#cardExpiry", "12 / 34"); await page.fill("#cardCvc", "123"); await page.fill("#billingName", "Test Buyer");
  const zip = page.locator("#billingPostalCode"); if (await zip.isVisible()) await zip.fill("10001");
  const save = page.locator("#enableStripePass"); if (await save.count() && await save.isChecked()) await save.uncheck({ force: true });
  await page.locator('[data-testid="hosted-payment-submit-button"]').click();
}
const order = async (page) => { const id = new URL(page.url()).searchParams.get("order"); await page.goto(`${SITE}/admin/orders/${id}`); return { id, text: await page.locator("main").innerText() }; };

if (mode !== "dry") await guard();
if (mode === "guard") process.exit(0);
if (mode !== "dry" && !secret?.startsWith("whsec_")) die(`set STRIPE_WEBHOOK_SECRET for the shop and for this script, for example whsec_${randomBytes(12).toString("hex")}`);
const browser = await chromium.launch(), context = await browser.newContext(), page = await context.newPage();
await context.addCookies([{ name: "sps_currency", value: CURRENCY, url: SITE }]);
try {
  await signIn(page); check("sign in", true);
  const [good, bad] = (process.env.CHECK_SLUGS ?? "bake-sale-flyer,morning-routine-chart").split(",");
  if (mode === "dry") { await toStripe(page, good); await page.locator("main [role=alert]").first().waitFor({ timeout: 60000 }).catch(() => {}); console.log("Stopped at:", page.url(), await page.locator("main [role=alert]").allInnerTexts()); }
  else {
    let since = Math.floor(Date.now() / 1000) - 2;
    await toStripe(page, bad); await pay(page, "4000000000000002");
    const said = await page.locator("text=/declined/i").first().innerText({ timeout: 30000 }).catch(() => "");
    check("declined card is refused on Stripe's page", Boolean(said), said);
    const failed = await relayUntil(since, "payment_intent.payment_failed"); check("payment_intent.payment_failed processed", failed.some(([t, a]) => t === "payment_intent.payment_failed" && a === "processed"), JSON.stringify(failed));
    await page.goto(`${SITE}/account/downloads`); check("declined card unlocks nothing", !(await page.locator("main").innerHTML()).includes(bad));
    await page.goto(`${SITE}/cart`); check("bag is kept after a decline", (await page.locator("main").innerHTML()).includes(bad));
    await page.locator("main button[aria-label^='Remove']").first().click(); await page.waitForTimeout(1500);

    since = Math.floor(Date.now() / 1000) - 2;
    await toStripe(page, good); await pay(page, "4242424242424242"); await page.waitForURL("**/checkout/success**", { timeout: 60000 });
    const back = page.url(), done = await relayUntil(since, "checkout.session.completed"); check("checkout.session.completed processed", done.some(([t, a]) => t === "checkout.session.completed" && a === "processed"), JSON.stringify(done));
    await page.goto(back); check("success page says the files are ready", (await page.locator("main").innerText()).includes("Your files are ready"));
    await page.goto(`${SITE}/account/downloads`); check("paid printable is in My downloads", (await page.locator("main").innerHTML()).includes(good));
    const again = await relay(since, true); check("the same messages again change nothing", again.length > 0 && again.every(([, a]) => a === "duplicate" || a === "ignored"), JSON.stringify(again));
    await page.goto(back); const o = await order(page); check("admin shows the order as paid", /paid/i.test(o.text));

    since = Math.floor(Date.now() / 1000) - 2;
    await page.locator("input[name=sure]").check(); await page.locator("button:has-text('Refund')").last().click(); await page.waitForSelector("text=Refund sent", { timeout: 30000 });
    const ref = await relayUntil(since, "charge.refunded"); check("charge.refunded processed", ref.some(([t, a]) => t === "charge.refunded" && a === "processed"), JSON.stringify(ref));
    await page.goto(`${SITE}/admin/orders/${o.id}`); check("admin shows the refund", /Fully refunded/.test(await page.locator("main").innerText()));
    await page.goto(`${SITE}/account/downloads`); check("refund closes the download", !(await page.locator("main").innerHTML()).includes(good));
  }
} catch (e) { check("run finished", false, String(e.message).split("\n")[0]); await page.screenshot({ path: "/tmp/stripe-check.png" }).catch(() => {}); console.log("Stopped at", page.url().split("#")[0]); }
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
