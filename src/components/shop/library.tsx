"use client";
import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { registerLicense, type FormState } from "@/app/actions";
import type { LibraryItem } from "@/server/account";
import { Icon } from "@/components/ui/icons";
import { Markdown } from "@/components/ui/markdown";
import { Sticker } from "@/components/ui/sticker";
import { Submit } from "@/components/ui/submit";
import { solveTurnstile } from "@/components/ui/turnstile";
import { track } from "@/lib/client-analytics";
import { BULK_MAX, cx, formatDate, plural, projectNames } from "@/lib/util";
const size = (n: number | null) => (!n ? "" : n > 1048576 ? `, ${(n / 1048576).toFixed(1)} MB` : `, ${Math.max(1, Math.round(n / 1024))} KB`);
type File = LibraryItem["files"][number];

function ProjectField({ projects, value, onChange }: { projects: string[]; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return <div className="min-w-0 flex-1 basis-60"><label className="label" htmlFor={id}>What project is this for?</label><input id={id} name="project" list={`${id}-l`} value={value} onChange={(e) => onChange(e.target.value)} className="field" required maxLength={80} autoComplete="off" placeholder="Room 12 welcome wall" /><datalist id={`${id}-l`}>{projects.map((p) => <option key={p} value={p} />)}</datalist></div>;
}
function RegisterForm({ productId, projects }: { productId: string; projects: string[] }) {
  const [project, setProject] = useState(""), [s, act] = useActionState(async (p: FormState, f: FormData) => { const r = await registerLicense(p, f); if (r?.ok) setProject(""); return r; }, null);
  return <form action={act}><input type="hidden" name="productId" value={productId} /><div className="flex max-w-xl flex-wrap items-end gap-3"><ProjectField projects={projects} value={project} onChange={setProject} /><Submit pending="Registering…">Register license</Submit></div>{s && <p role={s.ok ? "status" : "alert"} className={cx("mt-2 font-semibold", s.ok ? "text-leaf" : "text-brick")}>{s.ok ? s.note : s.error}</p>}</form>;
}
/** Free claims pass a bot check on every download. Anything paid for is a plain link. */
function DownloadButton({ f, only, check }: { f: File; only: boolean; check: string | null }) {
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), href = `/api/downloads/${f.id}`, link = f.type === "Link";
  const inside = <><Icon name={link ? "external" : "download"} size={19} />{only ? (link ? "Open template" : "Download") : f.label}</>;
  const count = () => track("file_download", { file_name: f.label, file_extension: f.type.toLowerCase() });
  if (!check) return <a href={href} download={!link || undefined} target={link ? "_blank" : undefined} rel="noopener" onClick={count} className="btn btn-primary btn-sm">{inside}</a>;
  return <div><button type="button" disabled={busy} className="btn btn-primary btn-sm" onClick={async (e) => {
    const box = e.currentTarget.nextElementSibling as HTMLElement;
    setBusy(true); setFailed(false);
    try { const token = await solveTurnstile(box, check); count(); window.open(`${href}?check=${encodeURIComponent(token)}`, "_self"); } catch { setFailed(true); }
    setBusy(false);
  }}>{busy ? "Checking…" : inside}</button><div />{failed && <p role="alert" className="mt-2 text-sm font-semibold text-brick">The bot check did not finish. Try again, or reload the page.</p>}</div>;
}
function Bulk({ items, projects }: { items: LibraryItem[]; projects: string[] }) {
  const [picked, setPicked] = useState(() => items.slice(0, BULK_MAX).map((i) => i.productId)), [project, setProject] = useState("");
  const [s, act] = useActionState(async (p: FormState, f: FormData) => {
    const r = await registerLicense(p, f);
    if (r?.ok) { track("file_download", { file_name: "bulk", file_extension: "zip" }); window.open(`/api/downloads/bulk?items=${f.getAll("productId").join(",")}`, "_self"); }
    return r;
  }, null);
  const full = picked.length >= BULK_MAX;
  return (
    <details className="group mt-6 rounded-2xl bg-mint px-5 py-3">
      <summary className="flex min-h-11 list-none items-center gap-2 font-semibold text-ink [&::-webkit-details-marker]:hidden"><Icon name="download" size={19} />Download in bulk <Icon name="chevron" size={17} className="ml-auto transition-transform group-open:rotate-180" /></summary>
      <form action={act} className="grid gap-4 pt-2 pb-3">
        <p>One project name, one ZIP. Each printable gets its own license for that project.{items.length > BULK_MAX && ` Up to ${BULK_MAX} at a time.`}</p>
        <fieldset><legend className="sr-only">Printables to download</legend>
          <div className="mb-1 flex flex-wrap items-center gap-x-5"><span role="status" className="text-sm font-semibold">{picked.length} of {items.length} picked</span><button type="button" className="link min-h-11 text-sm" onClick={() => setPicked(picked.length ? [] : items.slice(0, BULK_MAX).map((i) => i.productId))}>{picked.length ? "Clear" : items.length > BULK_MAX ? `Pick the first ${BULK_MAX}` : "Pick all"}</button></div>
          <div className="grid max-h-72 gap-x-6 overflow-y-auto sm:grid-cols-2">{items.map((i) => { const on = picked.includes(i.productId); return <label key={i.productId} className="flex min-h-11 cursor-pointer items-center gap-3 py-1"><input type="checkbox" name="productId" value={i.productId} className="check shrink-0" checked={on} disabled={!on && full} onChange={() => setPicked(on ? picked.filter((x) => x !== i.productId) : [...picked, i.productId])} /><span className="min-w-0">{i.name}</span></label>; })}</div>
        </fieldset>
        <div className="flex max-w-xl flex-wrap items-end gap-3"><ProjectField projects={projects} value={project} onChange={setProject} /><Submit disabled={!picked.length} pending="Registering…">Register and download</Submit></div>
        {s && <p role={s.ok ? "status" : "alert"} className={cx("font-semibold", s.ok ? "text-ink" : "text-brick")}>{s.ok ? `${s.note} Your ZIP is on its way.` : s.error}</p>}
      </form>
    </details>
  );
}
export function LibraryCard({ i, compact, siteKey, projects }: { i: LibraryItem; compact?: boolean; siteKey: string | null; projects: string[] }) {
  const ready = i.files.some((f) => f.ready), registered = i.licenses.length > 0;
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
              {f.ready ? registered ? <DownloadButton f={f} only={i.files.length === 1} check={i.paid ? null : siteKey} /> : <span className="text-ink">{f.label}</span>
                : <p className="rounded-lg bg-blush px-3.5 py-2 text-[.9375rem] text-ink"><strong>{f.label}</strong> is not available right now. We can see that and will fix it. <Link href="/contact" className="link">Tell us if it is urgent</Link>.</p>}
              {f.ready && <span className="text-sm text-muted">{registered && i.files.length === 1 ? `${f.label.replace(f.type, "").trim() || f.label}, ` : ""}{f.type}{size(f.size)}</span>}
            </li>
          ))}
          {!i.files.length && <li className="text-muted">The files for this one are being prepared.</li>}
        </ul>
        {ready && !registered && <div className="mt-4"><RegisterForm productId={i.productId} projects={projects} /></div>}
        {registered && <details className="group mt-3"><summary className="flex min-h-11 list-none items-center gap-1.5 font-semibold text-rust [&::-webkit-details-marker]:hidden">{plural(i.licenses.length, "license")}, or add a new project <Icon name="chevron" size={17} className="transition-transform group-open:rotate-180" /></summary><ul className="mb-4 max-w-xl divide-y divide-line border-y border-line">{i.licenses.map((l) => <li key={l.number} className="flex flex-wrap justify-between gap-x-4 py-2"><span className="min-w-0 break-words font-semibold text-ink">{l.project}</span><span className="text-sm text-muted">{l.number}, {formatDate(l.since)}</span></li>)}</ul>{ready && <RegisterForm productId={i.productId} projects={projects} />}</details>}
        {!compact && (i.howTo || i.printing) && <details className="group mt-3"><summary className="flex min-h-11 list-none items-center gap-1.5 font-semibold text-rust [&::-webkit-details-marker]:hidden">How to use and print <Icon name="chevron" size={17} className="transition-transform group-open:rotate-180" /></summary><div className="max-w-prose pb-2">{i.files.map((f) => f.instructions).filter((x, k, a) => x && a.indexOf(x) === k).map((x) => <p key={x} className="mb-3">{x}</p>)}<Markdown text={[i.howTo, i.printing].filter(Boolean).join("\n\n")} /></div></details>}
      </div>
    </li>
  );
}
export function Library({ items, siteKey }: { items: LibraryItem[]; siteKey: string | null }) {
  const [q, setQ] = useState(""), [type, setType] = useState("");
  const types = [...new Set(items.flatMap((i) => i.format))].sort(), shown = items.filter((i) => (!q || `${i.name} ${i.orderNumber ?? ""}`.toLowerCase().includes(q.toLowerCase())) && (!type || i.format === type));
  const projects = projectNames(items), bulk = items.filter((i) => i.paid && i.files.some((f) => f.ready));
  if (!items.length) return <div className="mt-7 flex flex-col items-start gap-6 rounded-2xl bg-peach p-8 sm:flex-row sm:items-center"><Sticker name="printer" size={124} tilt={-6} eager /><div><h2 className="t-h3">Nothing to print yet</h2><p className="mt-2 max-w-md">Everything you buy or claim lands here, and stays here. A free one is a good way to start.</p><p className="mt-4 flex flex-wrap gap-3"><Link href="/free-printables" className="btn btn-primary">Browse free printables</Link><Link href="/shop" className="btn btn-outline">Shop all</Link></p></div></div>;
  return (
    <>
      {bulk.length > 1 && <Bulk items={bulk} projects={projects} />}
      {items.length > 3 && <div className="mt-6 flex flex-wrap gap-3"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your downloads" aria-label="Search your downloads" className="field max-w-sm flex-1 basis-60" />{types.length > 1 && <select value={type} onChange={(e) => setType(e.target.value)} aria-label="File format" className="field w-auto"><option value="">All formats</option>{types.map((t) => <option key={t}>{t}</option>)}</select>}</div>}
      <p role="status" className="mt-4 text-muted">{plural(shown.length, "printable")}</p>
      {shown.length ? <ul className="mt-2">{shown.map((i) => <LibraryCard key={i.productId} i={i} siteKey={siteKey} projects={projects} />)}</ul> : <p className="mt-6">Nothing matches. <button type="button" className="link" onClick={() => { setQ(""); setType(""); }}>Show everything</button></p>}
    </>
  );
}
