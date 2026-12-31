import Link from "next/link";
import type { CardDTO, CategoryDTO, CollectionDTO, HomeSection, ProductDTO, ReviewDTO } from "@/server/catalog";
import { Burst, Ticket } from "@/components/ui/doodles";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";
import { formatMoney } from "@/lib/money";
import { cx, productPath } from "@/lib/util";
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
  return <>{text.slice(0, at)}<span className="relative isolate inline-block whitespace-nowrap">{word}<svg aria-hidden="true" viewBox="0 0 300 20" preserveAspectRatio="none" className="draw-line absolute -bottom-[.1em] -z-10 left-[-1%] h-[.2em] w-[102%] overflow-visible text-cream" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round"><path pathLength={1} d="M4 13C52 5 118 4 172 8c44 3 84 4 124-2" vectorEffect="non-scaling-stroke" /></svg></span>{text.slice(at + word.length)}</>;
}
const SPREAD = [
  { box: "left-[2%] top-[13%] w-[37%] sm:left-[4%] lg:top-[9%] lg:w-[36%]", tilt: -8, z: 1 }, { box: "left-[31%] top-[5%] w-[39%] lg:left-[32%] lg:top-[3%] lg:w-[38%]", tilt: 3, z: 3 }, { box: "left-[62%] top-[15%] w-[36%] lg:left-[65%] lg:top-[12%] lg:w-[35%]", tilt: 10, z: 2 },
];
export function Hero({ c, sheets }: { c: C; sheets: { p: CardDTO; image: number }[] }) {
  return (
    <section className="under-nav grid-paper wave-b relative overflow-hidden">
      <div className="wrap grid items-center lg:min-h-[28rem] xl:max-h-[31rem] lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]">
        <div className="relative z-10 pb-2 pt-9 sm:pt-12 lg:pb-14 lg:pt-10">
          <h1 className="t-hero max-w-[11.5em]"><Headline text={c.headline} underline={c.underline} /></h1>
          <p className="mt-5 max-w-[27rem] text-[1.125rem] font-medium leading-normal text-ink lg:mt-6">{c.body}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-4"><Link href={c.ctaHref || "/shop"} className="btn btn-primary btn-big btn-script"><span>{c.ctaLabel}</span></Link>{c.secondaryLabel && <Link href={c.secondaryHref || "/bundles"} className="btn btn-outline">{c.secondaryLabel}</Link>}</div>
        </div>
        <div className="relative mx-auto aspect-[10/7.4] w-full max-w-[38rem] sm:aspect-[10/6.6] lg:mx-0 lg:h-full lg:max-h-[28.75rem] lg:max-w-none lg:self-stretch">
          {sheets.slice(0, 3).map(({ p, image }, i) => {
            const im = p.images[image] ?? p.images[0], s = SPREAD[i];
            return im && (
              <Link key={p.id} href={productPath(p)} aria-label={p.name} className={cx("absolute block", s.box)} style={{ rotate: `${s.tilt}deg`, zIndex: s.z }}>
                <span className="settle sheet lift block transition-[translate,box-shadow] duration-200" style={{ animationDelay: `${i * 90}ms` }}><Picture image={im} sizes="(min-width: 1024px) 21vw, 38vw" alt="" priority className="block h-auto w-full" /></span>
              </Link>
            );
          })}
          {(c.stickers ?? [])[0] && <Sticker name={c.stickers[0]} size={96} tilt={-10} eager className="absolute left-[-2%] top-[62%] z-[4] h-auto w-[15%] max-w-24 lg:top-[72%]" />}
          {(c.stickers ?? [])[1] && <Sticker name={c.stickers[1]} size={96} tilt={18} eager className="absolute right-[1%] top-[68%] z-[4] h-auto w-[14%] max-w-24 lg:top-[74%]" />}
          {c.note && <Burst tilt={-12} className="absolute left-[84%] top-[-2%] z-[4] hidden h-24 w-24 text-[1.55rem] sm:grid lg:left-[86%] lg:top-[3%] lg:h-28 lg:w-28 lg:text-[1.9rem]">{c.note}</Burst>}
        </div>
      </div>
    </section>
  );
}
const TILT = [-6, 5, -3, 7, -5, 4], SIZE = [118, 126, 114, 128, 122, 116];
export function CategoryStickers({ cats }: { cats: CategoryDTO[] }) {
  return (
    <section aria-label="Shop by category" className="wrap pt-12 lg:pt-14">
      <ul className="grid grid-cols-3 gap-x-2 gap-y-8 lg:grid-cols-6">
        {cats.map((c, i) => <li key={c.id}><Link href={`/categories/${c.slug}`} className="sticker-link mx-auto flex max-w-48 flex-col items-center gap-3 rounded-lg text-center"><Sticker name={c.sticker ?? "sun"} size={SIZE[i % 6]} tilt={TILT[i % 6]} eager className="h-auto w-[clamp(5.25rem,24vw,8rem)]" /><span className="font-display text-base font-extrabold leading-tight tracking-tight text-ink sm:text-[1.1875rem]">{c.shortName}</span></Link></li>)}
      </ul>
    </section>
  );
}
export function Fresh({ c, items }: { c: C; items: CardDTO[] }) {
  return <section className="wrap pt-20 lg:pt-24"><div className="mb-7 flex items-end justify-between gap-4"><h2 className="t-h2">{c.heading}<Sparks /></h2><ViewAll href="/shop?sort=newest" /></div><ProductGrid items={items} className="lg:grid-cols-4 md:max-lg:[&>li:nth-child(n+7)]:hidden" /></section>;
}
/** Four occasions as an uneven spread; the sheets run off the edges on purpose. */
export function Collections({ c, list }: { c: C; list: { c: CollectionDTO; items: CardDTO[] }[] }) {
  const area = ["lg:col-span-5 lg:row-span-2 lg:min-h-[43.5rem]", "lg:col-span-7", "lg:col-span-4", "lg:col-span-3"];
  return (
    <section className="wrap pt-20 lg:pt-28">
      <h2 className="t-h2 mb-7">{c.heading}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:gap-5">
        {list.slice(0, 4).map(({ c: k, items }, i) => {
          const tall = i === 0, wide = i === 1, im = (n: number) => items[n]?.images[1] ?? items[n]?.images[0];
          return (
            <Link key={k.id} href={`/collections/${k.slug}`} className={cx("group lift panel relative flex min-h-[21rem] flex-col overflow-hidden p-6 transition-[translate,box-shadow] duration-200 lg:p-8", area[i], list.length < 4 && i > 0 && "lg:col-span-7")} style={{ backgroundColor: k.tint }}>
              <span className={cx("relative z-10 block", wide ? "max-w-[17rem] sm:max-w-[42%] lg:max-w-[15rem]" : "max-w-[19rem]")}>
                <span className={cx("block font-display font-extrabold leading-none tracking-tight text-ink [text-wrap:balance]", tall ? "text-[clamp(2rem,1.4rem+2.2vw,3.5rem)]" : "text-[clamp(1.6rem,1.3rem+.9vw,2.15rem)]")}>{k.name}</span>
                <span className="mt-2.5 block text-ink/85">{k.tagline}</span>
              </span>
              <span aria-hidden="true" className={cx("pointer-events-none absolute transition-transform duration-300 ease-(--ease-paper) group-hover:-translate-y-2", tall ? "inset-x-0 bottom-0 h-[54%] lg:h-[60%]" : wide ? "bottom-0 right-0 h-[54%] w-full sm:h-full sm:w-[58%]" : "inset-x-0 bottom-0 h-[48%] lg:h-[42%]")}>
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
    <section className="wrap pt-20 lg:pt-28">
      <div className="mb-7 flex items-end justify-between gap-4"><h2 className="t-h2">{heading}</h2><ViewAll href="/shop" /></div>
      <div className="grid gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-[1.18fr_1fr] lg:gap-x-8">
        <div>{big && <ProductCard p={first} feature sizes="(min-width: 1024px) 52vw, 94vw" />}</div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5">{rest.slice(0, 4).map((p) => <li key={p.id} className="min-w-0"><ProductCard p={p} sizes="(min-width: 1024px) 21vw, 48vw" /></li>)}</ul>
      </div>
    </section>
  );
}
/** The receipt is real arithmetic: every line is what the printable costs on its own today. */
export function BundlePromo({ c, bundle, items }: { c: C; bundle: ProductDTO; items: CardDTO[] }) {
  const each = items.reduce((s, i) => s + i.price, 0), save = each - bundle.price, m = (n: number) => formatMoney(n, bundle.currency), im = bundle.images[0];
  return (
    <section className="wave-t wave-b mt-20 bg-butter lg:mt-28">
      <div className="wrap grid items-center gap-x-16 gap-y-10 py-16 lg:grid-cols-[1.25fr_1fr] lg:py-24">
        <div>
          <h2 className="t-h1 max-w-[10em]">{c.heading}</h2>
          <p className="mt-4 max-w-md text-[1.0625rem] text-ink">{c.body}</p>
          {im && <Link href={productPath(bundle)} aria-label={bundle.name} className="panel relative mt-9 block max-w-2xl bg-white p-2 shadow-large sm:p-3 lg:-rotate-[1.2deg]"><Picture image={im} alt={im.alt} sizes="(min-width: 1024px) 48vw, 92vw" className="h-auto w-full rounded-[1.125rem]" />{save > 0 && <Ticket top="Save" className="absolute -right-3 -top-9 w-32 sm:-right-8 sm:w-40">{m(save)}</Ticket>}</Link>}
        </div>
        <div className="receipt-cut mx-auto w-full max-w-md lg:rotate-[1.6deg]">
          <div className="receipt px-6 pb-9 pt-7 sm:px-8">
            <h3 className="t-h3">{bundle.name}</h3>
            <p className="mt-1 text-muted">{items.length} printables, one download page</p>
            <dl className="mt-5 border-y-2 border-dashed border-line py-3">{items.map((i) => <div key={i.id} className="flex justify-between gap-4 py-1.5"><dt className="min-w-0">{i.name}</dt><dd className="shrink-0 tabular-nums">{m(i.price)}</dd></div>)}</dl>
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
    <section className="wrap pt-20 lg:pt-28">
      <h2 className="t-h2">{c.heading}</h2>
      <ol className="mt-9 grid gap-x-10 gap-y-9 md:grid-cols-3">{STEPS.map(([s, t, b], i) => <li key={s} className="flex items-start gap-5 md:block"><Sticker name={s} size={92} tilt={[-6, 4, -3][i]} className="h-auto w-20 shrink-0 md:w-[5.75rem]" /><div><h3 className="t-h3 md:mt-4">{i + 1}. {t}</h3><p className="mt-1.5 max-w-xs text-muted">{b}</p></div></li>)}</ol>
      <p className="mt-9 text-[1.0625rem] font-semibold text-ink">Everything here is a digital product. No physical item will be shipped.</p>
    </section>
  );
}
export function Freebies({ c, items }: { c: C; items: CardDTO[] }) {
  return (
    <section className="wave-t wave-b mt-20 bg-mint lg:mt-28">
      <div className="wrap grid items-center gap-10 py-16 lg:grid-cols-[1fr_1.35fr] lg:py-20">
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
  return <section className="wrap pt-20 lg:pt-28"><h2 className="t-h2 mb-8">{c.heading}</h2><ul className="grid gap-x-10 gap-y-9 md:grid-cols-3">{list.map((r) => <li key={r.id}><Stars n={r.rating} />{r.body && <blockquote className="mt-2 text-[1.0625rem]">{r.body}</blockquote>}<p className="mt-2 text-sm text-muted">{r.name}, about <Link className="link" href={`/products/${r.productSlug}`}>{r.productName}</Link></p></li>)}</ul></section>;
}
