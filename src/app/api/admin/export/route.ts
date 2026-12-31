import { audit, requireStaff, type Permission } from "@/server/auth";
import { query } from "@/server/db";
import { minorFactor } from "@/lib/money";
const WHAT: Record<string, [Permission, string]> = {
  products: ["catalog", `select p.sku, p.name, p.slug as address, p.kind, p.status, c.name as category, v.price_minor as price, v.sale_price_minor as sale_price, v.currency, (v.local_prices->>'USD')::int as price_usd, (v.local_prices->>'SGD')::int as price_sgd, (v.local_prices->>'MYR')::int as price_myr, (v.local_prices->>'EUR')::int as price_eur, p.format, p.page_count as pages, array_to_string(p.tags, ', ') as tags, p.source->>'title' as original_title, p.created_at from products p left join categories c on c.id = p.primary_category_id left join product_variants v on v.product_id = p.id and v.license_type = 'personal' order by p.name`],
  orders: ["analytics", `select number, status, created_at, paid_at, email, currency, subtotal_minor as subtotal, discount_minor as discount, tax_minor as tax, total_minor as total, refunded_minor as refunded, fx_rate as rate_to_store_currency, is_test as test_order, (select string_agg(product_name, '; ') from order_items where order_id = o.id) as items from orders o order by created_at desc`],
  customers: ["customers.export", `select p.first_name, p.email, p.created_at as joined, (select count(*) from orders o where o.user_id = p.id and o.paid_at is not null) as orders, (select round(coalesce(sum((total_minor - refunded_minor) / fx_rate), 0)) from orders o where o.user_id = p.id and o.paid_at is not null) as spent, coalesce((select status from marketing_consents m where lower(m.email) = lower(p.email)), 'no consent') as marketing from profiles p where p.deletion_requested_at is null order by p.created_at desc`],
  subscribers: ["customers.export", `select email, source, consented_at, consent_text from marketing_consents where status = 'subscribed' order by consented_at desc`],
};
const MONEY = new Set(["price", "sale_price", "subtotal", "discount", "tax", "total", "refunded", "spent", "price_usd", "price_sgd", "price_myr", "price_eur"]);
/** A leading = + - @ would run as a formula in a spreadsheet, so it is defused. */
const cell = (v: unknown) => { let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v).trim(); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export async function GET(req: Request) {
  const what = new URL(req.url).searchParams.get("what") ?? "", w = WHAT[what];
  if (!w) return new Response("Not found", { status: 404 });
  const u = await requireStaff(w[0]), rows = await query(w[1]);
  await audit(u, "export", what, null, `${rows.length} rows`);
  const keys = Object.keys(rows[0] ?? { empty: "" });
  const csv = [keys.join(","), ...rows.map((r) => keys.map((k) => cell(MONEY.has(k) && r[k] != null ? (Number(r[k]) / minorFactor(String(r.currency ?? "USD").trim())).toFixed(2) : r[k])).join(","))].join("\r\n");
  return new Response("\uFEFF" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${what}-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "private, no-store" } });
}
