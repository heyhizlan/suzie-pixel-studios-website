"use client";
import Link from "next/link";
import { useState } from "react";
import { bulkProducts } from "@/app/admin-actions";
import { StatusTag } from "@/components/shop/order-row";
import { formatMoney } from "@/lib/money";
import { Note, useSave } from "./form";
export interface ListRow { id: string; name: string; kind: string; status: string; image: string | null; category: string | null; price: number | null; sale: number | null; currency: string; files: number; items: number; sold: number; check: boolean; when: string | null; featured: boolean }
export function ProductList({ rows, statuses, categories, collections, empty }: { rows: ListRow[]; statuses: Record<string, [string, string]>; categories: [string, string][]; collections: [string, string][]; empty: string }) {
  const [sel, setSel] = useState<string[]>([]), [op, setOp] = useState(""), { state, pending, onSubmit } = useSave(bulkProducts), all = sel.length === rows.length && rows.length > 0;
  const [last, setLast] = useState(state);
  if (state !== last) { setLast(state); if (state?.ok) { setSel([]); setOp(""); } }
  if (!rows.length) return <div><Note state={state} className="mb-3 block" /><p className="rounded-lg bg-[#f6f7fc] px-5 py-6 text-muted">{empty}</p></div>;
  return (
    <form onSubmit={(e) => { const words: Record<string, string> = { archive: "Archive these products? They leave the shop. Customers who own them keep their downloads.", sale: "Put these on sale now?" }; if (words[op] && !confirm(words[op])) { e.preventDefault(); return; } onSubmit(e); }}>
      <div className="mb-3 flex min-h-12 flex-wrap items-center gap-2.5 rounded-lg bg-[#f6f7fc] px-3 py-2"><span className="text-[.9375rem] font-semibold text-ink">{sel.length ? `${sel.length} picked` : "Tick products to change several at once"}</span>
        {sel.length > 0 && <><select name="op" aria-label="What to do" value={op} onChange={(e) => setOp(e.target.value)} className="field min-h-10 w-auto py-1"><option value="">What to do</option><option value="publish">Publish</option><option value="draft">Move to drafts</option><option value="archive">Archive</option><option value="category">Add to a category</option><option value="collection">Add to a collection</option><option value="sale">Put on sale</option><option value="endsale">End sale</option></select>
          {op === "category" && <select name="category" aria-label="Category" className="field min-h-10 w-auto py-1">{categories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}{op === "collection" && <select name="collection" aria-label="Collection" className="field min-h-10 w-auto py-1">{collections.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}{op === "sale" && <input name="percent" inputMode="numeric" placeholder="Percent off" aria-label="Percent off" className="field min-h-10 w-32 py-1" />}
          <button className="btn btn-primary btn-sm" disabled={!op || pending}>{pending ? "Working…" : "Apply"}</button></>}<Note state={state} /></div>
      <div className="-mx-4 relative overflow-x-auto px-4 sm:mx-0 sm:px-0"><table className="tbl min-w-[46rem]"><thead><tr><th className="w-9"><label className="-m-2 grid min-h-11 min-w-11 place-items-center"><input type="checkbox" className="check" aria-label="Pick all on this page" checked={all} onChange={() => setSel(all ? [] : rows.map((r) => r.id))} /></label></th><th>Product</th><th>Status</th><th>Category</th><th className="num">Price</th><th className="num">Files</th><th className="num">Sold</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td><label className="-m-2 grid min-h-11 min-w-11 place-items-center"><input type="checkbox" name="ids" value={r.id} className="check" aria-label={`Pick ${r.name}`} checked={sel.includes(r.id)} onChange={() => setSel((s) => s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id])} /></label></td>
          <td><Link href={`/admin/products/${r.id}`} className="flex items-center gap-3 font-semibold text-ink hover:text-cobalt">{r.image ? <img src={r.image} alt="" loading="lazy" className="h-10 w-[3.125rem] shrink-0 rounded object-contain" /> : <span className="h-10 w-[3.125rem] shrink-0 rounded bg-line" />}<span className="line-clamp-2 max-w-md">{r.name}{r.kind === "bundle" && <span className="font-normal text-muted"> (bundle)</span>}{r.check && <span className="block text-sm font-normal text-brick">A picture needs checking</span>}</span></Link></td>
          <td><StatusTag status={r.status} map={statuses} />{r.when && <span className="block text-sm text-muted">{r.when}</span>}</td><td className="text-muted">{r.category ?? "None"}</td><td className="num">{r.price === null ? "None" : r.price === 0 ? "Free" : r.sale !== null ? <><span className="font-semibold">{formatMoney(r.sale, r.currency)}</span> <s className="text-muted">{formatMoney(r.price, r.currency)}</s></> : formatMoney(r.price, r.currency)}</td><td className={`num ${r.kind === "single" && !r.files ? "font-semibold text-brick" : ""}`}>{r.kind === "bundle" ? `${r.items} inside` : r.files || "None"}</td><td className="num">{r.sold}</td></tr>)}</tbody></table></div>
    </form>
  );
}
