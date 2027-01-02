"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { CardDTO } from "@/server/catalog";
import { productPath } from "@/lib/util";
import { useShop } from "./shop-provider";
import { ProductThumb } from "./product-image";
import { Price, ProductCard } from "./product-card";
import { QuickAdd } from "./card-actions";

function useCards(url: string | null) {
  const [s, set] = useState<{ url: string; cards: CardDTO[] } | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url).then((r) => (r.ok ? r.json() : [])).then((cards) => { if (live) set({ url, cards }); }).catch(() => {});
    return () => { live = false; };
  }, [url]);
  return url ? s?.cards ?? [] : [];
}
/** Pairs for the bag: related to the last thing added, never something already owned or in the bag. */
export function Suggestions({ grid }: { grid?: boolean }) {
  const { cart, owned } = useShop(), last = cart.lines.at(-1)?.productId;
  const cards = useCards(last ? `/api/cards?related=${last}` : null).filter((c) => c.price > 0 && !owned[c.id] && !cart.lines.some((l) => l.productId === c.id)).slice(0, grid ? 4 : 2);
  if (!cards.length) return null;
  if (grid) return <section className="mt-10 sm:mt-16"><h2 className="t-h2">Goes well with your bag</h2><ul className="shelf mt-4 grid sm:mt-6 grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">{cards.map((p) => <li key={p.id}><ProductCard p={p} /></li>)}</ul></section>;
  return (
    <section className="border-t border-line py-4"><h3 className="font-sans text-[.9375rem] font-bold tracking-normal [font-stretch:100%]">Goes well with this</h3>
      <ul className="mt-2.5 grid gap-2.5">{cards.map((p) => <li key={p.id} className="flex items-center gap-3"><Link href={productPath(p)} className="group/card grid min-w-0 flex-1 grid-cols-[4.5rem_1fr] items-center gap-3"><ProductThumb images={p.images} fit={p.fit} focus={p.focus} background={p.background} name="" sizes="72px" hover={false} /><span className="min-w-0 text-[.9375rem]"><span className="line-clamp-1 font-semibold text-ink group-hover/card:text-rust">{p.name}</span><Price price={p.price} was={p.was} currency={p.currency} /></span></Link><QuickAdd variantId={p.variantId} info={p} href={productPath(p)} /></li>)}</ul>
    </section>
  );
}
const KEY = "sps_recent";
export function RecentlyViewed({ current }: { current: { id: string } }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    let list: string[] = [];
    try { list = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only history
    setIds(list.filter((x) => x !== current.id).slice(0, 4));
    try { localStorage.setItem(KEY, JSON.stringify([current.id, ...list.filter((x) => x !== current.id)].slice(0, 12))); } catch {}
  }, [current.id]);
  const cards = useCards(ids.length ? `/api/cards?ids=${ids.join(",")}` : null);
  if (cards.length < 2) return null;
  return <section className="wrap mt-10 sm:mt-20"><h2 className="t-h2">You were just looking at</h2><ul className="shelf mt-4 grid sm:mt-6 grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">{cards.map((p) => <li key={p.id}><ProductCard p={p} /></li>)}</ul></section>;
}
export function WishlistGrid() {
  const { wishlist, ready, user } = useShop(), cards = useCards(wishlist.length ? `/api/cards?ids=${wishlist.slice(0, 60).join(",")}` : null);
  const shown = cards.filter((c) => wishlist.includes(c.id));
  if (!ready || (wishlist.length > 0 && !cards.length)) return <div className="grid grid-cols-2 gap-5 lg:grid-cols-4" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-[5/4]" />)}</div>;
  if (!shown.length) return null;
  return <>{!user && <p className="mb-7 rounded-lg bg-peach px-4 py-3 text-ink"><Link href="/login?next=/wishlist" className="link">Sign in</Link> to keep this list on all your devices.</p>}<ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">{shown.map((p) => <li key={p.id}><ProductCard p={p} heading="h2" /></li>)}</ul></>;
}
export function WishlistEmpty({ children }: { children: React.ReactNode }) { const { wishlist, ready } = useShop(); return ready && !wishlist.length ? children : null; }
