import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Crumbs, PageHead } from "@/components/shop/crumbs";
import { isFiltered, Listing, type Search } from "@/components/shop/listing";
import { Sticker } from "@/components/ui/sticker";
import { findRedirect, getCategories } from "@/server/catalog";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Search> };
const find = async (slug: string) => (await getCategories()).find((c) => c.slug === slug);
export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const c = await find((await params).slug);
  if (!c) return { title: "Page not found" };
  return { title: c.seoTitle ?? `${c.name} printables`, description: c.seoDescription ?? c.description, alternates: { canonical: `/categories/${c.slug}` }, robots: isFiltered(await searchParams) || !c.count ? { index: false, follow: true } : undefined };
}
export default async function Category({ params, searchParams }: P) {
  const { slug } = await params, all = await getCategories(), c = all.find((x) => x.slug === slug);
  if (!c) { const to = await findRedirect(`/categories/${slug}`); if (to) permanentRedirect(to); notFound(); }
  const parent = all.find((x) => x.id === c.parentId), kids = all.filter((x) => x.parentId === (parent?.id ?? c.id) && x.count);
  return (
    <>
      <PageHead title={c.name} text={c.description} sticker={<Sticker name={c.sticker ?? "sun"} size={150} tilt={7} eager />}><Crumbs trail={[["Shop", "/shop"], ...(parent ? [[parent.name, `/categories/${parent.slug}`] as [string, string]] : []), [c.name, `/categories/${c.slug}`]]} /></PageHead>
      <div className="wrap pt-6">
        {kids.length > 1 && <nav aria-label="Within this category" className="scrollbar-none -mx-4 mb-6 flex gap-x-6 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:flex-wrap sm:px-0">{[parent ?? c, ...kids].map((k, i) => <Link key={k.id} href={`/categories/${k.slug}`} aria-current={k.slug === slug ? "page" : undefined} className="inline-flex min-h-12 shrink-0 items-center border-b-[3px] border-transparent font-semibold text-muted hover:text-ink aria-[current]:border-coral aria-[current]:text-ink">{i === 0 ? "Everything" : k.name}</Link>)}</nav>}
        <Listing search={await searchParams} base={{ category: slug }} hide={["category"]} path={`/categories/${slug}`} listName={c.name} />
      </div>
    </>
  );
}
