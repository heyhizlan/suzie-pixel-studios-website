"use client";
import { useState } from "react";
import { saveDiscount } from "@/app/admin-actions";
import { ActionForm, Check, Field, Op, Picker, Select, type PickerItem } from "./form";
export interface DiscountValues { id?: string; code: string; description: string; kind: string; value: string; automatic: boolean; active: boolean; min: string; startsAt: string; endsAt: string; max: string; perCustomer: string; scope: string; categories: string[]; items: string[] }
export function DiscountForm({ d, currency, timezone, categories, products }: { d: DiscountValues; currency: string; timezone: string; categories: [string, string][]; products: PickerItem[] }) {
  const [auto, setAuto] = useState(d.automatic), [kind, setKind] = useState(d.kind), [scope, setScope] = useState(d.scope);
  return (
    <ActionForm action={saveDiscount} className="grid max-w-3xl gap-6" save={d.id ? "Save discount" : "Create discount"} extra={d.id && <Op action={saveDiscount} fields={{ id: d.id, op: "delete" }} className="btn btn-danger btn-sm" confirm="Delete this discount?">Delete</Op>}>
      {d.id && <input type="hidden" name="id" value={d.id} />}
      <Check name="automatic" label="Apply on its own, no code needed" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
      <div className="grid gap-5 sm:grid-cols-2">{!auto && <Field label="Code" name="code" required defaultValue={d.code} placeholder="HELLO10" maxLength={30} />}<Field label={auto ? "What customers see" : "Note for yourself"} name="description" defaultValue={d.description} maxLength={120} placeholder={auto ? "$3 off when you spend $25" : ""} /></div>
      <div className="grid gap-5 sm:grid-cols-3"><Select label="Type" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} options={[["percent", "Percent off"], ["fixed", "Amount off"]]} /><Field label={kind === "percent" ? "Percent" : `Amount in ${currency}`} name="value" required inputMode="decimal" defaultValue={d.value} /><Field label={`Minimum spend in ${currency}`} name="min" inputMode="decimal" defaultValue={d.min} hint="Empty means none." /></div>
      <div className="grid gap-5 sm:grid-cols-2"><Field label={`Starts (${timezone})`} name="startsAt" type="datetime-local" defaultValue={d.startsAt} /><Field label="Ends" name="endsAt" type="datetime-local" defaultValue={d.endsAt} /></div>
      <div className="grid gap-5 sm:grid-cols-2"><Field label="Total uses" name="max" inputMode="numeric" defaultValue={d.max} hint="Empty means no limit." /><Field label="Uses per customer" name="perCustomer" inputMode="numeric" defaultValue={d.perCustomer} hint="Empty means no limit." /></div>
      <Select label="Applies to" name="scope" value={scope} onChange={(e) => setScope(e.target.value)} options={[["all", "Everything"], ["categories", "Some categories"], ["products", "Some products"]]} />
      {scope === "categories" && <fieldset className="grid sm:grid-cols-2"><legend className="label">Categories</legend>{categories.map(([v, l]) => <label key={v} className="flex min-h-9 items-center gap-2.5"><input type="checkbox" name="categories" value={v} className="check" defaultChecked={d.categories.includes(v)} />{l}</label>)}</fieldset>}
      {scope === "products" && <Picker name="items" label="Products" items={products} value={d.items} />}
      <Check name="active" label="Switched on" defaultChecked={d.active} />
    </ActionForm>
  );
}
