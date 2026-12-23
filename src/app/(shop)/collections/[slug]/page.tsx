import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Crumbs, PageHead } from "@/components/shop/crumbs";
import { isFiltered, Listing, type Search } from "@/components/shop/listing";
import { Picture } from "@/components/shop/product-image";
import { findRedirect, getCollections, listProducts } from "@/server/catalog";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Search> };
export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { slug } = await params, k = (await getCollections()).find((x) => x.slug === slug);
  return k ? { title: k.seoTitle ?? k.name, description: k.seoDescription ?? (k.description || k.tagline), alternates: { canonical: `/collections/${k.slug}` }, robots: isFiltered(await searchParams) ? { index: false, follow: true } : undefined } : { title: "Page not found" };
}
export default async function Collection({ params, searchParams }: P) {
  const { slug } = await params, c = (await getCollections()).find((x) => x.slug === slug);
  if (!c) { const to = await findRedirect(`/collections/${slug}`); if (to) permanentRedirect(to); notFound(); }
  const top = (await listProducts({ collection: slug, perPage: 2 })).items;
  return (
    <>
      <PageHead title={c.name} text={c.description || c.tagline} tint={c.tint} sticker={<div aria-hidden="true" className="relative -my-16 h-72 w-80">{top.map((p, i) => { const im = p.images[1] ?? p.images[0]; return im && <span key={p.id} className="sheet absolute block w-44" style={{ rotate: `${i ? 7 : -7}deg`, left: i ? "44%" : 0, top: i ? 24 : 48 }}><Picture image={im} alt="" sizes="176px" priority className="h-auto w-full rounded-[3px]" /></span>; })}</div>}><Crumbs trail={[["Shop", "/shop"], [c.name, `/collections/${c.slug}`]]} /></PageHead>
      <div className="wrap pt-7"><Listing search={await searchParams} base={{ collection: slug }} path={`/collections/${slug}`} listName={c.name} /></div>
    </>
  );
}
