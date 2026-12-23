import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/shop/product-page";
import { ProductCard } from "@/components/shop/product-card";
import { can, getUser } from "@/server/auth";
import { previewProduct } from "@/server/catalog";
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };
export default async function Preview({ params }: { params: Promise<{ slug: string }> }) {
  const u = await getUser(), { slug } = await params;
  if (!u || !can(u, "catalog")) notFound();
  const p = await previewProduct(slug);
  if (!p) return <div className="wrap py-16"><h1 className="t-h2">Nothing to preview yet</h1><p className="mt-3">Set a price and save the product first.</p></div>;
  return <><div className="bg-butter"><div className="wrap py-3 font-semibold text-ink">Preview. Only you can see this page.</div></div><ProductView slug={slug} kind={p.kind} preview /><section className="wrap mt-20 border-t border-line pt-8"><h2 className="t-h3">On a product card</h2><div className="mt-5 flex flex-wrap items-end gap-8"><div className="w-80"><ProductCard p={p} /></div><div className="w-44"><ProductCard p={p} /></div></div></section></>;
}
