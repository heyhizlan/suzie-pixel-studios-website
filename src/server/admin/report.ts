import "server-only";
import { query, type Row } from "../db";
import { payMode } from "../payments/stripe";
import { zone } from "./core";

export const RANGES: Record<string, string> = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days", month: "This month", year: "This year", custom: "Custom" };
const DAY = 86400e3, iso = (t: number) => new Date(t).toISOString().slice(0, 10), at = (d: string) => Date.parse(`${d}T00:00:00Z`);
/** Whole days in the store's time zone, plus the same number of days just before. */
export async function period(s: { range?: string; from?: string; to?: string }) {
  const tz = await zone(), today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date()), ok = (d?: string) => !!d && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(at(d));
  let from = iso(at(today) - 29 * DAY), to = today, key = s.range && s.range in RANGES ? s.range : "30";
  if (key === "month") from = `${today.slice(0, 7)}-01`; else if (key === "year") from = `${today.slice(0, 4)}-01-01`; else if (/^\d+$/.test(key)) from = iso(at(today) - (Number(key) - 1) * DAY);
  else if (ok(s.from) && ok(s.to) && s.from! <= s.to! && at(s.to!) - at(s.from!) < 800 * DAY) { from = s.from!; to = s.to!; } else key = "30";
  const days = Math.round((at(to) - at(from)) / DAY) + 1;
  return { tz, key, from, to, days, prevFrom: iso(at(from) - days * DAY), prevTo: iso(at(from) - DAY) };
}
export type Period = Awaited<ReturnType<typeof period>>;
/** Real orders by default. Test orders are only ever shown on request, or while the shop has no live payments. */
export async function testMode(ask?: string) {
  return ask === "test" ? true : ask === "live" ? false : (await payMode()) !== "live";
}
const IN = (c: string) => `(${c} at time zone $1)::date between $2::date and $3::date`;

// Orders can be in several currencies. Each one is brought back to the store's currency with the rate of its own day.
async function sums(tz: string, a: string, b: string, test: boolean) {
  const [o] = await query(`select round(coalesce(sum(subtotal_minor / fx_rate), 0))::float8 as gross, round(coalesce(sum(discount_minor / fx_rate), 0))::float8 as discounts, round(coalesce(sum(tax_minor / fx_rate), 0))::float8 as tax, round(coalesce(sum(total_minor / fx_rate), 0))::float8 as total, count(*)::int as orders,
      count(*) filter (where refunded_minor > 0)::int as refunded_orders, count(distinct coalesce(user_id::text, email))::int as customers,
      count(distinct coalesce(user_id::text, email)) filter (where not exists (select 1 from orders x where x.paid_at < o.paid_at and x.is_test = o.is_test and lower(x.email) = lower(o.email)))::int as new_customers
    from orders o where o.paid_at is not null and o.total_minor > 0 and o.is_test = $4 and ${IN("o.paid_at")}`, [tz, a, b, test]);
  // Refunds count on the day they happen, not on the day of the original sale.
  const [r] = await query(`select round(coalesce(sum(r.amount_minor / o.fx_rate), 0))::float8 as refunds from refunds r join orders o on o.id = r.order_id where r.status = 'succeeded' and o.is_test = $4 and ${IN("r.created_at")}`, [tz, a, b, test]);
  const [c] = await query(`select count(*)::int as started, count(*) filter (where paid_at is null and created_at < now() - interval '1 hour')::int as abandoned from orders where total_minor > 0 and is_test = $4 and ${IN("created_at")}`, [tz, a, b, test]);
  const [d] = await query(`select count(*)::int as downloads from download_logs where outcome = 'started' and ${IN("created_at")}`, [tz, a, b]);
  const ev = Object.fromEntries((await query(`select name, count(distinct visitor_day)::int as n from analytics_events where ${IN("created_at")} group by 1`, [tz, a, b])).map((x) => [x.name, x.n])) as Record<string, number>;
  return { gross: o.gross as number, discounts: o.discounts as number, tax: o.tax as number, refunds: r.refunds as number, net: (o.gross - o.discounts - r.refunds) as number, orders: o.orders as number, refundedOrders: o.refunded_orders as number, customers: o.customers as number, newCustomers: o.new_customers as number,
    aov: o.orders ? (o.gross - o.discounts) / o.orders : null, started: c.started as number, abandoned: c.abandoned as number, downloads: d.downloads as number, events: ev };
}
export type Sums = Awaited<ReturnType<typeof sums>>;
export async function report(p: Period, test: boolean) {
  const [now, before] = [await sums(p.tz, p.from, p.to, test), await sums(p.tz, p.prevFrom, p.prevTo, test)], args = [p.tz, p.from, p.to, test];
  const step = p.days > 92 ? 7 : 1, n = Math.ceil(p.days / step);
  const series = async (a: string, b: string) => {
    const rows = await query(`select ((paid_at at time zone $1)::date - $2::date) / ${step} as i, round(sum((subtotal_minor - discount_minor) / fx_rate))::float8 as v, count(*)::int as c from orders where paid_at is not null and is_test = $4 and ${IN("paid_at")} group by 1`, [p.tz, a, b, test]);
    const out = Array.from({ length: n }, () => ({ v: 0, c: 0 }));
    rows.forEach((r) => { if (out[r.i]) out[r.i] = { v: r.v, c: r.c }; });
    return out;
  };
  const [cur, prev] = [await series(p.from, p.to), await series(p.prevFrom, p.prevTo)];
  const chart = cur.map((x, i) => ({ date: iso(at(p.from) + i * step * DAY), prevDate: iso(at(p.prevFrom) + i * step * DAY), v: x.v, c: x.c, prev: prev[i].v }));
  const products = await query(`with s as (select oi.product_id, max(oi.product_name) as name, count(*)::int as sold, round(sum(oi.total_minor / o.fx_rate))::float8 as revenue from order_items oi join orders o on o.id = oi.order_id where o.paid_at is not null and o.is_test = $4 and oi.unit_price_minor > 0 and ${IN("o.paid_at")} group by 1),
      e as (select product_id, count(distinct visitor_day) filter (where name = 'view_item')::int as views, count(distinct visitor_day) filter (where name = 'add_to_cart')::int as adds from analytics_events where product_id is not null and ${IN("created_at")} group by 1),
      d as (select product_id, count(*)::int as downloads from download_logs where outcome = 'started' and ${IN("created_at")} group by 1)
    select p.id, coalesce(p.name, s.name) as name, coalesce(s.sold, 0) as sold, coalesce(s.revenue, 0) as revenue, e.views, e.adds, coalesce(d.downloads, 0) as downloads from products p left join s on s.product_id = p.id left join e on e.product_id = p.id left join d on d.product_id = p.id
    where s.sold > 0 or e.views > 0 or d.downloads > 0 order by revenue desc, sold desc, e.views desc nulls last limit 50`, args);
  const cats = await query(`select coalesce(k.name, c.name, 'No category') as label, round(sum(oi.total_minor / o.fx_rate))::float8 as value from order_items oi join orders o on o.id = oi.order_id left join products p on p.id = oi.product_id left join categories c on c.id = p.primary_category_id left join categories k on k.id = c.parent_id
    where o.paid_at is not null and o.is_test = $4 and ${IN("o.paid_at")} group by 1 having sum(oi.total_minor) > 0 order by 2 desc`, args);
  const discounts = await query(`select coalesce(d.code, d.description, 'Automatic') as label, count(*)::int as uses, round(sum(r.amount_minor / o.fx_rate))::float8 as value from discount_redemptions r join discount_codes d on d.id = r.discount_id join orders o on o.id = r.order_id where o.is_test = $4 and ${IN("r.created_at")} group by 1 order by 2 desc`, args);
  const sources = await query(`select coalesce(source, 'Direct') as label, count(distinct visitor_day)::int as value from analytics_events where name = 'visit' and ${IN("created_at")} group by 1 order by 2 desc`, args.slice(0, 3));
  const settled = await query(`select settled_currency as currency, sum(settled_gross_minor)::float8 as gross, sum(settled_fee_minor)::float8 as fees, sum(settled_net_minor)::float8 as net, count(*)::int as n from payments p join orders o on o.id = p.order_id where p.settled_net_minor is not null and o.is_test = $4 and ${IN("o.paid_at")} group by 1`, args);
  const tracking = (await query("select min(created_at) as since from analytics_events"))[0].since as string | null;
  return { now, before, chart, step, products, cats, discounts, sources, settled, tracking };
}

