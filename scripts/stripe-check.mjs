/**
 * Buys, gets declined and refunds in the real Stripe test mode, through the shop's own pages.
 * Needs Playwright, the shop running on localhost with sample data, STRIPE_SECRET_KEY (test) and any STRIPE_WEBHOOK_SECRET.
 *
 *   node scripts/stripe-check.mjs guard     only checks that the key is a test key
 *   node scripts/stripe-check.mjs run       the whole run
 *   node scripts/stripe-check.mjs buy       only the purchase and the refund
 *   node scripts/stripe-check.mjs more      a refund of one item out of two, then a dispute that is won
 *   node scripts/stripe-check.mjs dry       stops at Stripe's door, no key needed
 *
 * CHECK_CURRENCY=MYR (or USD, SGD, EUR) shops in that currency. Run once per currency.
 *
 * localhost cannot receive Stripe's messages, so this fetches the real events and hands them to the webhook route.
 * They are signed here with STRIPE_WEBHOOK_SECRET, so Stripe's own signature and delivery are NOT covered by this.
 * Typing a card number on Stripe's page is not covered either.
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
    if (/^(checkout\.session\.completed|charge\.refunded)$/.test(e.type) && answer === "processed") check(`${e.type} is in ${CURRENCY}`, e.data.object.currency === CURRENCY.toLowerCase(), `${e.data.object.amount_total ?? e.data.object.amount_refunded} ${e.data.object.currency}`);
    types.push([e.type, answer]);
  }
  return types;
}
async function relayUntil(since, wanted) {
  const all = [];
  for (let i = 0; i < 10; i++) { all.push(...(await relay(since))); const hit = all.find(([t, a]) => t === wanted && a === "processed"); if (hit) return all; await new Promise((r) => setTimeout(r, 1500)); }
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
/**
 * Opens Stripe's page and checks what it shows, then pays that same checkout with one of Stripe's test cards by name
 * (tok_...), which is how Stripe's own command-line tool completes test checkouts. No card number is typed.
 */
async function pay(page, card) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });
  const id = page.url().match(/cs_test_\w+/)?.[0] ?? die("Stripe opened a checkout that is not in test mode");
  const s = await stripe.checkout.sessions.retrieve(id); if (s.livemode) die("live checkout");
  const shown = (s.amount_total / 100).toFixed(2);
  check(`Stripe's page opens and shows ${shown} ${CURRENCY}`, s.currency === CURRENCY.toLowerCase() && await page.getByText(shown).first().waitFor({ timeout: 20000 }).then(() => true, () => false));
  const pm = await stripe.paymentMethods.create({ type: "card", card: { token: card }, billing_details: { name: "Test Buyer", email: OWNER, address: { country: "US", postal_code: "10001" } } });
  try { const r = await stripe.rawRequest("POST", `/v1/payment_pages/${id}/confirm`, { payment_method: pm.id, expected_amount: s.amount_total }); return { status: r.status, url: s.success_url }; }
  catch (e) { return { declined: e.code === "card_declined", message: e.message }; }
}
const adminPage = async (page, id) => { await page.goto(`${SITE}/admin/orders/${id}`); await page.locator("main h1", { hasText: "SPS-" }).waitFor(); return page.locator("main").innerText(); };
const order = async (page) => { const id = new URL(page.url()).searchParams.get("order"); return { id, text: await adminPage(page, id) }; };

