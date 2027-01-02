import Link from "next/link";
import type { NavGroup } from "./header";
import type { StoreSettings } from "@/server/catalog";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";

import { CurrencyPicker, type CurrencyChoice } from "./currency-picker";
import { NewsletterForm } from "./newsletter";

const HELP = [["Questions", "/faq"], ["Contact", "/contact"], ["Printing guides", "/guides"], ["Licensing", "/licensing"], ["Refund policy", "/refunds"]];
const YOU = [["Suzie+ membership", "/suzie-plus"], ["Your account", "/account"], ["My downloads", "/account/downloads"], ["Orders", "/account/orders"], ["Wishlist", "/wishlist"], ["About the studio", "/about"]];
/** Folded on a phone, so the footer is one screen there. Always open from tablet up. */
const Col = ({ title, links }: { title: string; links: string[][] }) => <details className="phone-fold max-sm:border-b max-sm:border-white/25"><summary className="flex list-none items-center justify-between text-white max-sm:min-h-12 [&::-webkit-details-marker]:hidden"><h2 className="text-lg tracking-tight text-white">{title}</h2><Icon name="chevron" size={19} className="sm:hidden" /></summary><ul className="max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4 max-sm:pb-3 sm:mt-2">{links.map(([l, h]) => <li key={h}><Link href={h} className="inline-flex min-h-11 items-center font-medium leading-tight text-white decoration-white decoration-2 underline-offset-4 hover:underline sm:min-h-9">{l}</Link></li>)}</ul></details>;
const MARKS: Record<string, React.ReactNode> = {
  Instagram: <><rect x="3" y="3" width="18" height="18" rx="5.500" /><circle cx="12" cy="12" r="4.200" /><path d="M17 7h.01" /></>,
  Facebook: <><rect x="3" y="3" width="18" height="18" rx="5.500" /><path d="M13 21v-9.500c0-2 1-3 3-3M10 13h5.500" /></>,
  Pinterest: <><circle cx="12" cy="12" r="9.200" /><path d="M10 20l2.300-10M9 12.500c-1-3 1-5.200 3.400-5.200 2.300 0 3.900 1.700 3.300 4.100-.6 2.500-3.200 3.400-4.200 1.900" /></>,
};
const Social = ({ name }: { name: string }) => <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">{MARKS[name]}</svg>;
export function Footer({ groups, store, turnstileKey, currency }: { groups: NavGroup[]; currency: CurrencyChoice; store: StoreSettings; turnstileKey: string | null }) {
  const social = ([["Pinterest", store.pinterest], ["Instagram", store.instagram], ["Facebook", store.facebook]] as const).filter(([, u]) => /^https:\/\//.test(u));
  return (
    <footer className="relative mt-14 sm:mt-24 text-ink">
      <div className="grid-paper wave-t wave-b"><div className="wrap pb-12 pt-12 sm:pb-20 sm:pt-16 lg:pb-24 lg:pt-24">
        <div className="grid gap-x-16 gap-y-7 sm:gap-y-12 lg:grid-cols-[1.15fr_1.6fr]">
          <div>
            <p className="max-w-md font-display text-[clamp(1.6rem,1.3rem+1.2vw,2.4rem)] font-extrabold leading-[1.05] tracking-tight [text-wrap:balance]">New printables, now and then. Never a flood.</p>
            <NewsletterForm turnstileKey={turnstileKey} />
          </div>
          <div className="grid gap-x-8 gap-y-9 max-sm:gap-y-0 max-sm:border-t max-sm:border-white/25 sm:grid-cols-3">
            <Col title="Shop" links={[...groups.slice(0, 7).map((g) => [g.name, `/categories/${g.slug}`]), ["Bundles", "/bundles"], ["Free printables", "/free-printables"]]} />
            <Col title="Help" links={HELP} />
            <Col title="You" links={YOU} />
          </div>
        </div>
      </div></div>
      <div className="wrap pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="relative flex pt-9 sm:pt-12 lg:pt-16 items-end justify-between gap-6">
          <Link href="/" aria-label="Suzie Pixel Studio, home" className="block w-full max-w-[64rem]"><img src="/brand/wordmark.svg" alt="Suzie Pixel Studio" width={1505} height={383} className="h-auto w-full" /></Link>
          <Sticker name="pixel" size={200} tilt={4} className="-mb-2 hidden h-auto w-[clamp(7rem,14vw,14rem)] md:block" />
          <Sticker name="pencil" size={120} tilt={-14} className="absolute -top-12 right-2 z-10 w-20 sm:right-[8%] md:-top-16 md:w-28" />
        </div>
        <p className="mt-5 max-w-xl text-ink sm:mt-8">{store.tagline} Every product is a digital download.</p>
        <div className="mt-5 flex flex-col gap-x-8 gap-y-3 sm:mt-8 border-t-[3px] border-ink pt-5 text-sm text-ink md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {store.name}. Cards and digital wallets, handled by Stripe.</p>
          <CurrencyPicker {...currency} />
          <ul className="flex flex-wrap gap-x-6">
            {social.map(([l, u]) => <li key={l}><a href={u} rel="noopener" className="inline-flex min-h-9 items-center gap-2 font-bold decoration-tang decoration-[3px] underline-offset-4 hover:underline"><Social name={l} />{l}</a></li>)}
            {[["Privacy", "/privacy"], ["Terms", "/terms"]].map(([l, h]) => <li key={h}><Link href={h} className="inline-flex min-h-9 items-center decoration-tang decoration-[3px] underline-offset-4 hover:underline">{l}</Link></li>)}
          </ul>
        </div>
      </div>
    </footer>
  );
}
