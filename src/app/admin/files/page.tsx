import type { Metadata } from "next";
import Link from "next/link";
import { dates } from "@/server/admin/core";
import { checkFiles, fileOp } from "@/app/admin-actions";
import { Op } from "@/components/admin/form";
import { Empty, FILE_STATUS, Head, Pager, PROVIDERS, Scroll, SearchBox, StatusTag, Tabs, type Q } from "@/components/admin/ui";
import { can, requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { plural } from "@/lib/util";
export const metadata: Metadata = { title: "Digital files" };
const W: Record<string, string> = { "": "true", problem: "v.status in ('missing', 'error')", unchecked: "v.status = 'unchecked'", ok: "v.status = 'ok'" };
const size = (n: number | null) => (n == null ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
export default async function FilesPage({ searchParams }: { searchParams: Promise<Q> }) {
  const formatDate = await dates();
  const u = await requireStaff("files"), s = await searchParams, q: Q = { q: s.q?.trim(), status: s.status && s.status in W ? s.status : undefined }, page = Math.max(1, Number(s.page) || 1), per = 50, p: unknown[] = [];
  let w = W[q.status ?? ""];
  if (q.q) { p.push(`%${q.q.replace(/[\\%_]/g, "\\$&")}%`); w += " and (p.name ilike $1 or f.label ilike $1 or v.file_name ilike $1)"; }
  const from = `from product_file_versions v join product_files f on f.id = v.product_file_id join products p on p.id = f.product_id and p.status <> 'archived' where v.is_current and ${w}`, total = (await query(`select count(*)::int as n ${from}`, p))[0].n as number;
  const rows = await query(`select v.*, f.label, p.id as pid, p.name, (select count(*)::int from download_logs d where d.product_file_id = f.id and d.outcome = 'started') as downloads ${from} order by (v.status in ('missing', 'error')) desc, p.name limit ${per} offset ${(page - 1) * per}`, p);
  const none = await query("select p.id, p.name from products p where p.kind = 'single' and p.status = 'published' and not exists (select 1 from product_files f join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = p.id) order by name");
  return <><Head title="Digital files" text="Every file customers can download. Add or replace one from its product page."><Op action={checkFiles} className="btn btn-primary btn-sm">Check the next 25</Op></Head>
    {none.length > 0 && <div className="mb-6 rounded-lg bg-[#fff3c9] px-4 py-3"><p className="font-semibold text-ink">{plural(none.length, "printable")} in the shop without a file</p><ul>{none.map((n) => <li key={n.id}><Link className="link" href={`/admin/products/${n.id}`}>{n.name}</Link></li>)}</ul></div>}
    <Tabs base="/admin/files" q={q} param="status" tabs={[["", "All"], ["problem", "With a problem"], ["unchecked", "Not checked"], ["ok", "Working"]]} /><SearchBox base="/admin/files" q={q} placeholder="Product or file name" />
    {rows.length ? <Scroll><table className="tbl min-w-[50rem]"><thead><tr><th>Product</th><th>File</th><th>Stored in</th><th>Status</th><th className="num">Downloads</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{can(u, "catalog") ? <Link className="font-semibold text-ink hover:text-cobalt" href={`/admin/products/${r.pid}`}>{r.name}</Link> : r.name}</td><td>{r.label}<span className="block text-sm text-muted">Version {r.version}{r.size_bytes ? `, ${size(r.size_bytes)}` : ""}</span></td><td>{PROVIDERS[r.provider]}</td><td><StatusTag status={r.status} map={FILE_STATUS} />{["missing", "error"].includes(r.status) ? <span className="mt-1 block max-w-64 text-sm text-brick">{r.status_message}</span> : r.checked_at && <span className="block text-sm text-muted">{formatDate(r.checked_at)}</span>}</td><td className="num">{r.downloads}</td><td className="num"><Op action={fileOp} fields={{ id: r.id, op: "check" }} quiet>Check</Op></td></tr>)}</tbody></table></Scroll> : <Empty>{q.status === "problem" ? "No problems found." : "No files here."}</Empty>}
    <Pager base="/admin/files" q={q} page={page} pages={Math.ceil(total / per)} /></>;
}
