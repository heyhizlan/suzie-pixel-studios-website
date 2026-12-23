"use client";
import Link from "next/link";
import { useShop } from "./shop-provider";
import { Icon } from "@/components/ui/icons";
import { cx } from "@/lib/util";

export function WishButton({ info, className, withLabel }: { info: { id: string; name: string; price: number; category?: string | null }; className?: string; withLabel?: boolean }) {
  const { wishlist, toggleWish } = useShop(), on = wishlist.includes(info.id);
  return (
    <button type="button" aria-pressed={on} aria-label={withLabel ? undefined : `Save ${info.name} to wishlist`} onClick={() => toggleWish(info)} className={cx("icon-btn", on && "text-coral", className)}>
      <span key={String(on)} className={on ? "pop" : undefined}><Icon name="heart" filled={on} size={21} /></span>{withLabel && <span>{on ? "Saved" : "Save for later"}</span>}
    </button>
  );
}
export function QuickAdd({ variantId, info, href }: { variantId: string; info: { id: string; name: string; price: number; category?: string | null }; href: string }) {
  const { add, cart, owned, busy } = useShop();
  const inBag = cart.lines.some((l) => l.variantId === variantId), has = !!owned[info.id];
  const cls = "icon-btn shrink-0 border-[1.5px] border-line hover:border-ink hover:bg-ink hover:text-white";
  if (has) return <Link href="/account/downloads" className={cx(cls, "text-leaf")} aria-label={`You own ${info.name}. Go to My downloads`} title="You own this"><Icon name="download" size={20} /></Link>;
  if (info.price === 0) return <Link href={href} className={cls} aria-label={`Get ${info.name} free`} title="Get it free"><Icon name="download" size={20} /></Link>;
  return <button type="button" disabled={busy && !inBag} onClick={() => add(variantId, info)} className={cx(cls, inBag && "border-cobalt! text-cobalt")} aria-label={inBag ? `${info.name} is in your bag` : `Add ${info.name} to bag`} title={inBag ? "In your bag" : "Add to bag"}><Icon name={inBag ? "check" : "plus"} size={20} /></button>;
}