export async function todo(): Promise<{ n: number; text: string; href: string }[]> {
  const [r] = await query<Row>(`select (select count(*)::int from products where status = 'draft') as drafts, (select count(*)::int from reviews where status = 'pending') as reviews, (select count(*)::int from orders where needs_review or status = 'disputed') as orders,
    (select count(*)::int from product_file_versions v join product_files f on f.id = v.product_file_id join products p on p.id = f.product_id and p.status <> 'archived' where v.is_current and v.status in ('missing', 'error')) as broken,
    (select count(*)::int from products p where p.status = 'published' and p.kind = 'single' and not exists (select 1 from product_files f join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = p.id)) as nofile,
    (select count(*)::int from email_outbox where status = 'failed') as emails, (select count(*)::int from payment_events where status = 'failed') as events, (select count(*)::int from profiles where deletion_requested_at is not null) as deletions,
    (select count(distinct product_id)::int from product_images where needs_replacement) as images, (select count(*)::int from content_pages where needs_review and is_published) as pages`);
  return ([[r.broken, "files that customers cannot download", "/admin/files?status=problem"], [r.nofile, "published printables without a file", "/admin/products?flag=no-file&status=published"], [r.events, "payment messages that failed", "/admin/settings#health"], [r.orders, "orders that need a look", "/admin/orders?status=attention"], [r.emails, "emails that did not send", "/admin/settings#health"], [r.deletions, "account deletion requests", "/admin/customers?segment=deletion"],
    [r.reviews, "reviews waiting for you", "/admin/reviews"], [r.images, "printables with a picture to check or replace", "/admin/products?flag=check-image"], [r.pages, "legal drafts to have checked", "/admin/pages"], [r.drafts, "drafts to finish", "/admin/products?status=draft"]] as [number, string, string][]).filter(([n]) => n > 0).map(([n, text, href]) => ({ n, text, href }));
}
