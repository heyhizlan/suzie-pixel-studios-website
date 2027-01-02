import type { Metadata } from "next";
import { Fragment } from "react";
import { BundlePromo, CategoryStickers, Collections, Favorites, Freebies, Fresh, Hero, HowItWorks, Reviews } from "@/components/shop/home";
import { getBestsellers, getBundleItems, getCardsBySlug, getCategories, getCollections, getHomeSections, getProduct, getReviews, listProducts, type HomeSection } from "@/server/catalog";
import { MysteryFreebie } from "@/components/shop/mystery";
import { getFreebies } from "@/server/freebies";

export const metadata: Metadata = { alternates: { canonical: "/" } };
const freshItems = (c: HomeSection["content"]) => listProducts({ sort: "newest", kind: "single", min: 1, perPage: Math.min(12, Number(c.count) || 8) });
async function HomeSections({ sections }: { sections: HomeSection[] }) {
  return Promise.all(sections.filter((s) => s.visible).map(async ({ key, content: c }) => {
    switch (key) {
      case "hero": {
        const picks = ((c.sheets ?? []) as { slug: string; image: number }[]).slice(0, 3), found = await getCardsBySlug(picks.map((s) => s.slug));
        let sheets = picks.flatMap((s) => { const p = found.find((x) => x.slug === s.slug); return p ? [{ p, image: s.image }] : []; });
        if (sheets.length < 3) sheets = [...sheets, ...(await listProducts({ perPage: 8, kind: "single" })).items.filter((p) => !sheets.some((s) => s.p.id === p.id)).map((p) => ({ p, image: 1 }))].slice(0, 3);
        // A button to the bundles page only makes sense once there is a bundle.
        const noBundles = (c.secondaryHref || "/bundles") === "/bundles" && !(await listProducts({ kind: "bundle", perPage: 1 })).total;
        return <Hero key={key} c={noBundles ? { ...c, secondaryLabel: "" } : c} sheets={sheets} />;
      }
      case "categories": { const all = await getCategories(); return <CategoryStickers key={key} cats={((c.slugs ?? []) as string[]).flatMap((s) => all.find((x) => x.slug === s) ?? [])} />; }
      case "fresh": { const { items } = await freshItems(c); return items.length ? <Fresh key={key} c={c} items={items} /> : null; }
      case "collections": {
        const all = await getCollections(), slugs = (c.slugs ?? []) as string[], chosen = (slugs.length ? slugs.flatMap((s) => all.find((x) => x.slug === s) ?? []) : all).filter((x) => x.count).slice(0, 4);
        return chosen.length ? <Collections key={key} c={c} list={await Promise.all(chosen.map(async (k) => ({ c: k, items: (await listProducts({ collection: k.slug, perPage: 2 })).items })))} /> : null;
      }
      case "favorites": {
        const best = c.source === "bestsellers" ? await getBestsellers(5, false) : [];
        if (best.length >= 5) return <Favorites key={key} heading={c.heading} items={best} />;
        // Until favorites are picked in the admin both lists start with the newest, so leave out what the row above already shows.
        const fresh = sections.find((s) => s.key === "fresh" && s.visible), shown = new Set(fresh ? (await freshItems(fresh.content)).items.map((p) => p.id) : []);
        const all = (await listProducts({ kind: "single", min: 1, sort: "featured", perPage: 5 + shown.size })).items, other = all.filter((p) => !shown.has(p.id));
        return <Favorites key={key} heading={c.heading} items={(other.length >= 3 ? other : all).slice(0, 5)} />;
      }
      case "bundle": { const b = c.slug ? await getProduct(c.slug) : null; return b && b.kind === "bundle" ? <BundlePromo key={key} c={c} bundle={b} items={await getBundleItems(b.id)} /> : null; }
      case "how": return <HowItWorks key={key} c={c} />;
      case "freebies": {
        const [{ month, items, mystery }, always] = await Promise.all([getFreebies(), listProducts({ free: true, perPage: 3 })]), show = [...items, ...always.items].slice(0, 3);
        return <Fragment key={key}>{mystery && <div className="wrap pt-10 sm:pt-14 lg:pt-20"><MysteryFreebie m={mystery} month={month} /></div>}{show.length > 0 && <Freebies c={c} items={show} />}</Fragment>;
      }
      case "reviews": return <Reviews key={key} c={c} list={await getReviews(null, 6)} />;
      default: return null;
    }
  }));
}
export default async function Home() { return <HomeSections sections={await getHomeSections()} />; }
