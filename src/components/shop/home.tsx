import Link from "next/link";
import type { CardDTO, CategoryDTO, CollectionDTO, HomeSection, ProductDTO, ReviewDTO } from "@/server/catalog";
import { Burst, Ticket } from "@/components/ui/doodles";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";
import { formatMoney } from "@/lib/money";
import { cx, productPath } from "@/lib/util";
import { HeroPicks } from "./hero-picks";
import { Picture } from "./product-image";
import { ProductCard, ProductGrid } from "./product-card";

type C = HomeSection["content"];
const ViewAll = ({ href, children = "View all" }: { href: string; children?: React.ReactNode }) => <Link href={href} className="view-all shrink-0">{children} <Icon name="arrow" size={18} /></Link>;
const Sparks = () => <svg aria-hidden="true" viewBox="0 0 44 44" className="ml-1.5 inline-block h-7 w-7 -translate-y-1 align-top text-tang sm:h-10 sm:w-10" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"><path d="M8 38 4 24M18 30 20 7M28 36 40 22" /></svg>;

/** Turns the chosen word into the one with the hand-drawn line. */
function Headline({ text, underline }: { text: string; underline?: string }) {
  const at = underline ? text.toLowerCase().indexOf(underline.toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  const word = text.slice(at, at + underline!.length);
  return <>{text.slice(0, at)}<span className="relative isolate inline-block whitespace-nowrap">{word}<svg aria-hidden="true" viewBox="0 0 300 20" preserveAspectRatio="none" className="draw-line absolute -bottom-[.1em] -z-10 left-[-1%] h-[.2em] w-[102%] overflow-visible text-butter" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round"><path pathLength={1} d="M4 13C52 5 118 4 172 8c44 3 84 4 124-2" vectorEffect="non-scaling-stroke" /></svg></span>{text.slice(at + word.length)}</>;
}
export function Hero({ c, sheets }: { c: C; sheets: { p: CardDTO; image: number }[] }) {
  return (
    <section className="under-nav grid-paper wave-b relative overflow-hidden">
      <div className="wrap grid items-center md:grid-cols-[minmax(0,48fr)_minmax(0,52fr)]">
        <div className="relative z-10 pb-1 pt-6 sm:pt-12 md:pb-14 lg:pb-14 lg:pt-10">
          <h1 className="t-hero max-w-[11.5em]"><Headline text={c.headline} underline={c.underline} /></h1>
          <p className="mt-3 max-w-[27rem] text-[1.0625rem] font-medium leading-normal text-white sm:mt-5 sm:text-[1.125rem] lg:mt-6">{c.body}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-4 sm:mt-6"><Link href={c.ctaHref || "/shop"} className="btn btn-primary btn-big btn-script"><span>{c.ctaLabel}</span><Icon name="arrow" size={21} /></Link>{c.secondaryLabel && <Link href={c.secondaryHref || "/bundles"} className="btn btn-outline"><Icon name="layers" size={20} />{c.secondaryLabel}</Link>}</div>
        </div>
        <HeroPicks sheets={sheets} />
      </div>
    </section>
  );
}
const TILT = [-6, 5, -3, 7, -5, 4], SIZE = [118, 126, 114, 128, 122, 116];
export function CategoryStickers({ cats }: { cats: CategoryDTO[] }) {
  return (
    <section aria-label="Shop by category" className="wrap pt-6 sm:pt-12 lg:pt-14">
      <ul className="shelf shelf-icons grid grid-cols-3 gap-x-2 gap-y-8 lg:grid-cols-6">
        {cats.map((c, i) => <li key={c.id}><Link href={`/categories/${c.slug}`} className="sticker-link mx-auto flex max-w-48 flex-col items-center gap-2 rounded-lg sm:gap-3 text-center"><Sticker name={c.sticker ?? "sun"} size={SIZE[i % 6]} tilt={TILT[i % 6]} eager className="h-auto w-16 sm:w-32" /><span className="font-display text-sm font-extrabold leading-tight tracking-tight text-ink sm:text-[1.1875rem]">{c.shortName}</span></Link></li>)}
      </ul>
    </section>
  );
}
export function Fresh({ c, items }: { c: C; items: CardDTO[] }) {
  return <section className="wrap pt-10 sm:pt-20 lg:pt-24"><div className="mb-4 sm:mb-7 flex items-end justify-between gap-4"><h2 className="t-h2">{c.heading}<Sparks /></h2><ViewAll href="/shop?sort=newest" /></div><ProductGrid items={items} className="shelf shelf-2 lg:grid-cols-4 md:max-lg:[&>li:nth-child(n+7)]:hidden" /></section>;
}
/** Four occasions as an uneven spread; the sheets run off the edges on purpose. */
export function Collections({ c, list }: { c: C; list: { c: CollectionDTO; items: CardDTO[] }[] }) {
  const area = ["lg:col-span-5 lg:row-span-2 lg:min-h-[43.5rem]", "lg:col-span-7", "lg:col-span-4", "lg:col-span-3"];
  return (
    <section className="wrap pt-10 sm:pt-20 lg:pt-28">
      <h2 className="t-h2 mb-4 sm:mb-7">{c.heading}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:gap-5">
        {list.slice(0, 4).map(({ c: k, items }, i) => {
          const tall = i === 0, wide = i === 1, im = (n: number) => items[n]?.images[1] ?? items[n]?.images[0];
          return (
            <Link key={k.id} href={`/collections/${k.slug}`} className={cx("group lift panel relative flex min-h-[17rem] flex-col overflow-hidden p-5 sm:min-h-[21rem] sm:p-6 transition-[translate,box-shadow] duration-200 lg:p-8", area[i], list.length < 4 && i > 0 && "lg:col-span-7")} style={{ backgroundColor: k.tint }}>
              <span className={cx("relative z-10 block", wide ? "max-w-[17rem] sm:max-w-[42%] lg:max-w-[15rem]" : "max-w-[19rem]")}>
                <span className={cx("block font-display font-extrabold leading-none tracking-tight text-ink [text-wrap:balance]", tall ? "text-[clamp(2rem,1.4rem+2.2vw,3.5rem)]" : "text-[clamp(1.6rem,1.3rem+.9vw,2.15rem)]")}>{k.name}</span>
                <span className="mt-2.5 block text-ink/85">{k.tagline}</span>
              </span>
              <span aria-hidden="true" className={cx("pointer-events-none absolute transition-transform duration-300 ease-(--ease-paper) group-hover:-translate-y-2", tall ? "inset-x-0 bottom-0 h-[46%] sm:h-[54%] lg:h-[60%]" : wide ? "bottom-0 right-0 h-[54%] w-full sm:h-full sm:w-[58%]" : "inset-x-0 bottom-0 h-[46%] sm:h-[48%] lg:h-[42%]")}>
                {(tall ? [["left-[6%] top-[16%] w-[46%]", -7], ["left-[46%] top-0 w-[50%]", 6]] as const : wide ? [["left-[8%] top-[24%] w-[38%] sm:left-[4%] sm:top-[34%] sm:w-[42%]", -6], ["left-[42%] top-[4%] w-[40%] sm:left-[44%] sm:top-[12%] sm:w-[46%]", 7]] as const : [["left-[12%] top-[14%] w-[44%]", -8], ["left-[50%] top-[2%] w-[44%]", 5]] as const).map(([cls, r], n) => { const m = im(n); return m && <span key={n} className={cx("sheet absolute block", cls)} style={{ rotate: `${r}deg` }}><Picture image={m} alt="" sizes="(min-width: 1024px) 22vw, 45vw" className="block h-auto w-full" /></span>; })}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
export function Favorites({ heading, items }: { heading: string; items: CardDTO[] }) {
  const [first, ...rest] = items;
  if (!first || rest.length < 2) return null;
  const big = first.images[0];
  return (
    <section className="wrap pt-10 sm:pt-20 lg:pt-28">
      <div className="mb-4 flex items-end justify-between gap-4 sm:mb-7"><h2 className="t-h2">{heading}</h2><ViewAll href="/shop" /></div>
      <div className="shelf grid gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-[1.18fr_1fr] lg:gap-x-8">
        <div className="min-w-0">{big && <ProductCard p={first} feature sizes="(min-width: 768px) 52vw, (min-width: 640px) 94vw, 44vw" />}</div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 max-sm:contents sm:gap-x-5">{rest.slice(0, 4).map((p) => <li key={p.id} className="min-w-0"><ProductCard p={p} sizes="(min-width: 1024px) 21vw, 48vw" /></li>)}</ul>
      </div>
    </section>
  );
}
/** The receipt is real arithmetic: every line is what the printable costs on its own today. */
export function BundlePromo({ c, bundle, items }: { c: C; bundle: ProductDTO; items: CardDTO[] }) {
  const each = items.reduce((s, i) => s + i.price, 0), save = each - bundle.price, m = (n: number) => formatMoney(n, bundle.currency), im = bundle.images[0];
  const lines = items.length > 8 ? items.slice(0, 7) : items, others = items.slice(lines.length);
  return (
    <section className="wave-t wave-b mt-12 bg-butter sm:mt-20 lg:mt-28">
      <div className="wrap grid items-center gap-x-16 gap-y-8 py-12 sm:py-16 lg:grid-cols-[1.25fr_1fr] lg:py-24">
        <div>
          <h2 className="t-h1 max-w-[10em]">{c.heading}</h2>
          <p className="mt-4 max-w-md text-[1.0625rem] text-ink">{c.body}</p>
          {im && <Link href={productPath(bundle)} aria-label={bundle.name} className="relative mt-9 block max-w-2xl rounded-(--radius-panel) bg-white p-2 sm:p-3 lg:-rotate-[1.2deg]"><Picture image={im} alt={im.alt} sizes="(min-width: 1024px) 48vw, 92vw" className="h-auto w-full rounded-[1.125rem]" />{save > 0 && <Ticket top="Save" className="absolute -right-3 -top-9 w-32 sm:-right-8 sm:w-40">{m(save)}</Ticket>}</Link>}
        </div>
        <div className="receipt-cut mx-auto w-full max-w-md lg:rotate-[1.6deg]">
          <div className="receipt px-6 pb-9 pt-7 sm:px-8">
            <h3 className="t-h3">{bundle.name}</h3>
            <p className="mt-1 text-muted">{items.length} printables, one download page</p>
            <dl className="mt-5 border-y-2 border-dashed border-line py-3">{lines.map((i) => <div key={i.id} className="flex justify-between gap-4 py-1.5"><dt className="min-w-0">{i.name}</dt><dd className="shrink-0 tabular-nums">{m(i.price)}</dd></div>)}{others.length > 0 && <div className="flex justify-between gap-4 py-1.5"><dt>{others.length} more printables</dt><dd className="shrink-0 tabular-nums">{m(others.reduce((s, i) => s + i.price, 0))}</dd></div>}</dl>
            <dl className="mt-3 tabular-nums">
              {save > 0 && <div className="flex justify-between gap-4 text-muted"><dt>Bought one by one</dt><dd><s>{m(each)}</s></dd></div>}
              <div className="flex items-baseline justify-between gap-4 font-display text-2xl font-extrabold text-ink"><dt>Bundle</dt><dd>{m(bundle.price)}</dd></div>
              {save > 0 && <div className="flex justify-between gap-4 font-bold text-leaf"><dt>You keep</dt><dd>{m(save)}</dd></div>}
            </dl>
            <Link href={productPath(bundle)} className="btn btn-primary mt-5 w-full">See the bundle</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
const STEPS = [["magnifier", "Find something useful", "Browse by occasion, or search for exactly what you need."], ["download", "Download it straight away", "Your files are in your account as soon as the payment goes through."], ["printer", "Print it at home or school", "Any printer works. So does the copy shop down the road."]];
export function HowItWorks({ c }: { c: C }) {
  return (
    <section className="wrap pt-10 sm:pt-20 lg:pt-28">
      <h2 className="t-h2">{c.heading}</h2>
      <ol className="mt-4 grid gap-x-10 gap-y-4 sm:mt-9 sm:gap-y-9 md:grid-cols-3">{STEPS.map(([s, t, b], i) => <li key={s} className="flex items-center gap-4 sm:items-start sm:gap-5 md:block"><Sticker name={s} size={92} tilt={[-6, 4, -3][i]} className="h-auto w-14 shrink-0 sm:w-20 md:w-[5.75rem]" /><div><h3 className="t-h3 max-sm:text-[1.125rem] md:mt-4">{i + 1}. {t}</h3><p className="mt-1 max-w-xs text-muted max-sm:text-[.9375rem] max-sm:leading-snug sm:mt-1.5">{b}</p></div></li>)}</ol>
      <p className="mt-5 font-semibold text-ink sm:mt-9 sm:text-[1.0625rem]">Everything here is a digital product. No physical item will be shipped.</p>
    </section>
  );
}
export function Freebies({ c, items }: { c: C; items: CardDTO[] }) {
  return (
    <section className="wave-t wave-b mt-12 bg-mint sm:mt-20 lg:mt-28">
      <div className="wrap grid items-center gap-8 py-12 sm:gap-10 sm:py-16 lg:grid-cols-[1fr_1.35fr] lg:py-20">
        <div><h2 className="t-h1 relative max-w-[9em]">{c.heading}<Burst color="var(--color-pink)" tilt={12} className="absolute -top-12 right-0 h-20 w-20 text-[1.6rem] sm:-right-8 sm:h-24 sm:w-24 sm:text-[2rem]">Free!</Burst></h2><p className="mt-4 max-w-md text-[1.0625rem]">{c.body}</p><Link href="/free-printables" className="btn btn-ink mt-6">{c.ctaLabel}</Link></div>
        <ul className="grid grid-cols-3 items-start gap-3 sm:gap-7">{items.slice(0, 3).map((p, i) => { const im = p.images[1] ?? p.images[0]; return im && <li key={p.id} className={["mt-6", "", "mt-9"][i]}><Link href={productPath(p)} className="group block text-center"><span className="sheet block transition-transform duration-200 group-hover:-translate-y-1.5" style={{ rotate: `${[-4, 2, 5][i]}deg` }}><Picture image={im} alt="" sizes="(min-width: 1024px) 17vw, 30vw" className="block h-auto w-full" /></span><span className="mt-5 block text-sm font-semibold leading-snug text-ink decoration-ink decoration-2 underline-offset-4 group-hover:underline sm:text-base">{p.name}</span></Link></li>; })}</ul>
      </div>
    </section>
  );
}
export function Stars({ n, className }: { n: number; className?: string }) {
  return <span role="img" aria-label={`${n} out of 5 stars`} className={cx("inline-flex ", className)}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={20} weight={2.2} className={i <= Math.round(n) ? "fill-tang" : undefined} />)}</span>;
}
export function Reviews({ c, list }: { c: C; list: ReviewDTO[] }) {
  if (!list.length) return null;
  return <section className="wrap pt-10 sm:pt-20 lg:pt-28"><h2 className="t-h2 mb-8">{c.heading}</h2><ul className="grid gap-x-10 gap-y-9 md:grid-cols-3">{list.map((r) => <li key={r.id}><Stars n={r.rating} />{r.body && <blockquote className="mt-2 text-[1.0625rem]">{r.body}</blockquote>}<p className="mt-2 text-sm text-muted">{r.name}, about <Link className="link" href={`/products/${r.productSlug}`}>{r.productName}</Link></p></li>)}</ul></section>;
}
