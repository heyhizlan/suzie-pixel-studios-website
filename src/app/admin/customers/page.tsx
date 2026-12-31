import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Head, Pager, Scroll, SearchBox, Tabs, type Q } from "@/components/admin/ui";
import { can, requireStaff } from "@/server/auth";
import { currency, dates } from "@/server/admin/core";
import { query } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { plural } from "@/lib/util";
export const metadata: Metadata = { title: "Customers" };
const SEG: Record<string, string> = { "": "true", buyers: "x.orders > 0", repeat: "x.orders > 1", free: "x.orders = 0 and x.owned > 0", quiet: "x.orders > 0 and x.last < now() - interval '180 days'", subscribed: "x.marketing", deletion: "x.deletion_requested_at is not null" };
export default async function Customers({ searchParams }: { searchParams: Promise<Q> }) {
  const formatDate = await dates();
  const u = await requireStaff("customers"), s = await searchParams, q: Q = { q: s.q?.trim(), segment: s.segment && s.segment in SEG ? s.segment : undefined }, page = Math.max(1, Number(s.page) || 1), per = 40, cur = await currency(), p: unknown[] = [];
  let w = SEG[q.segment ?? ""];
  if (q.q) { p.push(`%${q.q.replace(/[\\%_]/g, "\\$&")}%`); w += " and (x.email ilike $1 or x.first_name ilike $1)"; }
  const base = `from (select p.*, (select count(*)::int from orders o where o.user_id = p.id and o.paid_at is not null and o.total_minor > 0) as orders, (select round(coalesce(sum((total_minor - refunded_minor) / fx_rate), 0))::float8 from orders o where o.user_id = p.id and o.paid_at is not null) as spent, (select max(paid_at) from orders o where o.user_id = p.id and o.total_minor > 0) as last,
    (select count(*)::int from entitlements e where e.user_id = p.id and e.status = 'active') as owned, exists (select 1 from marketing_consents m where lower(m.email) = lower(p.email) and m.status = 'subscribed') as marketing, (select role from user_roles r where r.user_id = p.id limit 1) as role from profiles p) x where ${w}`;
  const total = (await query(`select count(*)::int as n ${base}`, p))[0].n as number, rows = await query(`select x.* ${base} order by x.spent desc, x.created_at desc limit ${per} offset ${(page - 1) * per}`, p), subs = (await query("select count(*)::int as n from marketing_consents where status = 'subscribed'"))[0].n as number;
  return (
    <><Head title="Customers" text={`${plural(total, "account")}. ${plural(subs, "person", "people")} said yes to emails.`}>{can(u, "customers.export") && <><a download href="/api/admin/export?what=customers" className="btn btn-outline btn-sm">Export customers</a><a download href="/api/admin/export?what=subscribers" className="btn btn-outline btn-sm">Export email list</a></>}</Head>
      {s.deleted && <p role="status" className="mb-6 rounded-lg bg-mint px-4 py-3 font-semibold text-ink">Account deleted. The order records stay for your bookkeeping.</p>}
      <Tabs base="/admin/customers" q={q} param="segment" tabs={[["", "Everyone"], ["buyers", "Bought something"], ["repeat", "Came back"], ["free", "Free printables only"], ["quiet", "Quiet for 6 months"], ["subscribed", "Said yes to emails"], ["deletion", "Asked to be deleted"]]} />
      <SearchBox base="/admin/customers" q={q} placeholder="Name or email" />
      {rows.length ? <Scroll><table className="tbl min-w-[42rem]"><thead><tr><th>Customer</th><th>Joined</th><th>Emails</th><th className="num">Orders</th><th className="num">Downloads owned</th><th className="num">Spent</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><Link href={`/admin/customers/${r.id}`} className="font-semibold text-ink hover:text-cobalt">{r.first_name || r.email}</Link><span className="block text-sm text-muted">{r.first_name && r.email}{r.role && ` (${r.role})`}</span></td><td className="whitespace-nowrap">{formatDate(r.created_at)}</td><td>{r.marketing ? "Yes" : "No"}</td><td className="num">{r.orders}</td><td className="num">{r.owned}</td><td className="num">{formatMoney(r.spent, cur)}</td></tr>)}</tbody></table></Scroll> : <Empty>Nobody here yet.</Empty>}
      <Pager base="/admin/customers" q={q} page={page} pages={Math.ceil(total / per)} /></>
  );
}
