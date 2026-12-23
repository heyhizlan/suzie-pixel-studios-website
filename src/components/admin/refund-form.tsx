"use client";
import { useState } from "react";
import { orderOp } from "@/app/admin-actions";
import { formatMoney } from "@/lib/money";
import { ActionForm, Field } from "./form";
export function RefundForm({ id, currency, items, left }: { id: string; currency: string; items: { id: string; name: string; left: number }[]; left: number }) {
  const [scope, setScope] = useState("all"), [sel, setSel] = useState<string[]>([]), sum = scope === "all" ? left : items.filter((i) => sel.includes(i.id)).reduce((s, i) => s + i.left, 0);
  return (
    <ActionForm action={orderOp} save={sum ? `Refund ${formatMoney(sum, currency)}` : "Refund"} className="grid gap-4 rounded-lg bg-[#f6f7fc] p-4" keep={false}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="refund" />
      <fieldset className="grid gap-1"><legend className="label">What to refund</legend>{[["all", "Everything that is left"], ["some", "Only some printables"]].map(([v, l]) => <label key={v} className="flex min-h-9 items-center gap-2.5"><input type="radio" name="scope" value={v} className="check" checked={scope === v} onChange={() => setScope(v)} />{l}</label>)}
        {scope === "some" && <div className="ml-8">{items.map((i) => <label key={i.id} className="flex min-h-9 items-center gap-2.5"><input type="checkbox" name="items" value={i.id} className="check" checked={sel.includes(i.id)} disabled={!i.left} onChange={() => setSel((s) => s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id])} /><span className="flex-1">{i.name}</span><span>{formatMoney(i.left, currency)}</span></label>)}</div>}</fieldset>
      <Field label="Reason (only you see this)" name="reason" maxLength={300} />
      <label className="flex gap-3"><input type="checkbox" name="sure" className="check mt-0.5" /><span>I understand the customer gets the money back and loses access to these downloads. This cannot be undone.</span></label>
    </ActionForm>
  );
}
