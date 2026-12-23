import type { Metadata } from "next";
import Link from "next/link";
import { dates } from "@/server/admin/core";
import { Head, Scroll, Section } from "@/components/admin/ui";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Pages and guides" };
export default async function Pages() {
  const formatDate = await dates();
  await requireStaff("content");
  const rows = await query("select * from content_pages order by title"), list = (k: string) => <Scroll><table className="tbl min-w-[32rem]"><thead><tr><th>Page</th><th>Showing</th><th>Changed</th></tr></thead><tbody>{rows.filter((r) => r.kind === k).map((r) => <tr key={r.slug}><td><Link href={`/admin/pages/${r.slug}`} className="font-semibold text-ink hover:text-cobalt">{r.title}</Link>{r.needs_review && <span className="block text-sm text-brick">Draft text. Have it checked before launch.</span>}</td><td>{r.is_published ? "Yes" : "No"}</td><td className="whitespace-nowrap text-muted">{formatDate(r.updated_at)}</td></tr>)}</tbody></table></Scroll>;
  return <><Head title="Pages and guides" text="Help pages, policies and the articles that bring people in from search."><Link href="/admin/pages/new" className="btn btn-primary btn-sm">Write a guide</Link></Head><Section title="Guides" className="mt-0">{list("article")}</Section><Section title="Pages" text="The policies are starting points, not legal advice. Have someone qualified read them before you open.">{list("page")}</Section></>;
}
