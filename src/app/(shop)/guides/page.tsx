import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/shop/crumbs";
import { getPages } from "@/server/catalog";
import { formatDate } from "@/lib/util";
export async function generateMetadata(): Promise<Metadata> { const any = (await getPages()).some((p) => p.kind === "article"); return { title: "Printing guides", description: "Short guides to printing, cutting and using printables.", alternates: { canonical: "/guides" }, robots: any ? undefined : { index: false } }; }
export default async function Guides() {
  const list = (await getPages()).filter((p) => p.kind === "article");
  return <div className="wrap pt-8 lg:pt-12"><Crumbs trail={[["Printing guides", "/guides"]]} /><h1 className="t-h1 mt-3">Printing guides</h1>{list.length ? <ul className="mt-8 grid gap-x-12 gap-y-9 md:grid-cols-2">{list.map((p) => <li key={p.slug}><h2 className="t-h3"><Link href={`/guides/${p.slug}`} className="hover:text-cobalt">{p.title}</Link></h2><p className="mt-2 max-w-prose">{p.excerpt}</p><p className="mt-1 text-sm text-muted">{formatDate(p.publishedAt)}</p></li>)}</ul> : <p className="mt-4 text-lg">The first guides are being written. Until then, <Link className="link" href="/faq">common questions</Link> covers printing basics.</p>}</div>;
}
