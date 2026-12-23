import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { savePage } from "@/app/admin-actions";
import { ActionForm, Check, Field, Op } from "@/components/admin/form";
import { Head } from "@/components/admin/ui";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
export const metadata: Metadata = { title: "Page" };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await requireStaff("content");
  const { slug } = await params, isNew = slug === "new", [p] = isNew ? [] : await query("select * from content_pages where slug = $1", [slug]);
  if (!isNew && !p) notFound();
  const article = isNew || p.kind === "article";
  return <><p className="mb-2"><Link href="/admin/pages" className="link text-[.9375rem]">All pages</Link></p><Head title={p?.title ?? "New guide"}>{p?.is_published && <Link href={article ? `/guides/${slug}` : `/${slug}`} target="_blank" className="btn btn-outline btn-sm">See it live</Link>}</Head>
    <ActionForm key={slug} action={savePage} className="grid max-w-3xl gap-5" save="Save page" extra={p && article && <Op action={savePage} fields={{ old: slug, op: "delete" }} className="btn btn-danger btn-sm" confirm={`Delete "${p.title}"?`}>Delete</Op>}>
      {p && <input type="hidden" name="old" value={slug} />}<input type="hidden" name="kind" value={article ? "article" : "page"} />
      <Field label="Title" name="title" required defaultValue={p?.title} maxLength={140} />{article && <Field label="Web address" name="slug" defaultValue={p?.slug} hint="Empty makes one from the title." />}<Field label="Short intro" name="excerpt" defaultValue={p?.excerpt} maxLength={300} />
      <Field label="Text" name="body" area rows={22} defaultValue={p?.body} hint="## makes a heading, - a list, 1. a numbered list, **two stars** bold, and [words](/shop) a link." />
      <Check name="published" label="Show on the site" defaultChecked={p?.is_published ?? true} /><Check name="needsReview" label="Still a draft that someone should check" hint="Untick once a qualified person has read it." defaultChecked={p?.needs_review ?? false} />
      <Field label="Search title" name="seoTitle" defaultValue={p?.seo_title ?? ""} maxLength={120} /><Field label="Search description" name="seoDescription" area rows={2} defaultValue={p?.seo_description ?? ""} maxLength={320} />
    </ActionForm></>;
}
