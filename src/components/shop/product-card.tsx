import Link from "next/link";
import type { CardDTO } from "@/server/catalog";
import { formatMoney } from "@/lib/money";
import { cx, productPath } from "@/lib/util";
import { ProductThumb } from "./product-image";
import { QuickAdd, WishButton } from "./card-actions";

export const GRID_SIZES = "(min-width: 1024px) 24vw, (min-width: 768px) 32vw, 48vw";
export function Price({ price, was, currency, className }: { price: number; was: number | null; currency: string; className?: string }) {
  return <span className={cx("inline-flex flex-wrap items-baseline gap-x-2", className)}><span className="font-bold text-ink">{price === 0 ? "Free" : formatMoney(price, currency)}</span>{was != null && <s className="text-[.9em] font-normal text-muted"><span className="sr-only">Was </span>{formatMoney(was, currency)}</s>}</span>;
}
export function ProductCard({ p, sizes = GRID_SIZES, priority, feature, heading: H = "h3" }: { p: CardDTO; sizes?: string; priority?: boolean; feature?: boolean; heading?: "h2" | "h3" }) {
  const href = productPath(p), info = { id: p.id, name: p.name, price: p.price, category: p.category };
  return (
    <article className={cx("group/card @container relative flex min-w-0 flex-col", feature && "h-full")} data-product={p.slug} data-id={p.id} data-name={p.name}>
      <ProductThumb images={p.images} fit={p.fit} focus={p.focus} background={p.background} name={p.name} sizes={sizes} priority={priority} />
      <WishButton info={info} className="absolute right-1.5 top-1.5 z-10 h-9 w-9 border-2 border-ink bg-cream after:absolute after:-inset-1 after:content-[''] sm:right-2 sm:top-2 lg:h-11 lg:w-11" />
      {/* On a narrow card the name gets the full width and the button sits beside the price. From 14rem up it is one row. */}
      <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 sm:mt-3 @[14rem]:grid-rows-[auto_1fr]">
          <H className={cx("font-display tracking-normal text-ink [font-stretch:100%]", "@max-[14rem]:col-span-2", feature ? "text-[.9375rem] leading-snug max-sm:line-clamp-2 sm:text-xl" : "line-clamp-2 text-[.9375rem] leading-snug sm:text-base")} title={p.name}>
            <Link href={href} className="after:absolute after:inset-0 after:content-[''] decoration-tang decoration-[3px] underline-offset-4 group-hover/card:underline">{p.name}</Link>
          </H>
        <div className="min-w-0 @[14rem]:col-start-1">
          <p className="mt-1 text-[.9375rem] sm:text-base"><Price price={p.price} was={p.was} currency={p.currency} /></p>
          <p className="mt-0.5 truncate text-[.8125rem] text-muted">{p.kind === "bundle" ? `${p.itemCount} printables` : p.isEditable ? `Editable, ${p.format}` : p.format}{p.ratingCount > 0 && <>, {p.ratingAvg} of 5 ({p.ratingCount})</>}</p>
        </div>
        <span className="relative z-10 @max-[14rem]:mt-1 @[14rem]:col-start-2 @[14rem]:row-span-2 @[14rem]:row-start-1"><QuickAdd variantId={p.variantId} info={info} href={href} /></span>
      </div>
    </article>
  );
}
export function ProductGrid({ items, className, priorityCount = 0, heading }: { items: CardDTO[]; className?: string; priorityCount?: number; heading?: "h2" | "h3" }) {
  return <ul className={cx("grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:gap-x-6 lg:gap-y-10", className ?? "lg:grid-cols-4")}>{items.map((p, i) => <li key={p.id} className="min-w-0"><ProductCard p={p} priority={i < priorityCount} heading={heading} /></li>)}</ul>;
}
