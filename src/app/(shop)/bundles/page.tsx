import { EmojiListItem } from "@/components/ui/markdown";
import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, PageHead } from "@/components/shop/crumbs";
import { Price } from "@/components/shop/product-card";
import { ProductThumb } from "@/components/shop/product-image";
import { WishButton } from "@/components/shop/card-actions";
import { Sticker } from "@/components/ui/sticker";
import { formatMoney } from "@/lib/money";
import { getBundleItems, listProducts } from "@/server/catalog";
export const metadata: Metadata = { title: "Printable bundles", description: "Sets of matching printables for one occasion, for less than buying each one.", alternates: { canonical: "/bundles" } };
export default async function Bundles() {
  const { items } = await listProducts({ kind: "bundle", perPage: 48 }), list = await Promise.all(items.map(async (b) => ({ b, inside: await getBundleItems(b.id) })));
  return (
    <>
      <PageHead title="Bundles" text="Everything for one occasion, already matched up. Each set costs less than its parts." tint="#FFE7A0" sticker={<Sticker name="books" size={150} tilt={-6} eager />}><Crumbs trail={[["Bundles", "/bundles"]]} /></PageHead>
      <ul className="wrap grid gap-x-8 gap-y-14 pt-10 md:grid-cols-2">
        {list.map(({ b, inside }, i) => { const save = inside.reduce((s, x) => s + x.price, 0) - b.price, names = inside.filter((x, n) => inside.findIndex((y) => y.name === x.name) === n).slice(0, 5); return (
          <li key={b.id}><article className="group/card relative">
            <ProductThumb images={b.images} fit={b.fit} focus={b.focus} background={b.background} name={b.name} sizes="(min-width: 768px) 46vw, 92vw" priority={i < 2} hover={false} />
            <WishButton info={b} className="absolute right-3 top-3 z-10 border-2 border-ink bg-cream" />
            <div className="mt-4 flex items-start justify-between gap-4"><h2 className="t-h3"><Link href={`/bundles/${b.slug}`} className="after:absolute after:inset-0 decoration-tang decoration-4 underline-offset-4 group-hover/card:underline">{b.name}</Link></h2><p className="shrink-0 text-right text-lg"><Price price={b.price} was={null} currency={b.currency} />{save > 0 && <span className="block text-sm font-semibold text-leaf">Save {formatMoney(save, b.currency)}</span>}</p></div>
            <ul className="pixel-list mt-2 text-muted">{names.map((x) => <EmojiListItem key={x.id} text={x.name} />)}</ul>{inside.length > names.length && <p className="mt-1.5 font-semibold text-ink">and {inside.length - names.length} more</p>}
          </article></li>); })}
      </ul>
    </>
  );
}
