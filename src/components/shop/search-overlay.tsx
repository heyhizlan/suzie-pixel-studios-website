"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CardDTO } from "@/server/catalog";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";
import { track } from "@/lib/client-analytics";
import { cx, productPath } from "@/lib/util";
import { ProductThumb } from "./product-image";
import { Price } from "./product-card";

interface Result { items: CardDTO[]; total: number; corrected: boolean; categories: { slug: string; name: string }[] }
const RECENT = "sps_searches", IDEAS = ["Teacher appreciation", "Routine chart", "First day of school", "Editable flyer"];
const recent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT) ?? "[]"); } catch { return []; } };

export function SearchOverlay({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: { slug: string; name: string; sticker: string | null }[] }) {
  const router = useRouter(), input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(""), [res, setRes] = useState<{ q: string; r: Result } | null>(null), [active, setActive] = useState(-1), [past, setPast] = useState<string[]>([]);
  const term = q.trim(), r = res && term.length > 1 ? res.r : null, waiting = term.length > 1 && res?.q !== term;
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) { setWasOpen(open); if (open) { setPast(recent()); setActive(-1); } }
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => {
    if (term.length < 2) return;
    const c = new AbortController(), t = setTimeout(async () => {
      try { const x = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: c.signal }); if (x.ok) { setRes({ q: term, r: await x.json() }); setActive(-1); } } catch {}
    }, 160);
    return () => { clearTimeout(t); c.abort(); };
  }, [term]);
  const remember = (s: string) => { const next = [s, ...recent().filter((x) => x.toLowerCase() !== s.toLowerCase())].slice(0, 5); try { localStorage.setItem(RECENT, JSON.stringify(next)); } catch {} setPast(next); };
  const go = (href: string) => { if (term) { remember(term); track("search", { search_term: term }); } onClose(); router.push(href); };
  const all = `/shop?q=${encodeURIComponent(term)}`;
  const options = r ? [...r.items.map((p) => productPath(p)), ...r.categories.map((c) => `/categories/${c.slug}`)] : [];
  const row = (i: number) => cx("rounded-lg", active === i && "bg-peach");

  return (
    <Dialog open={open} onClose={onClose} kind="topsheet" className="overflow-y-auto" label="Search">
      <div className="wrap pb-10 pt-[max(.75rem,env(safe-area-inset-top))]">
        <form role="search" onSubmit={(e) => { e.preventDefault(); if (active >= 0 && options[active]) go(options[active]); else if (term) go(all); }} className="flex items-center gap-2 border-b-[3px] border-ink">
          <Icon name="search" size={26} className="text-ink" />
          <input ref={input} type="search" name="q" autoComplete="off" enterKeyHint="search" placeholder="Search printables" aria-label="Search printables" role="combobox" aria-expanded={options.length > 0} aria-controls="search-results" aria-activedescendant={active >= 0 ? `opt-${active}` : undefined} value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (!options.length) return; if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % options.length); } if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? options.length : a) - 1); } }}
            className="h-16 min-w-0 flex-1 bg-transparent font-display text-2xl font-extrabold text-ink outline-none placeholder:text-muted sm:text-3xl [&::-webkit-search-cancel-button]:hidden" />
          {q && <button type="button" className="btn btn-sm text-muted hover:text-ink" onClick={() => { setQ(""); input.current?.focus(); }}>Clear</button>}
          <button type="button" className="icon-btn" aria-label="Close search" onClick={onClose}><Icon name="close" /></button>
        </form>
        <p className="sr-only" aria-live="polite">{r && !waiting ? `${r.total} results` : ""}</p>
        {!r ? (
          <div className="grid gap-9 pt-7 md:grid-cols-[1fr_2fr]">
            <div>
              {past.length > 0 && <><div className="flex items-center justify-between"><h2 className="t-h3">Recent</h2><button type="button" className="link min-h-11 text-sm" onClick={() => { localStorage.removeItem(RECENT); setPast([]); }}>Clear recent</button></div><ul className="mb-6">{past.map((s) => <li key={s}><button type="button" onClick={() => setQ(s)} className="flex min-h-11 w-full items-center gap-2.5 text-left text-muted hover:text-rust"><Icon name="search" size={17} />{s}</button></li>)}</ul></>}
              <h2 className="t-h3">Try searching for</h2>
              <ul className="mt-1">{IDEAS.map((s) => <li key={s}><button type="button" onClick={() => setQ(s)} className="min-h-11 text-left font-semibold text-ink decoration-tang decoration-[3px] underline-offset-4 hover:underline">{s}</button></li>)}</ul>
            </div>
            <div><h2 className="t-h3">Or start here</h2><ul className="mt-4 grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4 lg:grid-cols-7">{categories.map((c, i) => <li key={c.slug}><Link href={`/categories/${c.slug}`} onClick={onClose} className="sticker-link flex flex-col items-center gap-2 text-center text-sm font-semibold leading-tight text-ink"><Sticker name={c.sticker ?? "sun"} size={68} tilt={i % 2 ? 5 : -5} />{c.name}</Link></li>)}</ul></div>
          </div>
        ) : r.items.length === 0 ? (
          <div className="flex flex-col items-start gap-5 pt-8 sm:flex-row sm:items-center"><Sticker name="magnifier" size={104} tilt={-8} /><div><h2 className="t-h3">Nothing for &ldquo;{term}&rdquo;</h2><p className="mt-2 max-w-prose text-muted">Try fewer words, or start with one of these.</p><p className="mt-3 flex flex-wrap gap-x-5">{categories.slice(0, 5).map((c) => <Link key={c.slug} href={`/categories/${c.slug}`} onClick={onClose} className="link inline-flex min-h-11 items-center">{c.name}</Link>)}</p></div></div>
        ) : (
          <div className={cx("grid gap-8 pt-6 transition-opacity lg:grid-cols-[2.4fr_1fr]", waiting && "opacity-60")}>
            <div>
              <h2 className="t-h3">{r.corrected ? "Close matches" : "Printables"}</h2>
              <ul id="search-results" role="listbox" aria-label="Printables" className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                {r.items.map((p, i) => (
                  <li key={p.id} id={`opt-${i}`} role="option" aria-selected={active === i} className={row(i)}><Link tabIndex={0} href={productPath(p)} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(productPath(p)); }} className="group/card grid grid-cols-[6rem_1fr] items-center gap-3.5 p-1.5"><ProductThumb images={p.images} fit={p.fit} focus={p.focus} background={p.background} name="" sizes="96px" hover={false} /><span className="min-w-0"><span className="line-clamp-2 font-semibold leading-snug text-ink group-hover/card:text-rust">{p.name}</span><Price price={p.price} was={p.was} currency={p.currency} className="text-[.9375rem]" /></span></Link></li>
                ))}
              </ul>
              {!r.corrected && <button type="button" onClick={() => go(all)} className="view-all mt-3">See all {r.total} {r.total === 1 ? "result" : "results"} <Icon name="arrow" size={18} /></button>}
            </div>
            {r.categories.length > 0 && <div><h2 className="t-h3">Categories</h2><ul className="mt-2">{r.categories.map((c, k) => { const i = r.items.length + k; return <li key={c.slug} id={`opt-${i}`} className={row(i)}><Link href={`/categories/${c.slug}`} onClick={onClose} className="flex min-h-11 items-center px-1.5 font-semibold text-ink decoration-tang decoration-[3px] underline-offset-4 hover:underline">{c.name}</Link></li>; })}</ul></div>}
          </div>
        )}
      </div>
    </Dialog>
  );
}
