import type { Metadata } from "next";
import Link from "next/link";
import { HomeSections, type HomeRow } from "@/components/admin/home-sections";
import { Head } from "@/components/admin/ui";
import { pickList } from "@/server/admin/products";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Homepage" };
export default async function Homepage() {
  await requireStaff("content");
  const rows = (await query("select key, is_visible as visible, content from homepage_sections order by position")) as unknown as HomeRow[], pair = async (sql: string) => (await query(sql)).map((r) => [r.slug, r.name] as [string, string]);
  return <><Head title="Homepage" text="Change the words, pick what shows, and move sections up or down. Changes are live when you save."><Link href="/" target="_blank" className="btn btn-outline btn-sm">See the homepage</Link></Head><HomeSections key={rows.map((r) => r.key).join()} rows={rows} categories={await pair("select slug, name from categories where parent_id is null and is_visible order by position")} collections={await pair("select slug, name from collections where is_published order by position")} products={(await pickList()).filter((p) => p.status === "published")} /></>;
}
