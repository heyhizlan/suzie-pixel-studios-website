import Link from "next/link";
import type { NavGroup } from "./header";
import type { StoreSettings } from "@/server/catalog";
import { Sticker } from "@/components/ui/sticker";
import { Logo } from "@/components/ui/logo";
import { CurrencyPicker, type CurrencyChoice } from "./currency-picker";
import { NewsletterForm } from "./newsletter";

const HELP = [["Questions", "/faq"], ["Contact", "/contact"], ["Printing guides", "/guides"], ["Licensing", "/licensing"], ["Refund policy", "/refunds"]];
const YOU = [["Your account", "/account"], ["My downloads", "/account/downloads"], ["Orders", "/account/orders"], ["Wishlist", "/wishlist"], ["About the studio", "/about"]];
const Col = ({ title, links }: { title: string; links: string[][] }) => <div><h2 className="font-sans text-base font-bold tracking-normal text-white [font-stretch:100%]">{title}</h2><ul className="mt-2">{links.map(([l, h]) => <li key={h}><Link href={h} className="inline-flex min-h-9 items-center text-[.9375rem] text-white/90 hover:text-butter hover:underline">{l}</Link></li>)}</ul></div>;
export function Footer({ groups, store, turnstileKey, currency }: { groups: NavGroup[]; currency: CurrencyChoice; store: StoreSettings; turnstileKey: string | null }) {
  const social = ([["Pinterest", store.pinterest], ["Instagram", store.instagram], ["Facebook", store.facebook]] as const).filter(([, u]) => /^https:\/\//.test(u));
  return (
    <footer className="on-cobalt relative mt-24 bg-cobalt text-white">
      <div className="wrap pb-[max(2rem,env(safe-area-inset-bottom))] pt-14 lg:pt-20">
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1.15fr_1.6fr]">
          <div>
            <p className="max-w-md font-display text-[clamp(1.6rem,1.3rem+1.2vw,2.4rem)] font-extrabold leading-[1.05] tracking-tight [text-wrap:balance]">New printables, now and then. Never a flood.</p>
            <NewsletterForm turnstileKey={turnstileKey} />
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3">
            <Col title="Shop" links={[...groups.slice(0, 7).map((g) => [g.name, `/categories/${g.slug}`]), ["Bundles", "/bundles"], ["Free printables", "/free-printables"]]} />
            <Col title="Help" links={HELP} />
            <Col title="You" links={YOU} />
          </div>
        </div>
        <div className="relative mt-16 flex items-end justify-between gap-6">
          <Link href="/" aria-label="Suzie Pixel Studio, home" className="block w-full max-w-[64rem]"><Logo white className="h-auto w-full" /></Link>
          <Sticker name="bear" size={168} tilt={7} className="mb-1 hidden h-auto w-[clamp(6rem,11vw,11rem)] md:block" />
          <Sticker name="pencil" size={120} tilt={-14} className="absolute -top-20 right-0 w-20 sm:right-[8%] md:-top-24 md:w-28" />
        </div>
        <p className="mt-8 max-w-xl text-white/90">{store.tagline} Every product is a digital download.</p>
        <div className="mt-8 flex flex-col gap-x-8 gap-y-3 border-t border-white/25 pt-5 text-sm text-white/90 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {store.name}. Cards and digital wallets, handled by Stripe.</p>
          <CurrencyPicker {...currency} dark />
          <ul className="flex flex-wrap gap-x-6">
            {social.map(([l, u]) => <li key={l}><a href={u} rel="noopener" className="inline-flex min-h-9 items-center font-semibold hover:text-butter hover:underline">{l}</a></li>)}
            {[["Privacy", "/privacy"], ["Terms", "/terms"]].map(([l, h]) => <li key={h}><Link href={h} className="inline-flex min-h-9 items-center hover:text-butter hover:underline">{l}</Link></li>)}
          </ul>
        </div>
      </div>
    </footer>
  );
}