if (mode !== "dry") await guard();
if (mode === "guard") process.exit(0);
if (mode !== "dry" && !secret?.startsWith("whsec_")) die(`set STRIPE_WEBHOOK_SECRET for the shop and for this script, for example whsec_${randomBytes(12).toString("hex")}`);
const browser = await chromium.launch(), context = await browser.newContext(), page = await context.newPage(); page.setDefaultTimeout(20000);
await context.addCookies([{ name: "sps_currency", value: CURRENCY, url: SITE }]);
try {
  await signIn(page); check("sign in", true);
  const [good, bad] = (process.env.CHECK_SLUGS ?? "bake-sale-flyer,morning-routine-chart").split(",");
  if (mode === "dry") { await toStripe(page, good); await page.locator("main [role=alert]").first().waitFor({ timeout: 60000 }).catch(() => {}); console.log("Stopped at:", page.url(), await page.locator("main [role=alert]").allInnerTexts()); }
  else if (mode === "more") {
    let since = Math.floor(Date.now() / 1000) - 2;
    await page.goto(`${SITE}/products/${bad}`); await page.locator("button:has-text('Add to bag')").first().click(); await page.waitForTimeout(1500);
    await toStripe(page, good); const two = await pay(page, "tok_visa"); check("Stripe takes a payment for two printables", two.status === "complete", two.message);
    await relayUntil(since, "checkout.session.completed"); await page.goto(two.url); let o = await order(page);
    since = Math.floor(Date.now() / 1000) - 2;
    await page.locator("summary:has-text('Refund this order')").click(); await page.locator("input[name=scope][value=some]").check(); await page.locator("input[name=items]").first().check(); await page.locator("input[name=sure]").check();
    await page.locator("form button:has-text('Refund ')").click(); await page.waitForSelector("text=Refund sent");
    const part = await relayUntil(since, "charge.refunded"); check("refund of one item processed", part.some(([t, a]) => t === "charge.refunded" && a === "processed"));
    const after = await adminPage(page, o.id); check("only one of the two downloads ended", /One item refunded/.test(after) && (after.match(/Can download/g) ?? []).length === 1);
    await page.goto(`${SITE}/account/downloads`); const left = await page.locator("main").innerHTML(), again = left.includes(good) ? bad : good;

    since = Math.floor(Date.now() / 1000) - 2;
    await toStripe(page, again); const d = await pay(page, "tok_createDispute"); check("Stripe takes a payment that will be disputed", d.status === "complete", d.message);
    const opened = await relayUntil(since, "charge.dispute.created"); check("charge.dispute.created processed", opened.some(([t, a]) => t === "charge.dispute.created" && a === "processed"), JSON.stringify(opened));
    await page.goto(d.url); o = await order(page); check("a dispute pauses the download", /Downloads are paused/.test(o.text) && !/Can download/.test(o.text), o.text.match(/Can download|On hold|Ended/)?.[0]);
    const dispute = (await stripe.disputes.list({ limit: 1, created: { gte: since } })).data[0];
    await stripe.disputes.update(dispute.id, { evidence: { uncategorized_text: "winning_evidence" }, submit: true });
    const closed = await relayUntil(since, "charge.dispute.closed"); check("charge.dispute.closed processed", closed.some(([t, a]) => t === "charge.dispute.closed" && a === "processed"), JSON.stringify(closed));
    const end = await adminPage(page, o.id); check("a won dispute leaves the download open", /Can download/.test(end), end.slice(end.indexOf("Access to downloads"), end.indexOf("Download history")).replace(/\s+/g, " "));
  }
  else {
    let since = Math.floor(Date.now() / 1000) - 2;
    if (mode === "run") {
      await toStripe(page, bad); const no = await pay(page, "tok_chargeDeclined");
      check("Stripe declines the card", no.declined === true, no.message);
      const failed = await relayUntil(since, "payment_intent.payment_failed"); check("payment_intent.payment_failed processed", failed.some(([t, a]) => t === "payment_intent.payment_failed" && a === "processed"), JSON.stringify(failed));
      await page.goto(`${SITE}/account/downloads`); check("declined card unlocks nothing", !(await page.locator("main").innerHTML()).includes(bad));
      await page.goto(`${SITE}/cart`); check("bag is kept after a decline", await page.locator(`main a[href*="${bad}"]`).first().waitFor({ timeout: 8000 }).then(() => true, () => false));
      await page.locator("main").getByRole("button", { name: /remove/i }).first().click({ timeout: 8000 }); await page.waitForTimeout(1500);
    }

    since = Math.floor(Date.now() / 1000) - 2;
    await toStripe(page, good); const yes = await pay(page, "tok_visa"); check("Stripe takes the payment", yes.status === "complete", yes.message ?? yes.status);
    if (!yes.url) throw new Error("no payment to continue with");
    const back = yes.url, done = await relayUntil(since, "checkout.session.completed"); check("checkout.session.completed processed", done.some(([t, a]) => t === "checkout.session.completed" && a === "processed"), JSON.stringify(done));
    await page.goto(back); check("success page says the files are ready", (await page.locator("main").innerText()).includes("Your files are ready"));
    await page.goto(`${SITE}/account/downloads`); check("paid printable is in My downloads", (await page.locator("main").innerHTML()).includes(good));
    const again = await relay(since, true); check("the same messages again change nothing", again.length > 0 && again.every(([, a]) => a === "duplicate" || a === "ignored"), JSON.stringify(again));
    await page.goto(back); const o = await order(page); check("admin shows the order as paid", /paid/i.test(o.text));

    since = Math.floor(Date.now() / 1000) - 2;
    await page.locator("summary:has-text('Refund this order')").click(); await page.locator("input[name=sure]").check(); await page.locator("form button:has-text('Refund ')").click(); await page.waitForSelector("text=Refund sent", { timeout: 30000 });
    const ref = await relayUntil(since, "charge.refunded"); check("charge.refunded processed", ref.some(([t, a]) => t === "charge.refunded" && a === "processed"), JSON.stringify(ref));
    check("admin shows the refund", /Fully refunded/.test(await adminPage(page, o.id)));
    await page.goto(`${SITE}/account/downloads`); check("refund closes the download", !(await page.locator("main").innerHTML()).includes(good));
  }
} catch (e) { check("run finished", false, String(e.message).split("\n")[0]); await page.screenshot({ path: "/tmp/stripe-check.png" }).catch(() => {}); console.log("Stopped at", page.url().split("#")[0]); }
await browser.close();
process.exit(results.every(Boolean) ? 0 : 1);
