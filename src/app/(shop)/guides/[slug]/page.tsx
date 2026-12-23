import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/shop/crumbs";
import { JsonLd } from "@/components/shop/json-ld";
import { Markdown } from "@/components/ui/markdown";
import { formatDate } from "@/lib/util";
import { getPages, getSettings } from "@/server/catalog";
type P = { params: Promise<{ slug: string }> };
const find = async (s: string) => (await getPages()).find((p) => p.slug === s && p.kind === "article");
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await find((await params).slug); return p ? { title: p.seoTitle ?? p.title, description: p.seoDescription ?? p.excerpt, alternates: { canonical: `/guides/${p.slug}` }, openGraph: { type: "article", publishedTime: p.publishedAt } } : { title: "Page not found" }; }
export default async function Guide({ params }: P) {
  const p = await find((await params).slug);
  if (!p) notFound();
  const { store } = await getSettings();
  return <article className="wrap max-w-3xl pt-8 lg:pt-12"><Crumbs trail={[["Printing guides", "/guides"], [p.title, `/guides/${p.slug}`]]} /><h1 className="t-h1 mt-3">{p.title}</h1><p className="mt-3 text-muted">{formatDate(p.publishedAt)}</p><Markdown text={p.body} className="prose-studio mt-8 text-[1.0625rem] leading-relaxed" /><JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: p.title, datePublished: p.publishedAt, dateModified: p.updatedAt, author: { "@type": "Organization", name: store.name } }} /></article>;
}
