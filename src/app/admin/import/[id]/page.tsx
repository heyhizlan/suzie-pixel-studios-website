import type { Metadata } from "next";
import Link from "next/link";
import { dates } from "@/server/admin/core";
import { notFound } from "next/navigation";
import { PictureImport } from "@/components/admin/importer";
import { Head, Scroll } from "@/components/admin/ui";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Import" };
export default async function Batch({ params }: { params: Promise<{ id: string }> }) {
  const formatDate = await dates();
  await requireStaff("catalog");
  const { id } = await params, [b] = /^[0-9a-f-]{36}$/.test(id) ? await query("select * from import_batches where id = $1", [id]) : [];
  if (!b) notFound();
  const rows = await query("select r.*, p.name from import_rows r left join products p on p.id = r.product_id where batch_id = $1 order by (r.status = 'failed') desc, row_number", [id]);
  return <><p className="mb-2"><Link href="/admin/import" className="link text-[.9375rem]">All imports</Link></p><Head title={b.file_name} text={`Imported ${formatDate(b.created_at, true)}`} />
    <PictureImport rows={rows.filter((r) => r.product_id && r.image_urls.length).map((r) => ({ id: r.id, title: r.name ?? r.title, productId: r.product_id, images: r.image_urls.length, done: r.images_done, error: r.image_error, urls: r.image_urls }))} />
    <Scroll><table className="tbl mt-8 min-w-[40rem]"><thead><tr><th className="num">Row</th><th>Product</th><th>Result</th><th className="num">Pictures</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="num !pr-5">{r.row_number}</td><td>{r.product_id ? <Link className="font-semibold text-ink hover:text-cobalt" href={`/admin/products/${r.product_id}`}>{r.name}</Link> : <strong>{r.title || "No title"}</strong>}<span className="line-clamp-1 text-sm text-muted">{r.title}</span></td><td className={r.status === "failed" ? "text-brick" : ""}>{r.message}</td><td className="num">{r.images_done} of {r.image_urls.length}{r.image_error && <span className="block max-w-56 whitespace-normal text-sm text-brick">{r.image_error}</span>}</td></tr>)}</tbody></table></Scroll></>;
}
