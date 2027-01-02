import type { Metadata } from "next";
import { Crumbs, PageHead } from "@/components/shop/crumbs";
import { MysteryFreebie } from "@/components/shop/mystery";
import { ProductGrid } from "@/components/shop/product-card";
import { Sticker } from "@/components/ui/sticker";
import { listProducts } from "@/server/catalog";
import { getFreebies } from "@/server/freebies";
export const metadata: Metadata = { title: "Free printables", description: "New free printables from Suzie Pixel Studio every month, plus a mystery freebie. Make an account, download and print.", alternates: { canonical: "/free-printables" } };
export default async function Free() {
  const [{ items: always }, { month, items, mystery }] = await Promise.all([listProducts({ free: true, perPage: 48 }), getFreebies()]);
  return (
    <>
      <PageHead title="Free printables" text="A little something, on us. Claim one with a free account and it stays in your downloads." tint="#D2F0CB" sticker={<Sticker name="gift" size={150} tilt={8} eager />}><Crumbs trail={[["Free printables", "/free-printables"]]} /></PageHead>
      <div className="wrap grid gap-14 pt-10 lg:gap-20">
        {items.length > 0 && <section><h2 className="t-h2">{month} freebies</h2><p className="mb-7 mt-2 max-w-xl">Free until the end of {month}, then a new set takes over. Claim them now and they stay yours.</p><ProductGrid items={items} className="md:grid-cols-4" priorityCount={2} /></section>}
        {mystery && <MysteryFreebie m={mystery} month={month} />}
        {always.length > 0 && <section><h2 className="t-h2 mb-7">Always free</h2><ProductGrid items={always} className="lg:grid-cols-4" /></section>}
        {!items.length && !always.length && <p>New freebies are at the printer. Check back soon.</p>}
      </div>
    </>
  );
}
