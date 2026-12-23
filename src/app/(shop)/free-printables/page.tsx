import type { Metadata } from "next";
import { Crumbs, PageHead } from "@/components/shop/crumbs";
import { ProductGrid } from "@/components/shop/product-card";
import { Sticker } from "@/components/ui/sticker";
import { listProducts } from "@/server/catalog";
export const metadata: Metadata = { title: "Free printables", description: "Free printable worksheets, games and cards from Suzie Pixel Studio. Make an account, download and print.", alternates: { canonical: "/free-printables" } };
export default async function Free() {
  const { items } = await listProducts({ free: true, perPage: 48 });
  return <><PageHead title="Free printables" text="A little something, on us. Claim one with a free account and it stays in your downloads." tint="#DDF3E5" sticker={<Sticker name="gift" size={150} tilt={8} eager />}><Crumbs trail={[["Free printables", "/free-printables"]]} /></PageHead><div className="wrap pt-10">{items.length ? <ProductGrid items={items} className="lg:grid-cols-4" priorityCount={3} heading="h2" /> : <p>New freebies are at the printer. Check back soon.</p>}</div></>;
}
