"use client";
import Link from "next/link";
import { useState } from "react";
import type { LibraryItem } from "@/server/account";
import { Icon } from "@/components/ui/icons";
import { Markdown } from "@/components/ui/markdown";
import { Sticker } from "@/components/ui/sticker";
import { track } from "@/lib/client-analytics";
import { formatDate, plural } from "@/lib/util";
const size = (n: number | null) => (!n ? "" : n > 1048576 ? `, ${(n / 1048576).toFixed(1)} MB` : `, ${Math.max(1, Math.round(n / 1024))} KB`);
export function LibraryCard({ i, compact }: { i: LibraryItem; compact?: boolean }) {
  return (
    <li className="grid gap-x-6 gap-y-4 border-t border-line py-6 sm:grid-cols-[11rem_1fr]">
      <div className="self-start overflow-hidden rounded-(--radius-card)" style={{ background: i.background ?? "var(--color-beige)" }}>{i.image && <img src={i.image} alt="" width={240} height={192} className="aspect-[5/4] w-full object-contain" loading="lazy" />}</div>
      <div className="min-w-0">
        <h2 className="t-h3">{i.live ? <Link className="hover:text-rust" href={`/${i.kind === "bundle" ? "bundles" : "products"}/${i.slug}`}>{i.name}</Link> : i.name}</h2>
        <p className="mt-1 text-sm text-muted">{i.source === "plus" ? "Suzie+ member access" : i.source === "free" ? "Free printable, claimed" : i.source === "admin" ? "Added by the studio" : "Bought"} {formatDate(i.since)}{i.orderId && <>, order <Link className="underline underline-offset-2 hover:text-rust" href={`/account/orders/${i.orderId}`}>{i.orderNumber}</Link></>}{i.license === "extended" && ", school-wide license"}</p>
        {i.updatedSince && <p className="mt-2 inline-block rounded bg-butter px-2 py-0.5 text-sm font-semibold text-ink">Updated since your last download</p>}
        <ul className="mt-3 grid gap-2">
          {i.files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {f.ready ? <a href={`/api/downloads/${f.id}`} download={f.type !== "Link" || undefined} target={f.type === "Link" ? "_blank" : undefined} rel="noopener" onClick={() => track("file_download", { file_name: f.label, file_extension: f.type.toLowerCase() })} className="btn btn-primary btn-sm"><Icon name={f.type === "Link" ? "external" : "download"} size={19} />{i.files.length === 1 ? (f.type === "Link" ? "Open template" : "Download") : f.label}</a>
                : <p className="rounded-lg bg-blush px-3.5 py-2 text-[.9375rem] text-ink"><strong>{f.label}</strong> is not available right now. We can see that and will fix it. <Link href="/contact" className="link">Tell us if it is urgent</Link>.</p>}
              {f.ready && <span className="text-sm text-muted">{i.files.length === 1 ? `${f.label.replace(f.type, "").trim() || f.label}, ` : ""}{f.type}{size(f.size)}</span>}
            </li>
          ))}
          {!i.files.length && <li className="text-muted">The files for this one are being prepared.</li>}
        </ul>
        {!compact && (i.howTo || i.printing) && <details className="group mt-3"><summary className="flex min-h-11 list-none items-center gap-1.5 font-semibold text-rust [&::-webkit-details-marker]:hidden">How to use and print <Icon name="chevron" size={17} className="transition-transform group-open:rotate-180" /></summary><div className="max-w-prose pb-2">{i.files.map((f) => f.instructions).filter((x, k, a) => x && a.indexOf(x) === k).map((x) => <p key={x} className="mb-3">{x}</p>)}<Markdown text={[i.howTo, i.printing].filter(Boolean).join("\n\n")} /></div></details>}
      </div>
    </li>
  );
}
export function Library({ items }: { items: LibraryItem[] }) {
  const [q, setQ] = useState(""), [type, setType] = useState("");
  const types = [...new Set(items.flatMap((i) => i.format))].sort(), shown = items.filter((i) => (!q || `${i.name} ${i.orderNumber ?? ""}`.toLowerCase().includes(q.toLowerCase())) && (!type || i.format === type));
  if (!items.length) return <div className="mt-7 flex flex-col items-start gap-6 rounded-2xl bg-peach p-8 sm:flex-row sm:items-center"><Sticker name="printer" size={124} tilt={-6} eager /><div><h2 className="t-h3">Nothing to print yet</h2><p className="mt-2 max-w-md">Everything you buy or claim lands here, and stays here. A free one is a good way to start.</p><p className="mt-4 flex flex-wrap gap-3"><Link href="/free-printables" className="btn btn-primary">Browse free printables</Link><Link href="/shop" className="btn btn-outline">Shop all</Link></p></div></div>;
  return (
    <>
      {items.length > 3 && <div className="mt-6 flex flex-wrap gap-3"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your downloads" aria-label="Search your downloads" className="field max-w-sm flex-1 basis-60" />{types.length > 1 && <select value={type} onChange={(e) => setType(e.target.value)} aria-label="File format" className="field w-auto"><option value="">All formats</option>{types.map((t) => <option key={t}>{t}</option>)}</select>}</div>}
      <p role="status" className="mt-4 text-muted">{plural(shown.length, "printable")}</p>
      {shown.length ? <ul className="mt-2">{shown.map((i) => <LibraryCard key={i.productId} i={i} />)}</ul> : <p className="mt-6">Nothing matches. <button type="button" className="link" onClick={() => { setQ(""); setType(""); }}>Show everything</button></p>}
    </>
  );
}
