import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { importRows, startImport } from "@/app/admin-actions";
import { cleanDescription, guessCategory, guessFormat, guessMapping, parseCsv, shortTitle, tellApart, toRows, type ImportRow } from "@/lib/etsy-csv";
import { demoAuth, peekDemoCodes } from "@/server/auth/demo";
import { period, report } from "@/server/admin/report";
import { asUser, query, tx, type Sql } from "@/server/db";

const CSV = `\uFEFFTITLE,DESCRIPTION,PRICE,CURRENCY_CODE,QUANTITY,TAGS,MATERIALS,IMAGE1,IMAGE2,SKU
"Donut Sign, ""Thanks"" | Printable Coffee Bar Sign, Instant Download","Line one
Line two, with a comma",4.50,USD,999,"donut_sign,teacher_week",,https://i.etsystatic.com/1.jpg,https://i.etsystatic.com/2.jpg,D-1
Bedtime Routine Chart &amp; Cards - Editable Template,About it,12.00,MYR,999,routine,,,,B-1
"Donut Sign, ""Thanks"" | Printable Coffee Bar Sign, Instant Download",Again,4.50,USD,999,,,,,
,No title,3.00,USD,1,,,,,
Broken price,Text,free,USD,1,,,,,`;

describe("the Etsy import", () => {
  const [head, ...body] = parseCsv(CSV), map = guessMapping(head);
  const rows = toRows(body, map, ["food-signs", "daily-routines"], [{ title: "Something else", sku: "b-1", images: [] }], "USD");
  it("reads quotes, commas and line breaks inside cells", () => {
    expect(head[0]).toBe("TITLE"); expect(body).toHaveLength(5);
    expect(rows[0].sourceTitle).toBe('Donut Sign, "Thanks" | Printable Coffee Bar Sign, Instant Download');
    expect(rows[0].description).toContain("\nLine two, with a comma");
    expect(rows[0].images).toHaveLength(2); expect(rows[0].price).toBe(450);
  });
  it("suggests a short name and keeps the original", () => {
    expect(rows[0].name.length).toBeLessThan(rows[0].sourceTitle.length);
    expect(shortTitle("Bedtime Routine Chart &amp; Cards - Editable Template")).toBe("Bedtime Routine Chart & Cards");
    expect(shortTitle("x".repeat(30) + " " + "y".repeat(80)).length).toBeLessThanOrEqual(60);
  });
  it("flags duplicates, other currencies, missing titles and bad prices", () => {
    expect(rows.map((r) => r.duplicate)).toEqual([false, true, true, false, false]);
    expect(rows[1].errors.join()).toContain("MYR"); expect(rows[1].price).toBeNull();
    expect(rows[3].errors).toContain("No title"); expect(rows[4].errors).toContain("Price is not a number");
  });
  const pics = `TITLE,DESCRIPTION,PRICE,CURRENCY_CODE,TAGS,IMAGE1
Garage Sale Flyer Template,About,24,MYR,sale,https://i.etsystatic.com/a/il_1.jpg
Garage Sale Flyer Template,About,24,MYR,sale,https://i.etsystatic.com/a/il_2.jpg
Garage Sale Flyer Template,About,24,MYR,sale,https://i.etsystatic.com/b/il_1.jpg?v=2`;
  const [ph, ...pb] = parseCsv(pics), prow = toRows(pb, guessMapping(ph), ["event-flyers"], [], "USD", { from: "MYR", rate: 4.16 });
  it("tells listings with one title apart by their pictures", () => {
    expect(prow.map((r) => r.duplicate)).toEqual([false, false, true]);
    expect(prow[0].warnings.join()).toContain("2 listings share this name");
  });
  it("converts prices at the given rate, to the nearest half", () => { expect(prow[0].price).toBe(600); expect(prow[0].sourcePrice).toBe(2400); });
  it("keeps names readable and different where the titles differ", () => {
    expect(shortTitle("2026–2027 Teacher Planner Google Sheets, Academic Calendar")).toBe("2026–2027 Teacher Planner Google Sheets");
    expect(shortTitle("Ready, Set, Learn Gift Tags, Back To School")).toBe("Ready, Set, Learn Gift Tags");
    expect(tellApart(["Graduation Certificate Template, Grade 1", "Graduation Certificate Template, Grade 8"])).toEqual(["Graduation Certificate, Grade 1", "Graduation Certificate, Grade 8"]);
  });
  it("goes by the start of the title before the tags", () => {
    expect(guessCategory(["Popsicle Appreciation Sign", "pta event"], ["food-signs", "pta-pto"])).toBe("food-signs");
    expect(guessCategory(["School Year Calendar"], ["planners-calendars"])).toBe("planners-calendars");
  });
  it("turns an Etsy description into one that fits the shop", () => {
    const out = cleanDescription("A sign.\n\nFull bundle:\nhttps://www.etsy.com/listing/1/x\n.\n.\n❤️ PERFECT FOR\n++++++\n❤️ Teachers\n❤️ Parents\n.\nHOW IT WORKS\n+++++\n1) Buy it.\n2) Download your PDF files from Etsy.\n⚠️ Etsy currently does not support digital downloads through the mobile app.\n.\na, b, c, d, e, f, g, h, i, j");
    expect(out).toBe("A sign.\n\n## Perfect for\n\n- Teachers\n- Parents\n\n## How it works\n\n1. Buy it.\n2. Download your PDF files.");
  });
  it("does not call a finished PDF editable", () => {
    expect(guessFormat("Tea Sign", "This design cannot be edited. No Canva account is needed.").format).toBe("PDF");
    expect(guessFormat("Allergy Form", "1 Editable Canva Template Access Link").editable).toBe(true);
  });
  it("saves drafts, and running the file twice adds nothing twice", async () => {
    await query("select 1");
    const [staff] = await query("select p.email from user_roles r join profiles p on p.id = r.user_id where r.role = 'owner' limit 1");
    await demoAuth.requestCode({ email: staff.email }); await demoAuth.verifyCode({ email: staff.email, code: (await peekDemoCodes()).find((c) => c.email === staff.email)!.code });
    const run = async () => (await importRows((await startImport("t.csv")).id, prow as ImportRow[])).map((r) => r.status);
    expect(await run()).toEqual(["imported", "imported", "skipped"]);
    expect(await run()).toEqual(["skipped", "skipped", "skipped"]);
    const got = await query("select p.status, v.price_minor, v.currency from products p join product_variants v on v.product_id = p.id where p.source->>'title' = 'Garage Sale Flyer Template'");
    expect(got).toEqual(Array(2).fill({ status: "draft", price_minor: 600, currency: "USD" }));
  });
});

