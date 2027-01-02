import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { EmojiListItem, Markdown } from "@/components/ui/markdown";
import { Sticker } from "@/components/ui/sticker";
import { findRedirect, getBoughtTogether, getBundleItems, getBundlesContaining, getProduct, getRelated, getReviews, getSettings, previewProduct, type CardDTO, type ProductDTO } from "@/server/catalog";
import { siteUrl } from "@/server/env";
import { monthlyFreeIds } from "@/server/freebies";
import { formatMoney, minorFactor } from "@/lib/money";
import { splitDescription } from "@/lib/describe";
import { formatDate, productPath } from "@/lib/util";
import { BuyBox } from "./buy-box";
import { TrackEvent } from "./consent";
import { Crumbs } from "./crumbs";
import { Gallery } from "./gallery";
import { Stars } from "./home";
import { JsonLd } from "./json-ld";
import { ProductGrid } from "./product-card";
import { ProductThumb } from "./product-image";
import { ReviewForm } from "./review-form";
import { RecentlyViewed } from "./suggestions";

const abs = (u: string) => (u.startsWith("/") ? siteUrl() + u : u);
export async function productMetadata(slug: string, kind: "single" | "bundle"): Promise<Metadata> {
  const p = await getProduct(slug);
  if (!p || p.kind !== kind) return { title: "Page not found", robots: { index: false } };
  const title = p.seoTitle ?? p.name, description = (p.seoDescription ?? (p.shortDescription || p.description)).slice(0, 200), im = p.images[0], price = (p.price / minorFactor(p.currency)).toFixed(2);
  return {
    title, description, alternates: { canonical: productPath(p) },
    openGraph: { title, description, url: productPath(p), type: "website", images: im ? [{ url: abs(im.url), width: im.width, height: im.height, alt: im.alt }] : undefined },
    other: { "product:price:amount": price, "product:price:currency": p.currency, "product:availability": "instock", "pinterest-rich-pin": "true" }, // read by Pinterest and Facebook
  };
}
function jsonLd(p: ProductDTO, reviews: { rating: number; name: string; body: string; date: string }[], brand: string) {
  const f = minorFactor(p.currency);
  return {
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.shortDescription || p.description, sku: p.id, category: p.category ?? undefined, brand: { "@type": "Brand", name: brand }, image: p.images.map((i) => abs(i.url)), url: siteUrl() + productPath(p),
    offers: p.variants.map((v) => ({ "@type": "Offer", name: `${v.name} license`, price: (v.price / f).toFixed(2), priceCurrency: v.currency, availability: "https://schema.org/InStock", url: siteUrl() + productPath(p), itemCondition: "https://schema.org/NewCondition" })),
    ...(p.ratingCount > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.ratingAvg, reviewCount: p.ratingCount }, review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name }, datePublished: r.date.slice(0, 10), reviewBody: r.body, reviewRating: { "@type": "Rating", ratingValue: r.rating } })) } : {}),
  };
}
/** The first two paragraphs, with the rest one tap away on a phone. */
function About({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/), rest = blocks.slice(2).join("\n\n"), cls = "prose-studio max-w-prose sm:text-[1.0625rem]";
  return <><Markdown text={blocks.slice(0, 2).join("\n\n")} className={`${cls} mt-3`} />{rest && <details className="phone-fold mt-2 sm:mt-4"><summary className="link inline-flex min-h-11 list-none items-center [&::-webkit-details-marker]:hidden">Read more</summary><Markdown text={rest} className={cls} /></details>}</>;
}
const Fold = ({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) => <details open={open} className="group border-b border-line"><summary className="flex min-h-13 list-none items-center justify-between gap-4 py-2 sm:min-h-15 sm:py-3 [&::-webkit-details-marker]:hidden"><h3 className="t-h3 max-sm:text-[1.125rem]">{title}</h3><Icon name="chevron" className="shrink-0 transition-transform group-open:rotate-180" /></summary><div className="max-w-prose pb-6">{children}</div></details>;

/** What a bundle holds. A long one shows the first dozen with pictures and keeps the rest as names, one tap away. */
function Inside({ items }: { items: CardDTO[] }) {
  const shown = items.length > 14 ? items.slice(0, 12) : items, rest = items.slice(shown.length);
  return (
    <>
      <ul className="mt-4 grid gap-x-8 gap-y-3 sm:mt-6 sm:gap-y-5 md:grid-cols-2">{shown.map((i) => <li key={i.id}><Link href={productPath(i)} className="group/card grid grid-cols-[6rem_1fr] items-center gap-4 sm:grid-cols-[11rem_1fr]"><ProductThumb images={i.images} fit={i.fit} focus={i.focus} background={i.background} name="" sizes="176px" hover={false} /><span><span className="block font-semibold leading-snug text-ink decoration-tang decoration-[3px] underline-offset-4 group-hover/card:underline sm:text-lg">{i.name}</span><span className="text-muted">{formatMoney(i.price, i.currency)} on its own</span></span></Link></li>)}</ul>
      {rest.length > 0 && <details className="mt-6"><summary className="btn btn-outline inline-flex list-none [&::-webkit-details-marker]:hidden">See the other {rest.length}</summary><ul className="mt-5 gap-x-8 md:columns-2">{rest.map((i) => <li key={i.id} className="break-inside-avoid"><Link href={productPath(i)} prefetch={false} className="flex min-h-11 items-center justify-between gap-4 border-b border-line py-2 font-semibold text-ink decoration-tang decoration-2 underline-offset-4 hover:underline"><span className="min-w-0">{i.name}</span><span className="shrink-0 font-normal text-muted">{formatMoney(i.price, i.currency)}</span></Link></li>)}</ul></details>}
    </>
  );
}
export async function ProductView({ slug, kind, preview }: { slug: string; kind: "single" | "bundle"; preview?: boolean }) {
  const found = await (preview ? previewProduct(slug) : getProduct(slug)), freebie = !!found && (await monthlyFreeIds()).includes(found.id);
  // A freebie of the month keeps its price in the catalogue. Only the personal license is free here.
  const p = found && freebie ? { ...found, price: 0, variants: found.variants.map((v) => (v.licenseType === "personal" ? { ...v, price: 0, was: v.was ?? v.price } : v)) } : found;
  if (!p || p.kind !== kind) {
    const here = `/${kind === "bundle" ? "bundles" : "products"}/${slug}`, to = p ? productPath(p) : await findRedirect(here);
    if (to && to !== here) permanentRedirect(to);
    notFound();
  }
  const bundle = p.kind === "bundle", [inside, related, together, bundles, reviews, { store }] = await Promise.all([bundle ? getBundleItems(p.id) : [], getRelated(p.id, 4), getBoughtTogether(p.id, 4), bundle ? [] : getBundlesContaining(p.id), getReviews(p.id, 12), getSettings()]);
  const each = inside.reduce((s, i) => s + i.price, 0), save = each - p.price, m = (n: number) => formatMoney(n, p.currency);
  const about = splitDescription(p.description), facts = ([["Format", p.format], ["Size", p.dimensions], ["Pages", p.pageCount ? String(p.pageCount) : null], ["Editing", bundle ? null : p.isEditable ? `Editable${p.software ? `, needs ${p.software.toLowerCase().replace("canva", "Canva")}` : ""}` : "Print-ready, not editable"], ["Ages", p.ages.length ? `${p.ages.join(", ")} years` : null], ["Grades", p.grades.length ? (p.grades.length > 3 ? `${p.grades[0]} to ${p.grades.at(-1)}` : p.grades.join(", ")) : null]] as [string, string | null][]).filter(([, v]) => v);
  const trail: [string, string][] = bundle ? [["Bundles", "/bundles"], [p.name, productPath(p)]] : [["Shop", "/shop"], ...(p.categorySlug && p.category ? [[p.category, `/categories/${p.categorySlug}`] as [string, string]] : []), [p.name, productPath(p)]];
  return (
    <>
      <JsonLd data={jsonLd(p, reviews, store.name)} />
      <TrackEvent key={p.id} name="view_item" productId={p.id} params={{ currency: p.currency, value: p.price / 100, items: [{ item_id: p.id, item_name: p.name, price: p.price / 100, item_category: p.category }] }} />
      <div className="wrap pt-4 sm:pt-6 lg:pt-8">
        <div className="grid gap-x-12 gap-y-3 sm:gap-y-6 lg:grid-cols-[57fr_43fr] xl:gap-x-16">
          <div className="min-w-0"><Gallery images={p.images} name={p.name} fallback={p.background ?? "#F6EDDC"} /></div>
          <div className="min-w-0"><div className="lg:sticky lg:top-28">
            <Crumbs trail={trail} />
            <h1 className="mt-1.5 text-[clamp(1.9rem,1.45rem+1.7vw,3rem)] sm:mt-3">{p.name}</h1>
            {p.ratingCount > 0 && <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold hover:underline"><Stars n={p.ratingAvg!} />{p.ratingAvg} from {p.ratingCount} {p.ratingCount === 1 ? "review" : "reviews"}</a>}
            {p.shortDescription && <p className="mt-3 max-w-prose text-[1.0625rem]">{p.shortDescription}</p>}
            {bundle && save > 0 && <p className="mt-4 inline-block rounded-xl border-2 border-ink bg-butter px-3 py-1.5 font-semibold text-ink">{inside.length} printables, worth {m(each)} separately. You save {m(save)}.</p>}
            {freebie && <p className="mt-4 inline-block rounded-xl border-2 border-ink bg-mint px-3 py-1.5 font-semibold text-ink">Freebie of the month. Claim it before the month ends and it stays yours.</p>}
            <BuyBox product={{ id: p.id, name: p.name, category: p.category }} variants={p.variants} path={productPath(p)} />
            <p className="mt-3 rounded-2xl border-2 border-ink bg-peach px-4 py-3 text-[.9375rem] leading-snug text-ink sm:mt-5 sm:leading-normal"><strong>This is a digital product.</strong> No physical item will be shipped. Files are ready in your account as soon as payment is confirmed.</p>
            <dl className="mt-4 grid grid-cols-[auto_1fr] sm:mt-5 gap-x-6 gap-y-2 text-[.9688rem]">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="font-semibold text-ink">{v}</dd></div>)}</dl>
            <p className="mt-4 text-sm text-muted sm:mt-5">Pay by card or digital wallet through Stripe. We never see your card details. <Link href="/refunds" className="link">Refund policy</Link></p>
          </div></div>
        </div>
        {bundle && <section className="mt-10 sm:mt-16"><h2 className="t-h2">In the bundle</h2><Inside items={inside} /></section>}
        <div className="mt-8 grid gap-x-16 gap-y-6 sm:mt-14 sm:gap-y-10 lg:mt-20 lg:grid-cols-[1fr_1.25fr]">
          <div>
            {!bundle && p.included.length === 0 && about.receive && <section><h2 className="t-h2">{about.receive.title}</h2><Markdown text={about.receive.text} className="prose-studio mt-3 max-w-prose sm:mt-5 sm:text-[1.0625rem]" /></section>}
            {!bundle && p.included.length > 0 && <section><h2 className="t-h2">What you get</h2><ul className="pixel-list mt-5 grid gap-2 text-[1.0625rem]">{p.included.map((x) => <EmojiListItem key={x} text={x} />)}</ul></section>}
            {about.intro && <section className={bundle ? "" : "mt-7 first:mt-0 sm:mt-10"}><h2 className="t-h3">About this {bundle ? "bundle" : "printable"}</h2><About text={about.intro} /></section>}
          </div>
          <div className="border-t border-line">
            {(bundle || p.included.length > 0) && about.receive && <Fold title={about.receive.title}><Markdown text={about.receive.text} /></Fold>}
            {about.rest.map((s, i) => <Fold key={i} title={s.title}><Markdown text={s.text} /></Fold>)}
            {p.howToUse && <Fold title="How to use it" open><Markdown text={p.howToUse} /></Fold>}
            {p.printing && <Fold title="Printing"><Markdown text={p.printing} /></Fold>}
            {p.software && <Fold title="What you need"><p>{p.software}.</p></Fold>}
            <Fold title="FAQ">
              <dl className="space-y-4">
                {p.faqs.length ? p.faqs.map(({ q, a }) => (
                  <div key={q}><dt className="font-semibold">{q}</dt><dd className="mt-1 text-muted">{a}</dd></div>
                )) : <>
                  <div><dt className="font-semibold">Where do I get my files?</dt><dd className="mt-1 text-muted">Open <Link className="link" href="/account/downloads">My downloads</Link> after your payment is confirmed or after you claim a free printable.</dd></div>
                  <div><dt className="font-semibold">Can I print at home?</dt><dd className="mt-1 text-muted">Yes. You can also use a school printer or a copy shop. See our <Link className="link" href="/guides">printing guides</Link> for help choosing settings.</dd></div>
                </>}
              </dl>
              <p className="mt-4"><Link className="link" href="/faq">See all FAQs</Link></p>
            </Fold>
            <Fold title="License"><Markdown text={p.licenseNote || "The personal and classroom license covers your own home, or the students you teach. Print as many copies as you need. Please do not share, resell or upload the files."} /><p className="mt-3"><Link className="link" href="/licensing">Read the full license</Link></p></Fold>
          </div>
        </div>
        {bundles.length > 0 && <section className="mt-10 flex flex-col gap-4 panel bg-butter shadow-medium p-5 sm:mt-16 sm:gap-6 sm:flex-row sm:items-center sm:p-8"><Sticker name="books" size={96} tilt={-6} /><div className="flex-1"><h2 className="t-h3">Cheaper in a set</h2><p className="mt-1.5 text-ink">This printable is part of the {bundles[0].name}, {bundles[0].itemCount} printables for {formatMoney(bundles[0].price, bundles[0].currency)}.</p></div><Link href={productPath(bundles[0])} className="btn btn-ink">See the bundle</Link></section>}
        {together.length > 0 && <section className="mt-10 sm:mt-20"><h2 className="t-h2 mb-4 sm:mb-6">Often bought together</h2><ProductGrid items={together} className="shelf lg:grid-cols-4" /></section>}
        <section id="reviews" className="mt-10 empty:hidden sm:mt-16">{reviews.length > 0 && <><h2 className="t-h2">Reviews</h2><ul className="mt-6 grid gap-x-10 gap-y-7 md:grid-cols-2">{reviews.map((r) => <li key={r.id}><Stars n={r.rating} />{r.body && <p className="mt-1.5">{r.body}</p>}<p className="mt-1 text-sm text-muted">{r.name}, {formatDate(r.date)}</p></li>)}</ul></>}<ReviewForm productId={p.id} /></section>
        {related.length > 0 && <section className="mt-10 sm:mt-20">
          <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
            <h2 className="t-h2">You might also print</h2>
            <Link href={p.categorySlug ? `/categories/${p.categorySlug}` : "/shop"} className="view-all shrink-0">View all <Icon name="arrow" size={18} /></Link>
          </div>
          <ProductGrid items={related} className="shelf lg:grid-cols-4" />
        </section>}
      </div>
      <RecentlyViewed current={{ id: p.id }} />
    </>
  );
}
