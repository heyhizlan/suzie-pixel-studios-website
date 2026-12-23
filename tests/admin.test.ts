import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { guessMapping, parseCsv, shortTitle, toRows } from "@/lib/etsy-csv";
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
  const rows = toRows(body, map, ["food-signs", "daily-routines"], { titles: [], skus: ["b-1"] }, "USD");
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
    expect(rows[1].warnings.join()).toContain("MYR");
    expect(rows[3].errors).toContain("No title"); expect(rows[4].errors).toContain("Price is not a number");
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
