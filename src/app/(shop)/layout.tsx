import Link from "next/link";
import { headers } from "next/headers";
import { Header } from "@/components/shop/header";
import { PromoBar } from "@/components/shop/promo-bar";
import { Footer } from "@/components/shop/footer";
import { ShopProvider } from "@/components/shop/shop-provider";
import { Analytics } from "@/components/shop/consent";
import { JsonLd } from "@/components/shop/json-ld";
import { getCollections, getSettings, listProducts } from "@/server/catalog";
import { visitorCurrency } from "@/server/currency";
import { demoAllowed, env, siteUrl } from "@/server/env";
import { navGroups } from "@/server/nav";
import { runtimeEnv } from "@/lib/runtime-env";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [groups, collections, { store }, { current, options }] = await Promise.all([navGroups(), getCollections(), getSettings(), visitorCurrency()]), currency = { current, options };
  const pick = collections[0], items = pick ? (await listProducts({ collection: pick.slug, perPage: 3 })).items : [];
  const demo = demoAllowed() && env.stripe().mode === "demo", path = (await headers()).get("x-path") ?? "";
  const same = [store.pinterest, store.instagram, store.facebook].filter((u) => u.startsWith("https://"));
  return (
    <ShopProvider>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: store.name, url: siteUrl(), logo: `${siteUrl()}/brand/logo.svg`, ...(same.length ? { sameAs: same } : {}) }} />
      {demo && process.env.HIDE_DEMO_BAR !== "true" && !path.startsWith("/checkout") && <p className="bg-ink px-4 py-1.5 text-center text-[.8125rem] text-white">Local demo with sample products. No real payments. <Link href="/dev/mailbox" className="font-semibold underline underline-offset-2">Demo mailbox</Link></p>}
      <PromoBar />
      <Header groups={groups} currency={currency} featured={pick ? { name: pick.name, slug: pick.slug, items } : null} />
      <main id="main" tabIndex={-1} className="min-h-[60vh] pt-(--nav) outline-none">{children}</main>
      <Footer groups={groups} currency={currency} store={store} turnstileKey={env.turnstile()?.siteKey ?? null} />
      <Analytics gaId={runtimeEnv("NEXT_PUBLIC_GA_ID") ?? null} />
    </ShopProvider>
  );
}
