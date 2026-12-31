"use client";
import Link from "next/link";
import { useState } from "react";
import type { CartDTO, CartLine } from "@/server/cart";
import { Icon } from "@/components/ui/icons";
import { formatMoney } from "@/lib/money";
import { productPath } from "@/lib/util";
import { useShop } from "./shop-provider";

export function Line({ l, large }: { l: CartLine; large?: boolean }) {
  const { remove } = useShop(), info = { id: l.productId, name: l.name, price: l.unit };
  return (
    <li className="grid grid-cols-[6.5rem_1fr_auto] gap-x-4 py-4 sm:grid-cols-[7.5rem_1fr_auto]">
      <Link href={productPath(l)} className="self-start overflow-hidden rounded-xl border-2 border-ink" style={{ background: l.background ?? "var(--color-beige)" }} tabIndex={-1} aria-hidden="true">
        {l.image && <img src={l.image} alt="" width={150} height={120} className="aspect-[5/4] w-full object-contain" />}
      </Link>
      <div className="min-w-0">
        <Link href={productPath(l)} className={`font-semibold leading-snug text-ink hover:text-rust ${large ? "sm:text-lg" : ""}`}>{l.name}</Link>
        <p className="mt-0.5 text-sm text-muted">{l.variantName} license{l.kind === "bundle" ? ", bundle" : ""}</p>
        {l.owned && <p className="mt-1 text-sm font-semibold text-brick">You already own this. Remove it to continue.</p>}
        {l.coveredBy && <p className="mt-1 text-sm font-semibold text-brick">Already part of the {l.coveredBy}.</p>}
        <button type="button" className="-ml-1 mt-1 inline-flex min-h-9 items-center gap-1 rounded px-1 text-sm font-semibold text-muted hover:text-brick" onClick={() => remove(l.variantId, info)} aria-label={`Remove ${l.name}`}><Icon name="trash" size={17} />Remove</button>
      </div>
      <p className="text-right font-bold text-ink">{formatMoney(l.unit, l.currency)}{l.list > l.unit && <s className="block text-sm font-normal text-muted">{formatMoney(l.list, l.currency)}</s>}</p>
    </li>
  );
}
export function CodeForm({ cart }: { cart: CartDTO }) {
  const { applyCode, busy } = useShop(), [v, setV] = useState("");
  if (cart.code) return <div><p className="flex items-center justify-between gap-3 rounded-lg bg-mint px-3.5 py-2 font-semibold text-ink"><span>Code {cart.code}</span><button type="button" className="min-h-9 text-sm underline underline-offset-2" onClick={() => { setV(""); void applyCode(null); }}>Remove code</button></p>{cart.codeMessage && <p role="alert" className="mt-1.5 text-sm font-semibold text-brick">{cart.codeMessage}</p>}</div>;
  return (
    <details className="group"><summary className="flex min-h-11 list-none items-center gap-1.5 font-semibold text-ink [&::-webkit-details-marker]:hidden">Add a discount code <Icon name="chevron" size={17} className="transition-transform group-open:rotate-180" /></summary>
      <form className="flex gap-2 pb-2 pt-1" onSubmit={(e) => { e.preventDefault(); if (v.trim()) void applyCode(v.trim()); }}><input className="field min-w-0 flex-1 uppercase" value={v} onChange={(e) => setV(e.target.value)} aria-label="Discount code" autoComplete="off" autoCapitalize="characters" maxLength={40} /><button className="btn btn-outline" disabled={busy || !v.trim()}>Apply</button></form>
    </details>
  );
}
export function Totals({ cart }: { cart: CartDTO }) {
  const m = (n: number) => formatMoney(n, cart.currency), [desc, gap] = cart.hint?.split("|") ?? [];
  return (
    <div>
      {desc && <p className="mb-3 rounded-lg bg-butter-soft px-3.5 py-2.5 text-sm text-ink"><strong>{desc}.</strong> You are {m(Number(gap))} away.</p>}
      <dl className="grid grid-cols-[1fr_auto] gap-y-1.5">
        <dt className="text-muted">Subtotal</dt><dd className="text-right">{m(cart.subtotal)}</dd>
        {cart.discount > 0 && <><dt className="text-leaf">Discount ({cart.appliedLabel})</dt><dd className="text-right font-semibold text-leaf">&minus;{m(cart.discount)}</dd></>}
        <dt className="text-muted">Tax</dt><dd className="text-right text-muted">Shown at payment, if any</dd>
        <dt className="mt-1 text-lg font-bold text-ink">Total</dt><dd className="mt-1 text-right text-lg font-bold text-ink">{m(cart.total)}</dd>
      </dl>
    </div>
  );
}