describe("the admin", () => {
  beforeAll(async () => { await query("select 1"); });
  // The two MFA steps run before someone is let in, so they check the staff role themselves.
  it("checks a permission in every single action", () => {
    const src = readFileSync("src/app/admin-actions.ts", "utf8"), parts = src.split(/^export async function /m).slice(1);
    expect(parts.length).toBeGreaterThan(20);
    for (const p of parts) expect(/\brun\(|requireStaff\(|staff\(|roles\.length/.test(p), p.split("(")[0]).toBe(true);
  });
  it("adds up: net sales are gross minus discounts minus refunds", async () => {
    const p = await period({ range: "90" }), r = await report(p, true);
    expect(r.now.orders).toBeGreaterThan(5);
    expect(r.now.net).toBe(r.now.gross - r.now.discounts - r.now.refunds);
    expect(r.chart.reduce((a, x) => a + x.v, 0)).toBe(r.now.gross - r.now.discounts);
    expect((await report(p, false)).now.orders).toBe(0); // sample orders never appear among real ones
  });
  it("keeps private tables private at the database level", async () => {
    const [u] = await query("select user_id as id from orders where user_id is not null limit 1");
    for (const t of ["product_file_versions", "payment_events", "admin_audit_logs", "user_roles", "email_outbox"]) {
      const seen = await asUser(u.id, async (q) => (await q(`select * from ${t}`)).length).catch(() => 0);
      expect(seen, t).toBe(0);
    }
    const anon = (t: string) => tx(async (q: Sql) => { await q("set local role anon"); return (await q(`select * from ${t}`)).length; }).catch(() => 0);
    for (const t of ["orders", "order_items", "entitlements", "profiles", "carts", "payments", "discount_codes", "marketing_consents"]) expect(await anon(t), t).toBe(0);
  });
  it("has row level security switched on for every table", async () => {
    expect((await query("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and relkind = 'r' and not relrowsecurity")).map((r) => r.relname)).toEqual([]);
  });
});
