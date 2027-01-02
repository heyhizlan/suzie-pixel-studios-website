"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import type { VariantDTO } from "@/server/catalog";
import { claim } from "@/app/actions";
import { Icon } from "@/components/ui/icons";
import { Submit } from "@/components/ui/submit";
import { cx } from "@/lib/util";
import { Price } from "./product-card";
import { WishButton } from "./card-actions";
import { useShop } from "./shop-provider";

const WHO: Record<string, string> = { personal: "For your home or your own students", extended: "For every classroom at one school" };
export function BuyBox({ product, variants, path }: { product: { id: string; name: string; category: string | null }; variants: VariantDTO[]; path: string }) {
  const { add, cart, owned, plus, busy, ready, setBagOpen } = useShop(), router = useRouter();
  const [pick, setPick] = useState(variants[0]?.id), v = variants.find((x) => x.id === pick) ?? variants[0];
  const [state, act] = useActionState(claim, null), main = useRef<HTMLDivElement>(null), [away, setAway] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { rootMargin: "0px 0px 99999px 0px" }); // anything below the fold counts as in view, so a fast jump still registers
    if (main.current) o.observe(main.current);
    return () => o.disconnect();
  }, []);
  if (!v) return <p className="mt-6 rounded-lg bg-peach px-4 py-3 font-semibold text-ink">This printable is not for sale right now.</p>;
  const info = { id: product.id, name: product.name, price: v.price, category: product.category }, mine = owned[product.id] ?? [], has = mine.includes(v.licenseType), inBag = cart.lines.some((l) => l.variantId === v.id), free = v.price === 0;
  const primary = (wide: boolean) => {
    if (has) return <Link href="/account/downloads" className={cx("btn btn-primary", wide && "w-full")}><Icon name="download" size={20} />Go to My downloads</Link>;
    if (free) return <form action={act} className={wide ? "w-full" : undefined}><input type="hidden" name="productId" value={product.id} /><input type="hidden" name="back" value={path} /><Submit className={cx("btn btn-primary", wide && "w-full")} pending="Adding…">Get it free</Submit></form>;
    if (inBag) return <button type="button" className={cx("btn btn-ink", wide && "w-full max-sm:px-3")} onClick={() => setBagOpen(true)}><Icon name="check" size={20} />In your bag</button>;
    return <button type="button" className={cx("btn btn-primary", wide && "w-full max-sm:px-3")} disabled={busy || !ready} onClick={() => add(v.id, info)}>Add to bag</button>;
  };
  return (
    <div>
      <p className="mt-2 text-[1.625rem] sm:mt-4"><Price price={v.price} was={v.was} currency={v.currency} /></p>
      {variants.length > 1 && (
        <fieldset className="mt-5"><legend className="label">License</legend>
          <div className="grid gap-2">{variants.map((x) => <label key={x.id} className={cx("flex cursor-pointer items-center gap-3 rounded-2xl border-[2.5px] px-4 py-3", x.id === v.id ? "border-ink bg-peach" : "border-line bg-white hover:border-ink")}><input type="radio" name="license" className="check" checked={x.id === v.id} onChange={() => setPick(x.id)} /><span className="min-w-0 flex-1"><span className="block font-bold text-ink">{x.name}</span><span className="block text-sm text-muted">{WHO[x.licenseType]}</span></span><Price price={x.price} was={x.was} currency={x.currency} /></label>)}</div>
        </fieldset>
      )}
      <div ref={main} className="mt-4 grid gap-x-3 gap-y-4 max-sm:has-[>button+button]:grid-cols-2 max-sm:[&>p]:col-span-full sm:mt-6">
        {has && <p className="flex items-center gap-2 font-semibold text-leaf"><Icon name="check" size={20} />You already own this printable.</p>}
        {primary(true)}
        {!has && !free && <button type="button" className="btn btn-outline w-full max-sm:px-3" disabled={busy || !ready} onClick={async () => { if (inBag || (await add(v.id, info, false))) router.push("/checkout"); }}>Buy it now</button>}
        {state?.error && <p role="alert" className="font-semibold text-brick">{state.error}</p>}
      </div>
      {!has && v.licenseType === "personal" && plus.includes(product.id) && <Link href="/account/downloads" className="mt-4 flex items-center gap-2 rounded-xl bg-lavender px-4 py-3 font-semibold hover:underline"><Icon name="download" size={18} />Download with Suzie+</Link>}
      {!has && !free && !plus.includes(product.id) && v.licenseType === "personal" && <Link href="/suzie-plus" className="mt-4 flex items-center gap-2 rounded-xl bg-lavender px-4 py-3 font-semibold text-ink hover:underline"><Icon name="star" size={18} />Explore Suzie+ membership <Icon name="arrow" size={18} /></Link>}
      <WishButton info={info} withLabel className="mt-3 inline-flex! w-auto! gap-2 px-3 text-[.9375rem] font-semibold" />
      <div className={cx("fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-ink bg-cream px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 transition-transform duration-200 lg:hidden", away ? "translate-y-0" : "invisible translate-y-full")} aria-hidden={!away}>
        <div className="flex items-center gap-4"><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{product.name}</p><Price price={v.price} was={v.was} currency={v.currency} /></div>{primary(false)}</div>
      </div>
    </div>
  );
}
