"use client";
import { CODES, convert, fxFor, type Rates } from "@/lib/currencies";
import { useState } from "react";
import { saveProduct } from "@/app/admin-actions";
import { Icon } from "@/components/ui/icons";
import { formatMoney, parseMoney } from "@/lib/money";
import { slugify } from "@/lib/util";
import { Check, Field, Note, Picker, Select, Tags, useSave, type PickerItem } from "./form";
export interface EditorProduct { id?: string; kind: "single" | "bundle"; slug: string; sku: string; name: string; shortDescription: string; description: string; status: string; publishAt: string; category: string; categories: string[]; collections: string[]; format: string; dimensions: string; pageCount: string; isEditable: boolean; software: string; included: string; howToUse: string; printing: string; licenseNote: string; faqs: string; ages: string[]; grades: string[]; occasions: string[]; tags: string[]; isFeatured: boolean; featuredRank: string; fit: string; focus: string; background: string; seoTitle: string; seoDescription: string; price: string; local: Record<string, string>; sale: string; saleFrom: string; saleTo: string; extended: boolean; extPrice: string; items: string[]; originalTitle: string }
interface Known { categories: { id: string; name: string; parent: string | null }[]; collections: { id: string; name: string }[]; ages: string[]; grades: string[]; occasions: string[]; tags: string[]; products: (PickerItem & { price: number })[]; currency: string; rates: Rates; timezone: string; site: string }
const Block = ({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) => <details open={open} className="group border-b border-line"><summary className="flex min-h-14 items-center"><h2 className="a-h2 flex-1">{title}</h2><Icon name="chevron" size={20} className="transition-transform group-open:rotate-180" /></summary><div className="grid gap-5 pb-7 pt-1">{children}</div></details>;
export function ProductEditor({ p, known, gaps, top }: { p: EditorProduct; known: Known; gaps: string[]; top?: React.ReactNode }) {
  const { state, pending, dirty, setDirty, onSubmit } = useSave(saveProduct), F = "product";
  const [name, setName] = useState(p.name), [slug, setSlug] = useState(p.slug), [status, setStatus] = useState(p.status), [ext, setExt] = useState(p.extended), [price, setPrice] = useState(p.price), [seo, setSeo] = useState([p.seoTitle, p.seoDescription, p.shortDescription]), [cat, setCat] = useState(p.category);
  const [cats, setCats] = useState(p.categories), bundle = p.kind === "bundle", mains = known.categories.filter((c) => !c.parent), sum = p.items.reduce((s, i) => s + (known.products.find((x) => x.id === i)?.price ?? 0), 0), now = parseMoney(price, known.currency);
  // After a save, show what was really stored: publishing can be held back, and addresses are tidied up.
  const [last, setLast] = useState(state);
  if (state !== last) { setLast(state); if (state?.ok) { setStatus(p.status); setSlug(p.slug); } }
  const auto = slugify(name), changed = () => setDirty(true);
  return (
    <div className="grid items-start gap-x-12 gap-y-8 xl:grid-cols-[1fr_20rem]" onChange={changed}>
      <div className="min-w-0">{top}
        <form id={F} onSubmit={onSubmit} className="mt-6 border-t border-line">
          {p.id && <input type="hidden" name="id" value={p.id} />}<input type="hidden" name="kind" value={p.kind} /><input type="hidden" name="focus" value={p.focus} />
          <Block title="Basics">
            <Field label="Name in the shop" name="name" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} hint={name.length > 60 ? "Short names read better on product cards. Around 60 characters is plenty." : undefined} />
            {p.originalTitle && <p className="-mt-2 text-sm text-muted">Etsy title: {p.originalTitle}</p>}
            <Field label="One-line description" name="shortDescription" maxLength={300} value={seo[2]} onChange={(e) => setSeo([seo[0], seo[1], e.target.value])} hint="Shown under the name on the product page." />
            <Field label="Full description" name="description" area rows={7} defaultValue={p.description} hint="Leave an empty line between paragraphs. Start a line with - for a list, ## for a heading, and use **two stars** for bold." />
          </Block>
          {bundle && <Block title="What is inside"><Picker name="items" label="Printables in this bundle" items={known.products.filter((x) => x.kind === "single")} value={p.items} hint="Customers get each of these in their downloads." />{sum > 0 && now !== null && <p className="text-[.9375rem]">Bought one by one: {formatMoney(sum, known.currency)}. {sum > now ? <strong className="text-leaf">Customers save {formatMoney(sum - now, known.currency)}.</strong> : <strong className="text-brick">The bundle costs as much as its parts, so no saving is shown.</strong>} <span className="text-muted">Updates after you save.</span></p>}</Block>}
          <Block title="Details buyers look for">
            <div className="grid gap-5 sm:grid-cols-3"><Field label="Format" name="format" defaultValue={p.format} hint="PDF, Canva template" /><Field label="Size" name="dimensions" defaultValue={p.dimensions} placeholder="US Letter and A4" /><Field label="Pages" name="pageCount" inputMode="numeric" defaultValue={p.pageCount} /></div>
            <Check name="isEditable" label="Customers can edit it" defaultChecked={p.isEditable} /><Field label="What people need to open or edit it" name="software" defaultValue={p.software} placeholder="A free Canva account" />
            <Field label="What is included, one per line" name="included" area rows={4} defaultValue={p.included} />
            <div className="grid gap-5 sm:grid-cols-2"><Tags label="Occasions" name="occasions" value={p.occasions} known={known.occasions} /><Tags label="Ages" name="ages" value={p.ages} known={known.ages} /><Tags label="Grades" name="grades" value={p.grades} known={known.grades} /><Tags label="Search words" name="tags" value={p.tags} known={known.tags} /></div>
          </Block>
          <Block title="Instructions and questions" open={false}>
            <Field label="How to use it" name="howToUse" area defaultValue={p.howToUse} hint="Start lines with 1. 2. 3. for numbered steps." /><Field label="Printing tips" name="printing" area defaultValue={p.printing} /><Field label="License note" name="licenseNote" area rows={3} defaultValue={p.licenseNote} hint="Empty uses the standard license text." />
            <Field label="Questions and answers" name="faqs" area rows={7} defaultValue={p.faqs} hint="Question on one line, the answer on the next. Leave an empty line before the next question." />
          </Block>
          <Block title="Search engines and address" open={false}>
            <Field label="Web address" name="slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={auto} hint={p.id && slug !== p.slug ? "The old address will send people to the new one." : `${known.site}/${bundle ? "bundles" : "products"}/${slugify(slug) || auto || "…"}`} />
            <Field label="Search title" name="seoTitle" maxLength={120} value={seo[0]} onChange={(e) => setSeo([e.target.value, seo[1], seo[2]])} /><Field label="Search description" name="seoDescription" area rows={3} maxLength={320} value={seo[1]} onChange={(e) => setSeo([seo[0], (e.target as unknown as HTMLTextAreaElement).value, seo[2]])} />
            <div className="rounded-lg bg-[#f6f7fc] p-4"><p className="text-sm text-muted">Preview in Google</p><p className="mt-1 text-lg text-[#1a0dab]">{(seo[0] || name || "Product name").slice(0, 60)}</p><p className="text-sm text-text">{(seo[1] || seo[2] || "The one-line description shows here.").slice(0, 160)}</p></div>
          </Block>
        </form>
      </div>
      <aside className="grid gap-6 rounded-xl bg-[#f6f7fc] p-5 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto" aria-label="Publishing and price">
        <div><button form={F} className="btn btn-primary w-full" disabled={pending}>{pending ? "Saving…" : p.id ? "Save changes" : "Create draft"}</button><Note state={state} className="mt-2 block" />{dirty && !pending && <p className="mt-2 text-sm text-muted">You have changes that are not saved.</p>}</div>
        <div className="grid gap-4"><Select form={F} label="Status" name="status" value={status} onChange={(e) => setStatus(e.target.value)} options={[["draft", "Draft"], ["published", "In the shop"], ["scheduled", "Go live later"], ["archived", "Archived"]]} />{status === "scheduled" && <Field form={F} label={`Goes live (${known.timezone})`} name="publishAt" type="datetime-local" defaultValue={p.publishAt} />}
          {p.id && gaps.length > 0 && <div className="rounded-lg bg-[#fff3c9] p-3.5 text-[.9375rem]"><p className="font-semibold text-ink">Before it can go live</p><ul className="pixel-list mt-1">{gaps.map((g) => <li key={g}>{g}</li>)}</ul></div>}</div>
        <div className="grid gap-4 border-t border-line pt-5"><Field form={F} label={`Price in ${known.currency}`} name="price" inputMode="decimal" required value={price} onChange={(e) => setPrice(e.target.value)} hint={now === 0 ? "This one is free." : undefined} />
          {now !== 0 && <details open={Object.keys(p.local).length > 0}><summary className="min-h-8 font-semibold text-cobalt">Prices in other currencies</summary><p className="mt-1 text-sm text-muted">Leave one empty to convert it from the price above.</p><div className="mt-2 grid gap-3">{CODES.filter((c) => c !== known.currency).map((c) => { const fx = fxFor(c, known.currency, known.rates); return <Field key={c} form={F} label={`Price in ${c}`} name={`local${c}`} inputMode="decimal" defaultValue={p.local[c]} placeholder={fx && now ? (convert(now, fx) / 100).toFixed(2) : undefined} hint={fx ? undefined : "Not offered. Add a rate in Settings first."} />; })}</div></details>}
          <details open={!!p.sale}><summary className="min-h-8 font-semibold text-cobalt">Sale</summary><div className="mt-2 grid gap-3"><Field form={F} label="Sale price" name="sale" inputMode="decimal" defaultValue={p.sale} hint="The normal price shows crossed out. Only use it for a real reduction." /><Field form={F} label="Starts (optional)" name="saleFrom" type="datetime-local" defaultValue={p.saleFrom} /><Field form={F} label="Ends (optional)" name="saleTo" type="datetime-local" defaultValue={p.saleTo} /></div></details>
          {!bundle && <><Check form={F} name="extended" label="Offer a school-wide license" checked={ext} onChange={(e) => setExt(e.target.checked)} />{ext && <Field form={F} label="School-wide price" name="extPrice" inputMode="decimal" defaultValue={p.extPrice} />}</>}</div>
        <div className="grid gap-4 border-t border-line pt-5"><Select form={F} label="Main category" name="category" value={cat} onChange={(e) => setCat(e.target.value)} options={[["", "None"], ...mains.flatMap((m) => [[m.id, m.name], ...known.categories.filter((c) => c.parent === m.id).map((c) => [c.id, `   ${c.name}`])] as [string, string][])]} />
          <details><summary className="min-h-8 font-semibold text-cobalt">Also show in{cats.length > 1 && ` (${cats.filter((c) => c !== cat).length})`}</summary><div className="mt-1 max-h-60 overflow-y-auto">{known.categories.map((c) => <label key={c.id} className="flex min-h-9 items-center gap-2.5 text-[.9375rem]"><input form={F} type="checkbox" name="categories" value={c.id} className="check" checked={cats.includes(c.id) || c.id === cat} disabled={c.id === cat} onChange={() => setCats((s) => s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id])} />{c.name}</label>)}</div></details>
          <fieldset><legend className="label">Collections</legend>{known.collections.map((c) => <label key={c.id} className="flex min-h-9 items-center gap-2.5 text-[.9375rem]"><input form={F} type="checkbox" name="collections" value={c.id} className="check" defaultChecked={p.collections.includes(c.id)} />{c.name}</label>)}</fieldset></div>
        <div className="grid gap-4 border-t border-line pt-5"><Check form={F} name="isFeatured" label="Studio favorite" hint="Shows first in the shop and on the homepage." defaultChecked={p.isFeatured} /><Field form={F} label="Order among favorites" name="featuredRank" inputMode="numeric" defaultValue={p.featuredRank} /><Field form={F} label="SKU (optional)" name="sku" defaultValue={p.sku} />
          <Select form={F} label="Pictures in the shop" name="fit" defaultValue={p.fit} options={[["contain", "Show all of it"], ["cover", "Fill the frame"]]} /><Field form={F} label="Background behind pictures" name="background" defaultValue={p.background} placeholder="#FFE3CF" pattern="#[0-9A-Fa-f]{6}" /></div>
      </aside>
    </div>
  );
}
