"use client";
import { saveCategory } from "@/app/admin-actions";
import { STICKERS, Sticker } from "@/components/ui/sticker";
import { useState } from "react";
import { ActionForm, Check, Field, Op, Select } from "./form";
export interface CatRow { id: string; slug: string; name: string; short_name: string | null; description: string; sticker: string | null; parent_id: string | null; position: number; is_visible: boolean; seo_title: string | null; seo_description: string | null; count: number }
export function CategoryForm({ c, parents }: { c?: CatRow; parents: [string, string][] }) {
  const [st, setSt] = useState(c?.sticker ?? "");
  return (
    <ActionForm action={saveCategory} save={c ? "Save category" : "Add category"} clear={!c} className="grid gap-4 rounded-lg bg-[#f6f7fc] p-4" extra={c && <Op action={saveCategory} fields={{ id: c.id, name: c.name, op: "delete" }} className="btn btn-danger btn-sm" confirm={`Delete "${c.name}"? Its printables stay in the shop, without this category.`}>Delete</Op>}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Name" name="name" required defaultValue={c?.name} maxLength={80} aria-label={`Name ${c?.slug ?? "new"}`} /><Field label="Short name for the homepage" name="shortName" defaultValue={c?.short_name ?? ""} maxLength={40} aria-label={`Short name ${c?.slug ?? "new"}`} /></div>
      <Field label="Description" name="description" area rows={2} defaultValue={c?.description} aria-label={`Description ${c?.slug ?? "new"}`} hint="Shown at the top of the category page." />
      <div className="grid gap-4 sm:grid-cols-3"><Select label="Inside" name="parent" defaultValue={c?.parent_id ?? ""} options={[["", "Main category"], ...parents.filter(([id]) => id !== c?.id)]} /><Field label="Web address" name="slug" defaultValue={c?.slug} aria-label={`Address ${c?.slug ?? "new"}`} /><Field label="Order" name="position" inputMode="numeric" defaultValue={c?.position} aria-label={`Order ${c?.slug ?? "new"}`} /></div>
      <fieldset><legend className="label">Sticker</legend><div className="flex flex-wrap gap-1.5">{STICKERS.map((s) => <label key={s} className="cursor-pointer rounded-lg border-2 border-transparent p-1 has-checked:border-cobalt has-checked:bg-white has-focus-visible:outline-3 has-focus-visible:outline-cobalt" title={s}><input type="radio" name="sticker" value={s} aria-label={s} className="sr-only" checked={st === s} onChange={() => setSt(s)} /><Sticker name={s} size={44} /></label>)}</div></fieldset>
      <Check name="visible" label="Show in the shop" defaultChecked={c?.is_visible ?? true} />
      <details><summary className="min-h-9 font-semibold text-cobalt">Search engines</summary><div className="mt-2 grid gap-4"><Field label="Search title" name="seoTitle" defaultValue={c?.seo_title ?? ""} aria-label={`Search title ${c?.slug ?? "new"}`} /><Field label="Search description" name="seoDescription" area rows={2} defaultValue={c?.seo_description ?? ""} aria-label={`Search description ${c?.slug ?? "new"}`} /></div></details>
    </ActionForm>
  );
}
