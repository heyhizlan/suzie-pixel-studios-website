"use client";
import { useActionState } from "react";
import { contact } from "@/app/actions";
import { Submit } from "@/components/ui/submit";
import { Turnstile } from "@/components/ui/turnstile";
import { useShop } from "./shop-provider";
export function ContactForm({ order, siteKey }: { order: string; siteKey: string | null }) {
  const [s, act] = useActionState(contact, null), { user, ready } = useShop();
  if (s?.ok) return <div role="status" className="self-start rounded-2xl bg-mint p-7"><h2 className="t-h3">Note sent</h2><p className="mt-2">We will reply to the email address you gave.</p></div>;
  return <form key={String(ready)} action={act} className="grid gap-5"><div className="grid gap-5 sm:grid-cols-2"><div><label className="label" htmlFor="c-name">Name</label><input id="c-name" name="name" className="field" required maxLength={80} autoComplete="name" defaultValue={user?.firstName} /></div><div><label className="label" htmlFor="c-email">Email address</label><input id="c-email" name="email" type="email" className="field" required autoComplete="email" defaultValue={user?.email} /></div></div><div><label className="label" htmlFor="c-order">Order number (if you have one)</label><input id="c-order" name="order" className="field max-w-60" maxLength={40} defaultValue={order} placeholder="SPS-10001" /></div><div><label className="label" htmlFor="c-msg">Message</label><textarea id="c-msg" name="message" className="field min-h-44" required minLength={5} maxLength={4000} /></div><input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px" />{s?.error && <p role="alert" className="font-semibold text-brick">{s.error}</p>}<Turnstile siteKey={siteKey} /><Submit className="btn btn-primary justify-self-start" pending="Sending…">Send note</Submit></form>;
}
