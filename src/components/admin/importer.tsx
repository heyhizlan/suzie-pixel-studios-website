"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { importRows, noteImageResult, startImport } from "@/app/admin-actions";
import type { ImportResult } from "@/server/admin/import";
import { FIELDS, foreignCurrency, guessMapping, parseCsv, toRows, type ImportRow, type Known, type Mapping } from "@/lib/etsy-csv";
import { uploadImage } from "@/lib/image-resize";
import { isCode } from "@/lib/currencies";
import { formatMoney } from "@/lib/money";
import { plural } from "@/lib/util";
const COL = Object.keys(FIELDS).filter((k) => k !== "images") as (keyof Omit<Mapping, "images">)[];
export function Importer({ known, categories, currency, rates }: { known: Known; categories: { slug: string; name: string }[]; currency: string; rates: Record<string, number> }) {
  const [file, setFile] = useState<{ name: string; head: string[]; rows: string[][] } | null>(null), [map, setMap] = useState<Mapping | null>(null), [err, setErr] = useState(""), [edits, setEdits] = useState<Record<number, Partial<ImportRow> & { skip?: boolean }>>({}), [page, setPage] = useState(0), [show, setShow] = useState("all"), [rate, setRate] = useState("");
  const [done, setDone] = useState(0), [busy, setBusy] = useState(false), [res, setRes] = useState<{ id: string; list: ImportResult[] } | null>(null);
  const slugs = useMemo(() => categories.map((c) => c.slug), [categories]);
  const foreign = file && map ? foreignCurrency(file.rows, map, currency) : undefined;
  const rows = useMemo(() => (file && map ? toRows(file.rows, map, slugs, known, currency, foreign && Number(rate) > 0 ? { from: foreign, rate: Number(rate) } : undefined).map((r) => ({ ...r, ...edits[r.row] }) as ImportRow & { skip?: boolean }) : []), [file, map, slugs, known, currency, foreign, rate, edits]);
  const read = async (f?: File) => {
    setErr(""); setRes(null); setEdits({}); setPage(0); setRate("");
    if (!f) return;
    if (f.size > 20e6) return setErr("That file is larger than 20 MB. Check that it is the listings export.");
    const all = parseCsv(await f.text());
    if (all.length < 2) return setErr("No rows found. In Etsy, go to Shop Manager, Settings, Options, Download data, and use the listings CSV.");
    if (all.length > 5001) return setErr("That is more than 5,000 rows. Split the file first.");
    setFile({ name: f.name, head: all[0], rows: all.slice(1) }); const m = guessMapping(all[0]), from = foreignCurrency(all.slice(1), m, currency); setMap(m); if (from && rates[from]) setRate(String(rates[from]));
  };
  const go = rows.filter((r) => !r.errors.length && !r.duplicate && !r.skip), bad = rows.filter((r) => r.errors.length), dup = rows.filter((r) => r.duplicate && !r.errors.length), warn = rows.filter((r) => r.warnings.length && !r.errors.length && !r.duplicate);
  const list = show === "bad" ? bad : show === "dup" ? dup : show === "warn" ? warn : rows, per = 25, view = list.slice(page * per, page * per + per);
  const edit = (row: number, v: object) => setEdits((e) => ({ ...e, [row]: { ...e[row], ...v } }));
  const start = async () => {
    setBusy(true); setErr("");
    const out: ImportResult[] = []; let id = res?.id ?? "";
    try {
      id ||= (await startImport(file!.name)).id;
      const send = res ? go.filter((r) => res.list.some((x) => x.row === r.row && x.status === "failed") || !res.list.some((x) => x.row === r.row)) : [...go, ...bad];
      if (res) out.push(...res.list.filter((x) => !send.some((r) => r.row === x.row)));
      setDone(0);
      for (let i = 0; i < send.length; i += 20) { out.push(...(await importRows(id, send.slice(i, i + 20)))); setDone(Math.min(1, (i + 20) / send.length)); }
    } catch { setErr("The connection dropped. Press the button again, finished rows are not added twice."); }
    setRes({ id, list: out }); setBusy(false);
  };
  if (res && !busy) {
    const n = (s: string) => res.list.filter((r) => r.status === s), failed = n("failed");
    return <div><h2 className="a-h2">{err ? "Stopped part way" : "Import finished"}</h2>{err && <p role="alert" className="mt-2 font-semibold text-brick">{err}</p>}<p role="status" className="mt-2">{plural(n("imported").length, "draft")} added, {n("skipped").length + dup.length} already in the shop, {failed.length} not added.</p>
      {failed.length > 0 && <ul className="mt-4 max-h-72 overflow-y-auto border-y border-line">{failed.map((r) => <li key={r.row} className="border-b border-line py-2">Row {r.row}: {rows.find((x) => x.row === r.row)?.sourceTitle.slice(0, 80) || "No title"}. <strong className="text-brick">{r.message}</strong></li>)}</ul>}
      <p className="mt-5 flex flex-wrap gap-3">{res.id && <Link href={`/admin/import/${res.id}`} className="btn btn-primary btn-sm">Next: add the pictures</Link>}{(err || failed.length > 0) && <button type="button" className="btn btn-outline btn-sm" onClick={start}>Try the rest again</button>}<Link href="/admin/products?status=draft" className="btn btn-outline btn-sm">See the drafts</Link></p></div>;
  }
  return (
    <div>
      <label className="block max-w-xl"><span className="label">Listings CSV</span><input type="file" accept=".csv,text/csv" className="field cursor-pointer file:mr-4 file:rounded-md file:border-0 file:bg-peach file:px-3 file:py-1 file:font-semibold file:text-ink" onChange={(e) => read(e.target.files?.[0])} /></label>
      {err && <p role="alert" className="mt-3 max-w-xl font-semibold text-brick">{err}</p>}
      {file && map && <>
        <h2 className="a-h2 mt-9">Match the columns</h2><p className="mt-1 text-[.9375rem] text-muted">Filled in for a normal Etsy export. Change one only if it looks wrong below.</p>
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">{COL.map((k) => <label key={k}><span className="label">{FIELDS[k]}</span><select className="field min-h-10 py-1.5" value={map[k]} onChange={(e) => setMap({ ...map, [k]: +e.target.value })}><option value={-1}>Not in this file</option>{file.head.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}</select></label>)}<p className="self-end pb-2 text-[.9375rem]">{plural(map.images.length, "picture column")} found</p></div>
        {foreign && <><h2 className="a-h2 mt-9">Convert the prices</h2><p className="mt-1 max-w-xl text-[.9375rem] text-muted">This file is priced in {foreign} and the shop sells in {currency}. {isCode(foreign) ? `Shoppers paying in ${foreign} get exactly the price in the file.` : ""} The price in {currency} is worked out with this rate and rounded to the nearest half. You can change any of them later.</p><label className="mt-4 block max-w-60"><span className="label">1 {currency} in {foreign}</span><input className="field" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(",", ".").trim())} /></label></>}
        <h2 className="a-h2 mt-9">Check the rows</h2>
        <div className="mt-2 flex flex-wrap gap-x-5 border-b border-line">{([["all", `All (${rows.length})`], ["warn", `Worth a look (${warn.length})`], ["dup", `Already in the shop (${dup.length})`], ["bad", `Cannot be added (${bad.length})`]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={show === v} onClick={() => { setShow(v); setPage(0); }} className="min-h-11 border-b-[3px] border-transparent font-semibold text-muted aria-pressed:border-tang aria-pressed:text-ink">{l}</button>)}</div>
        <div className="relative overflow-x-auto"><table className="tbl min-w-[60rem]"><thead><tr><th>Add</th><th className="w-[34%]">Name in the shop</th><th>Category</th><th className="num">Price</th><th className="num">Pictures</th><th>Notes</th></tr></thead><tbody>{view.map((r) => <tr key={r.row}><td><input type="checkbox" className="check" aria-label={`Add row ${r.row}`} disabled={!!r.errors.length || r.duplicate} checked={!r.errors.length && !r.duplicate && !r.skip} onChange={() => edit(r.row, { skip: !r.skip })} /></td><td><input aria-label={`Name for row ${r.row}`} className="field min-h-10 py-1.5" value={r.name} maxLength={200} onChange={(e) => edit(r.row, { name: e.target.value })} /><span className="mt-1 line-clamp-1 text-sm text-muted" title={r.sourceTitle}>{r.sourceTitle || "No title"}</span></td><td><select aria-label={`Category for row ${r.row}`} className="field min-h-10 py-1.5" value={r.category} onChange={(e) => edit(r.row, { category: e.target.value })}><option value="">Pick one</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></td><td className="num">{r.price === null ? "None" : formatMoney(r.price, currency)}{r.currency !== currency && r.sourcePrice !== null && <span className="block text-sm text-muted">{formatMoney(r.sourcePrice, r.currency)}</span>}</td><td className="num">{r.images.length}</td><td className="text-sm">{r.errors.map((e) => <span key={e} className="block font-semibold text-brick">{e}</span>)}{r.duplicate && <span className="block">Already in the shop</span>}{!r.duplicate && r.warnings.map((w) => <span key={w} className="block text-muted">{w}</span>)}</td></tr>)}</tbody></table></div>
        {list.length > per && <p className="mt-3 flex items-center gap-3"><button type="button" className="btn btn-outline btn-sm" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>Page {page + 1} of {Math.ceil(list.length / per)}<button type="button" className="btn btn-outline btn-sm" disabled={(page + 1) * per >= list.length} onClick={() => setPage(page + 1)}>Next</button></p>}
        <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-4 border-t border-line bg-white py-4"><button type="button" className="btn btn-primary" disabled={busy || !go.length} onClick={start}>{busy ? `Adding… ${Math.round(done * 100)}%` : `Add ${plural(go.length, "draft")}`}</button><p className="max-w-md text-sm text-muted">Nothing goes live. Every product arrives as a draft, and its Etsy title and description are kept for reference. Etsy links and Etsy download steps are taken out of the descriptions.</p></div>
      </>}
    </div>
  );
}
export interface BatchRow { id: string; title: string; productId: string | null; images: number; done: number; error: string | null; urls: string[] }
export function PictureImport({ rows }: { rows: BatchRow[] }) {
  const router = useRouter(), [sure, setSure] = useState(false), [busy, setBusy] = useState(""), stop = useRef(false), [bad, setBad] = useState<string[]>([]), left = rows.filter((r) => r.productId && r.done < r.images), total = left.reduce((s, r) => s + r.images - r.done, 0);
  const go = async () => {
    stop.current = false; const errs: string[] = []; let n = 0;
    for (const r of left) {
      let done = r.done, error: string | null = null;
      for (let i = r.done; i < r.images; i++) {
        if (stop.current) break;
        setBusy(`Picture ${++n} of ${total}`);
        try { const x = await fetch(`/api/admin/import-image?row=${r.id}&i=${i}`); if (!x.ok) throw new Error(((await x.json().catch(() => null)) as { error?: string } | null)?.error ?? "Could not be fetched"); await uploadImage(r.productId!, await x.blob(), { name: r.urls[i].split("/").pop() || "picture.jpg", alt: r.title.slice(0, 200), sourceUrl: r.urls[i] }); done = i + 1; } catch (e) { error = (e as Error).message; break; }
      }
      await noteImageResult(r.id, done, error); if (error) errs.push(`${r.title.slice(0, 60)}: ${error}`);
      if (stop.current || errs.length > 4) break;
    }
    setBad(errs); setBusy(""); router.refresh();
  };
  if (!left.length) return <p className="rounded-lg bg-mint px-4 py-3 font-semibold text-ink">All the pictures from this file are in.</p>;
  return <div className="max-w-2xl rounded-xl bg-peach p-5"><p>{plural(total, "picture")} for {plural(left.length, "product")} still to copy from your Etsy listings. This runs in your browser, one at a time, so keep the page open. Each one is marked to check for a watermark.</p><label className="mt-4 flex cursor-pointer gap-3"><input type="checkbox" className="check mt-0.5" checked={sure} onChange={(e) => setSure(e.target.checked)} /><span className="font-semibold text-ink">These are my own pictures and I want to copy them from Etsy</span></label><p className="mt-4 flex items-center gap-4">{busy ? <><button type="button" className="btn btn-outline btn-sm" onClick={() => { stop.current = true; }}>Stop</button><span role="status" className="font-semibold">{busy}</span></> : <button type="button" className="btn btn-primary btn-sm" disabled={!sure} onClick={go}>Copy the pictures</button>}</p>{bad.length > 0 && <ul role="alert" className="mt-4 text-[.9375rem] text-brick">{bad.map((b) => <li key={b}>{b}</li>)}</ul>}</div>;
}
