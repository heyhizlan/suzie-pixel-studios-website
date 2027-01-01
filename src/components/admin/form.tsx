"use client";
import { startTransition, useActionState, useEffect, useState } from "react";
import type { FormState } from "@/app/actions";
import { Icon, type IconName } from "@/components/ui/icons";
import { cx } from "@/lib/util";

type Action = (s: FormState, f: FormData) => Promise<FormState>;
/** Submits without React's automatic reset, so nothing typed is lost when a save is refused. */
export function useSave(action: Action) {
  const [state, dispatch, pending] = useActionState(action, null), [dirty, setDirty] = useState(false), [seen, setSeen] = useState<FormState>(null);
  if (state !== seen) { setSeen(state); if (state?.ok) setDirty(false); }
  useEffect(() => { if (!dirty) return; const stop = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", stop); return () => removeEventListener("beforeunload", stop); }, [dirty]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(f));
  };
  return { state, pending, dirty, setDirty, onSubmit };
}
export const Note = ({ state, className }: { state: FormState; className?: string }) => <span role={state && !state.ok ? "alert" : "status"} className={cx("text-[.9375rem] font-semibold", state?.ok ? "text-leaf" : "text-brick", className)}>{state?.ok ? state.note : state?.error}</span>;

export function ActionForm({ action, children, className, save = "Save", keep = true, extra, clear }: { action: Action; children: React.ReactNode; className?: string; save?: string; keep?: boolean; extra?: React.ReactNode; clear?: boolean }) {
  const { state, pending, setDirty, onSubmit } = useSave(action);
  return (
    <form onSubmit={(e) => { onSubmit(e); if (clear) e.currentTarget.reset(); }} onChange={() => keep && setDirty(true)} className={className}>
      {children}
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2"><button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Saving…" : save}</button>{extra}<Note state={state} /></div>
    </form>
  );
}
/** One button, one action. `confirm` asks first for anything that is hard to undo. */
export function Op({ action, fields = {}, children, className = "btn btn-outline btn-sm", confirm, icon, label, quiet }: { action: Action; fields?: Record<string, string>; children?: React.ReactNode; className?: string; confirm?: string; icon?: IconName; label?: string; quiet?: boolean }) {
  const [state, dispatch, pending] = useActionState(action, null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" className={className} disabled={pending} aria-label={label} title={label} onClick={() => { if (confirm && !window.confirm(confirm)) return; const f = new FormData(); Object.entries(fields).forEach(([k, v]) => f.set(k, v)); startTransition(() => dispatch(f)); }}>{icon && <Icon name={icon} size={18} />}{pending && !icon ? "Working…" : children}</button>
      {(!quiet || (state && !state.ok)) && state && <Note state={state} className="max-w-80" />}
    </span>
  );
}
export function Field({ label, name, hint, area, className, ...rest }: { label: string; name: string; hint?: string; area?: boolean; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name"> & { rows?: number }) {
  const id = `f-${name}-${rest.form ?? ""}${rest["aria-label"] ?? ""}`.replace(/[^\w-]/g, "");
  const p = { id, name, "aria-describedby": hint ? `${id}-h` : undefined, className: "field", ...rest } as object;
  return <div className={className}><label className="label" htmlFor={id}>{label}</label>{area ? <textarea {...p} /> : <input {...p} />}{hint && <p id={`${id}-h`} className="mt-1.5 text-sm text-muted">{hint}</p>}</div>;
}
export function Select({ label, name, options, hint, className, ...rest }: { label: string; name: string; hint?: string; options: [string, string][] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = `f-${name}-${String(rest.defaultValue ?? "")}`.replace(/[^\w-]/g, "");
  return <div className={className}><label className="label" htmlFor={id}>{label}</label><select id={id} name={name} className="field" {...rest}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>{hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}</div>;
}
export const Check = ({ label, name, hint, ...rest }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="flex cursor-pointer gap-3 py-1"><input type="checkbox" name={name} className="check mt-0.5" {...rest} /><span><span className="font-semibold text-ink">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span></label>;

/** Comma-separated values with the ones already in use one tap away. */
export function Tags({ label, name, value, known }: { label: string; name: string; value: string[]; known: string[] }) {
  const [v, setV] = useState(value.join(", ")), have = v.split(",").map((x) => x.trim()).filter(Boolean);
  return <div><label className="label" htmlFor={`t-${name}`}>{label}</label><input id={`t-${name}`} name={name} className="field" value={v} onChange={(e) => setV(e.target.value)} placeholder="Separate with commas" /><p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">{known.filter((k) => !have.includes(k)).slice(0, 14).map((k) => <button key={k} type="button" className="min-h-7 text-sm font-semibold text-rust hover:underline" onClick={() => setV([...have, k].join(", "))}>{k}</button>)}</p></div>;
}
export interface PickerItem { id: string; slug: string; name: string; status: string; kind: string; image: string | null }
/** Search, add, reorder and remove products. Submits their ids or slugs in order. */
export function Picker({ name, items, value, by = "id", max = 500, label, hint }: { name: string; items: PickerItem[]; value: string[]; by?: "id" | "slug"; max?: number; label: string; hint?: string }) {
  const [sel, setSel] = useState(value.filter((v) => items.some((i) => i[by] === v))), [q, setQ] = useState("");
  const hits = q.trim() ? items.filter((i) => !sel.includes(i[by]) && i.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  const move = (i: number, d: number) => setSel((s) => { const n = [...s], j = i + d; if (j < 0 || j >= n.length) return s; [n[i], n[j]] = [n[j], n[i]]; return n; });
  return (
    <fieldset><legend className="label">{label}</legend>{hint && <p className="-mt-1 mb-2 text-sm text-muted">{hint}</p>}
      <ul className="divide-y divide-line border-y border-line empty:hidden">{sel.map((v, i) => { const p = items.find((x) => x[by] === v)!; return (
        <li key={v} className="flex items-center gap-3 py-2"><input type="hidden" name={name} value={v} />{p.image ? <img src={p.image} alt="" className="h-9 w-11 rounded object-contain" /> : <span className="h-9 w-11 rounded bg-peach" />}<span className="min-w-0 flex-1 truncate font-semibold text-ink">{p.name}{p.status !== "published" && <span className="font-normal text-muted"> ({p.status})</span>}</span>
          <button type="button" className="icon-btn h-9 w-9" aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={17} className={i === 0 ? "opacity-30" : ""} /></button><button type="button" className="icon-btn h-9 w-9" aria-label={`Move ${p.name} down`} disabled={i === sel.length - 1} onClick={() => move(i, 1)}><Icon name="chevron" size={17} className={i === sel.length - 1 ? "opacity-30" : ""} /></button><button type="button" className="icon-btn h-9 w-9" aria-label={`Remove ${p.name}`} onClick={() => setSel((s) => s.filter((x) => x !== v))}><Icon name="close" size={17} /></button></li>); })}</ul>
      {sel.length < max && <div className="relative mt-2"><input type="search" className="field" placeholder="Type a name to add one" aria-label={`Add to ${label}`} value={q} onChange={(e) => { e.stopPropagation(); setQ(e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (hits[0]) { setSel([...sel, hits[0][by]]); setQ(""); } } }} />
        {hits.length > 0 && <ul className="absolute z-20 mt-1 w-full rounded-lg border border-line bg-white p-1 shadow-small">{hits.map((p) => <li key={p.id}><button type="button" className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-peach" onClick={() => { setSel([...sel, p[by]]); setQ(""); }}>{p.image && <img src={p.image} alt="" className="h-9 w-11 rounded object-contain" />}<span className="truncate">{p.name}</span></button></li>)}</ul>}</div>}
    </fieldset>
  );
}
