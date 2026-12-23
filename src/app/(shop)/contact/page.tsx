import type { Metadata } from "next";
import { ContactForm } from "@/components/shop/contact-form";
import { Crumbs } from "@/components/shop/crumbs";
import { Sticker } from "@/components/ui/sticker";
import { getSettings } from "@/server/catalog";
import { env } from "@/server/env";
export const metadata: Metadata = { title: "Contact", description: "Ask about an order, a file or a custom idea.", alternates: { canonical: "/contact" } };
export default async function Contact({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { store } = await getSettings();
  return <div className="wrap pt-8 lg:pt-12"><Crumbs trail={[["Contact", "/contact"]]} /><div className="mt-4 grid gap-x-20 gap-y-8 lg:grid-cols-[1fr_1.2fr]"><div><h1 className="t-h1">Send a note</h1><p className="mt-4 max-w-md text-[1.0625rem]">Trouble with a file, a question about a license, or a printable you wish existed. It all lands in the same small inbox.</p>{store.supportEmail && <p className="mt-3"><a className="link" href={`mailto:${store.supportEmail}`}>{store.supportEmail}</a></p>}<Sticker name="envelope" size={150} tilt={-8} eager className="mt-8 hidden lg:block" /></div><ContactForm order={((await searchParams).order ?? "").slice(0, 40)} siteKey={env.turnstile()?.siteKey ?? null} /></div></div>;
}
