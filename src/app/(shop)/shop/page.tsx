import type { Metadata } from "next";
import { Crumbs } from "@/components/shop/crumbs";
import { isFiltered, Listing, parse, type Search } from "@/components/shop/listing";
type P = { searchParams: Promise<Search> };
export async function generateMetadata({ searchParams }: P): Promise<Metadata> {
  const s = await searchParams, page = Number(parse(s).page[0]) || 1;
  return { title: "Shop all printables", description: "Browse every printable: classroom resources, teacher appreciation signs, routine charts, event flyers and planners.", alternates: { canonical: page > 1 && !isFiltered(s) ? `/shop?page=${page}` : "/shop" }, robots: isFiltered(s) ? { index: false, follow: true } : undefined };
}
export default async function Shop({ searchParams }: P) {
  const s = await searchParams, q = parse(s).q[0];
  return <div className="wrap pt-3 sm:pt-6 lg:pt-9"><Crumbs trail={[["Shop", "/shop"]]} /><h1 className="t-h1 mb-3 mt-1.5 sm:mb-6 sm:mt-3 lg:mb-9">{q ? <>Results for &ldquo;{q}&rdquo;</> : "All printables"}</h1><Listing search={s} path="/shop" listName={q ? "Search" : "Shop"} /></div>;
}
