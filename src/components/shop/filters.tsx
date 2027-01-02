"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { cx, plural } from "@/lib/util";

export interface FilterGroup { key: string; label: string; options: { value: string; label: string }[]; single?: boolean }
export type Params = Record<string, string[]>;
interface Ctx { params: Params; push(next: Params): void; pending: boolean }
const C = createContext<Ctx>(null as unknown as Ctx);
const toQuery = (p: Params) => { const u = new URLSearchParams(); for (const k of Object.keys(p).sort()) for (const v of p[k]) if (v) u.append(k, v); const s = u.toString(); return s ? `?${s}` : ""; };

/** The address bar is the single source of truth, so filters survive refresh, back and sharing. */
export function FilterProvider({ params, children }: { params: Params; children: React.ReactNode }) {
  const router = useRouter(), path = usePathname(), [pending, start] = useTransition();
  const push = (next: Params) => { const rest = { ...next }; delete rest.page; start(() => router.push(path + toQuery(rest), { scroll: false })); };
  return <C value={{ params, push, pending }}>{children}</C>;
}
export function Results({ children }: { children: React.ReactNode }) { const { pending } = useContext(C); return <div aria-busy={pending} className={cx("transition-opacity", pending && "opacity-45")}>{children}</div>; }

function Groups({ groups, idp }: { groups: FilterGroup[]; idp: string }) {
  const { params, push } = useContext(C);
  return groups.map((g) => {
    const on = params[g.key] ?? [];
    return (
      <fieldset key={g.key} className="border-b border-line">
        <details open={g.key === "category" || g.key === "price" || on.length > 0} className="group">
          <summary className="flex min-h-11 list-none items-center justify-between font-display text-[1.0625rem] text-ink [&::-webkit-details-marker]:hidden"><legend className="contents">{g.label}</legend><Icon name="chevron" size={18} className="transition-transform group-open:rotate-180" /></summary>
          <ul className="pb-3">{g.options.map((o) => { const id = `${idp}-${g.key}-${o.value}`, c = on.includes(o.value); return <li key={o.value}><label htmlFor={id} className="flex min-h-10 cursor-pointer items-center gap-3 text-[.9688rem] hover:text-rust"><input id={id} type="checkbox" className="check" checked={c} onChange={() => push({ ...params, [g.key]: c ? on.filter((x) => x !== o.value) : g.single ? [o.value] : [...on, o.value] })} />{o.label}</label></li>; })}</ul>
        </details>
      </fieldset>
    );
  });
}
export function Sidebar({ groups }: { groups: FilterGroup[] }) { return <aside aria-label="Filters" className="hidden lg:block"><div className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto pb-6 pr-3"><h2 className="sr-only">Filters</h2><Groups groups={groups} idp="s" /></div></aside>; }
export function Toolbar({ groups, total, sorts, sort }: { groups: FilterGroup[]; total: number; sorts: [string, string][]; sort: string }) {
  const { params, push } = useContext(C), [open, setOpen] = useState(false), path = usePathname();
  const chips = groups.flatMap((g) => (params[g.key] ?? []).flatMap((v) => { const o = g.options.find((x) => x.value === v); return o ? [{ g, v, label: o.label }] : []; }));
  return (
    <div className="mb-4 sm:mb-6">
      <div className="flex min-h-12 items-center gap-3">
        <button type="button" className="btn btn-outline btn-sm lg:hidden" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="filter" size={19} />Filter{chips.length > 0 && ` (${chips.length})`}</button>
        <p role="status" className="hidden text-muted sm:block">{plural(total, "printable")}</p>
        <label className="ml-auto flex min-w-0 items-center gap-2 text-[.9375rem]"><span className="hidden text-muted sm:inline">Sort by</span><select aria-label="Sort by" className="field min-h-10 w-auto min-w-0 py-1.5 pr-8 font-semibold" value={sort} onChange={(e) => push({ ...params, sort: e.target.value === "featured" ? [] : [e.target.value] })}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      {chips.length > 0 && <ul className="mt-3 flex flex-wrap items-center gap-2" aria-label="Active filters">{chips.map(({ g, v, label }) => <li key={g.key + v}><button type="button" onClick={() => push({ ...params, [g.key]: params[g.key].filter((x) => x !== v) })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-ink bg-peach px-3 text-sm font-semibold text-ink hover:bg-orange" aria-label={`Remove filter ${label}`}>{label}<Icon name="close" size={14} weight={2.6} /></button></li>)}<li><Link href={path + toQuery({ q: params.q ?? [] })} scroll={false} className="link inline-flex min-h-9 items-center px-1 text-sm">Clear all</Link></li></ul>}
      <Dialog open={open} onClose={() => setOpen(false)} kind="drawer" className="sm:max-w-md" label="Filters">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 pb-2 pt-[max(.75rem,env(safe-area-inset-top))]"><h2 className="t-h3">Filters</h2><button type="button" className="icon-btn -mr-2" aria-label="Close filters" onClick={() => setOpen(false)}><Icon name="close" /></button></div>
          <div className="flex-1 overflow-y-auto px-5"><Groups groups={groups} idp="m" /></div>
          <div className="flex gap-3 border-t border-line p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"><button type="button" className="btn btn-outline" disabled={!chips.length} onClick={() => push({ q: params.q ?? [], sort: params.sort ?? [] })}>Clear all</button><button type="button" className="btn btn-primary flex-1" onClick={() => setOpen(false)}>Show {plural(total, "printable")}</button></div>
        </div>
      </Dialog>
    </div>
  );
}
