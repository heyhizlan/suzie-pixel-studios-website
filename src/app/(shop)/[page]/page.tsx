import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/shop/crumbs";
import { JsonLd } from "@/components/shop/json-ld";
import { Markdown } from "@/components/ui/markdown";
import { Sticker } from "@/components/ui/sticker";
import { getPages } from "@/server/catalog";
type P = { params: Promise<{ page: string }> };
const ART: Record<string, string> = { about: "printer", faq: "magnifier", licensing: "certificate", refunds: "envelope", privacy: "bear", terms: "worksheet" };
const find = async (s: string) => (await getPages()).find((p) => p.slug === s && p.kind === "page");
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await find((await params).page); return p ? { title: p.seoTitle ?? p.title, description: p.seoDescription ?? p.excerpt, alternates: { canonical: `/${p.slug}` } } : { title: "Page not found" }; }
export default async function ContentPage({ params }: P) {
  const p = await find((await params).page);
  if (!p) notFound();
  const qa = p.slug === "faq" ? p.body.split(/\n(?=## )/).filter((b) => b.startsWith("## ")).map((b) => { const [q, ...a] = b.split("\n"); return { q: q.slice(3), a: a.join("\n").replace(/[*\[\]]|\(\/[^)]*\)/g, "").trim() }; }) : [];
  return <article className="wrap pt-8 lg:pt-12"><Crumbs trail={[[p.title, `/${p.slug}`]]} />{qa.length > 0 && <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) }} />}<div className="mt-4 grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_minmax(0,42rem)_1fr]"><header className="lg:sticky lg:top-28 lg:self-start"><h1 className="t-h1">{p.title}</h1><p className="mt-3 max-w-sm text-muted">{p.excerpt}</p></header><div><Markdown text={p.body} className="prose-studio text-[1.0625rem] leading-relaxed [&>h2:first-child]:mt-0" /><p className="mt-12 border-t border-line pt-5">Still wondering about something? <Link href="/contact" className="link">Send a note</Link>.</p></div><div className="hidden justify-self-end lg:block"><Sticker name={ART[p.slug] ?? "sun"} size={150} tilt={8} eager /></div></div></article>;
}
