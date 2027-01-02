"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CardDTO } from "@/server/catalog";
import { Icon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { Sticker } from "@/components/ui/sticker";
import { Dialog } from "@/components/ui/dialog";
import { cx, plural } from "@/lib/util";
import { CurrencyPicker, type CurrencyChoice } from "./currency-picker";
import { useShop } from "./shop-provider";
import { SearchOverlay } from "./search-overlay";
import { CartDrawer } from "./cart-drawer";
import { ProductThumb } from "./product-image";
import { Price } from "./product-card";
import { productPath } from "@/lib/util";

export interface NavGroup { slug: string; name: string; sticker: string | null; children: { slug: string; name: string }[] }
const navIcons = { "Suzie+": "star", Classroom: "book", Celebrations: "party", Bundles: "layers", Freebies: "gift" } as const;

function NavLabel({ label }: { label: string }) {
  return (
    <span className="scribble py-1">
      {label}
      <svg aria-hidden="true" viewBox="0 0 120 15" preserveAspectRatio="none">
        <path pathLength="1" d="M2 10Q40 1 115 5C125 6 81 6 58 9Q18 15 29 12T103 10" />
      </svg>
    </span>
  );
}

const LINKS = [["Classroom", "/categories/classroom-resources"], ["Celebrations", "/categories/celebrations"], ["Bundles", "/bundles"], ["Freebies", "/free-printables"], ["Suzie+", "/suzie-plus"]] as const;

function MemberFreebies({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="relative rounded-card bg-mint px-5 py-5 text-ink">
      <Sticker name="gift" size={66} tilt={10} className="absolute right-3 top-3" />
      <p className="pr-16 font-display text-2xl leading-tight tracking-tight">Monthly freebies</p>
      <p className="mt-2 max-w-[24ch] pr-4 text-base leading-snug">{signedIn ? "Download new free printables every month." : "Become a member for free and download new printables every month."}</p>
      <Link href={signedIn ? "/free-printables" : "/register?next=/free-printables"} className="btn btn-primary mt-4">{signedIn ? "Browse freebies" : "Register now"} <Icon name="arrow" size={18} /></Link>
    </div>
  );
}

export function Header({ groups, featured, currency }: { groups: NavGroup[]; currency: CurrencyChoice; featured: { name: string; slug: string; items: CardDTO[] } | null }) {
  const path = usePathname(), { cart, user, setBagOpen, pulse, ready } = useShop();
  const [mega, setMega] = useState<false | "hover" | "click">(false);
  const [menu, setMenu] = useState(false), [search, setSearch] = useState(false);
  const root = useRef<HTMLElement>(null), t = useRef<ReturnType<typeof setTimeout>>(undefined), trigger = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState(path);
  if (seen !== path) { setSeen(path); setMega(false); setMenu(false); setSearch(false); }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clearTimeout(t.current);
        if (trigger.current?.getAttribute("aria-expanded") === "true") trigger.current.focus();
        setMega(false);
      }
      if (e.key === "/" && !/^(input|textarea|select)$/i.test((e.target as HTMLElement).tagName)) { e.preventDefault(); setSearch(true); }
    };
    const out = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) { clearTimeout(t.current); setMega(false); }
    };
    addEventListener("keydown", key); addEventListener("pointerdown", out);
    return () => { clearTimeout(t.current); removeEventListener("keydown", key); removeEventListener("pointerdown", out); };
  }, []);
  const hover = (open: boolean) => (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(t.current);
    t.current = setTimeout(() => setMega((current) => open ? current || "hover" : false), open ? 90 : 220);
  };
  const toggleMega = () => {
    clearTimeout(t.current);
    // A first click after hovering should keep the menu open.
    setMega((current) => current === "click" ? false : "click");
  };
  const nav = "relative inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-[.9375rem] xl:text-[1.0313rem] font-bold text-ink";
  const here = (h: string) => path === h && "here";
  const count = <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 rotate-6 place-items-center rounded-[5px] border-2 border-ink bg-tang px-0.5 text-xs font-extrabold leading-none text-ink"><span key={pulse} className={pulse ? "pop" : undefined}>{cart.count}</span></span>;

  return (<>
    <header ref={root} className="nav-float">
      <a href="#main" className="sr-only z-50 rounded-md bg-ink px-4 py-2 font-semibold text-white focus:not-sr-only focus:pointer-events-auto focus:absolute focus:left-6 focus:top-3">Skip to content</a>
      <div className="wrap"><div className="nav-pill gap-x-1 pl-2 pr-3 min-[22rem]:gap-x-2 min-[22rem]:pl-3 min-[22rem]:pr-4 lg:flex-wrap lg:gap-x-3 lg:pl-7 lg:pr-5 xl:gap-x-3">
        <button type="button" className="icon-btn shrink-0 lg:hidden" aria-label="Open menu" aria-haspopup="dialog" onClick={() => setMenu(true)}><Icon name="menu" size={25} /></button>
        <Link href="/" className="nav-home rounded-md lg:shrink-0" aria-label="Suzie Pixel Studio, home"><Logo className="h-[1.875rem] w-auto object-contain min-[22rem]:h-9 lg:h-[2.75rem]" /></Link>
        <nav aria-label="Main" className="hidden lg:contents">
          <div className="contents" onPointerEnter={hover(true)} onPointerLeave={hover(false)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMega(false); }}>
            <button ref={trigger} type="button" className={cx(nav, "ml-auto", here("/shop"))} aria-expanded={!!mega} aria-controls="mega" onClick={toggleMega}><Icon name="grid" size={17} className="hidden min-[76rem]:block" /><NavLabel label="Shop all" /> <Icon name="chevron" size={17} weight={2.6} className={cx("transition-transform", mega && "rotate-180")} /></button>
            <div id="mega" inert={!mega} className="nav-mega">
              <div className="nav-mega-body">
                <div className="nav-mega-scroll grid grid-cols-[1fr_clamp(17rem,28vw,22rem)] items-start gap-8 border-t border-line pb-8 pl-1 pr-3 pt-6 xl:gap-14">
                  <div className="grid grid-cols-3 gap-x-8 gap-y-7 xl:grid-cols-4">
                    {groups.map((g) => (
                      <div key={g.slug}>
                        <Link href={`/categories/${g.slug}`} className="font-display text-[1.1875rem] font-extrabold tracking-tight text-ink decoration-tang decoration-[3px] underline-offset-4 hover:underline">{g.name}</Link>
                        <ul className="mt-1.5">{g.children.map((c) => <li key={c.slug}><Link href={`/categories/${c.slug}`} className="block py-1 text-[.9375rem] text-muted hover:text-rust">{c.name}</Link></li>)}</ul>
                      </div>
                    ))}
                    <Link href="/shop" className="view-all self-end">Browse everything <Icon name="arrow" size={18} /></Link>
                  </div>
                  <div className="grid gap-6">
                    <MemberFreebies signedIn={!!user} />
                    {featured && (
                      <div>
                        <Link href={`/collections/${featured.slug}`} className="font-display text-[1.1875rem] font-extrabold tracking-tight text-ink decoration-tang decoration-[3px] underline-offset-4 hover:underline">{featured.name}</Link>
                        <ul className="mt-3 grid gap-3">
                          {featured.items.slice(0, 3).map((p) => (
                            <li key={p.id}><Link href={productPath(p)} className="group/card grid grid-cols-[6.5rem_1fr] items-center gap-3.5"><ProductThumb images={p.images} fit={p.fit} focus={p.focus} background={p.background} name={p.name} sizes="104px" hover={false} /><span className="min-w-0"><span className="line-clamp-2 text-[.9375rem] font-semibold leading-snug text-ink group-hover/card:text-rust">{p.name}</span><Price price={p.price} was={p.was} currency={p.currency} className="mt-0.5 text-sm" /></span></Link></li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="mr-auto flex items-center gap-2 xl:gap-3">
            {LINKS.map(([label, href]) => <Link key={href} href={href} className={cx(nav, here(href), label === "Suzie+" && "text-rust!")} aria-current={path === href ? "page" : undefined}><Icon name={navIcons[label]} size={18} className="hidden min-[76rem]:block" /><NavLabel label={label} /></Link>)}
          </div>
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:ml-0 lg:gap-1">
          <button type="button" className="icon-btn" aria-label="Search" aria-haspopup="dialog" onClick={() => setSearch(true)}><Icon name="search" /></button>
          <Link href={user ? "/account" : "/login"} className="icon-btn hidden sm:inline-grid" aria-label={user ? "Your account" : "Sign in"}><Icon name="user" /></Link>
          <button type="button" className="icon-btn relative" aria-label={`Open bag, ${plural(cart.count, "item")}`} aria-haspopup="dialog" onClick={() => setBagOpen(true)}><Icon name="bag" />{ready && cart.count > 0 && count}</button>
        </div>
      </div></div>
    </header>

      <Dialog open={menu} onClose={() => setMenu(false)} kind="drawer left" className="sm:max-w-md" label="Menu">
        <div className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
          <div className="flex h-[4.25rem] shrink-0 items-center justify-between px-4"><Logo className="h-9 w-auto" /><button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setMenu(false)}><Icon name="close" /></button></div>
          <nav aria-label="Menu" className="flex-1 overflow-y-auto px-4 pb-6">
            <Link href="/shop" className="flex min-h-13 items-center font-display text-2xl font-extrabold text-ink">Shop all</Link>
            {groups.map((g) => (
              <details key={g.slug} name="menu" className="group border-t border-line">
                <summary className="flex min-h-13 list-none items-center gap-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">{g.sticker && <Sticker name={g.sticker} size={34} />}<span className="flex-1">{g.name}</span><Icon name="chevron" size={19} className="transition-transform group-open:rotate-180" /></summary>
                <ul className="pb-3 pl-[2.875rem]">
                  <li><Link href={`/categories/${g.slug}`} className="flex min-h-11 items-center font-semibold text-rust">Everything in {g.name}</Link></li>
                  {g.children.map((c) => <li key={c.slug}><Link href={`/categories/${c.slug}`} className="flex min-h-11 items-center text-muted">{c.name}</Link></li>)}
                </ul>
              </details>
            ))}
            <ul className="border-t border-line pt-2">{([["Bundles", "/bundles"], ["Freebies", "/free-printables"], ["Suzie+", "/suzie-plus"]] as const).map(([l, h]) => <li key={h}><Link href={h} className="flex min-h-12 items-center gap-3 font-semibold text-ink"><Icon name={navIcons[l]} size={20} />{l}</Link></li>)}</ul>
            {!user && <div className="my-3"><MemberFreebies signedIn={false} /></div>}
            <CurrencyPicker {...currency} className="mt-2 w-full border-t border-line pt-4 text-ink" />
          </nav>
          <div className="grid grid-cols-2 gap-2.5 border-t-[3px] border-ink p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"><Link href={user ? "/account" : "/login"} className="btn btn-primary">{user ? "Your account" : "Sign in"}</Link><Link href="/wishlist" className="btn btn-outline">Wishlist</Link></div>
        </div>
      </Dialog>
      <SearchOverlay open={search} onClose={() => setSearch(false)} categories={groups.map((g) => ({ slug: g.slug, name: g.name, sticker: g.sticker }))} />
      <CartDrawer />
  </>);
}
