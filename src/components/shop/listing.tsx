import Link from "next/link";
import { getCategories, getFacets, listProducts, SORTS, type ListInput, type Sort } from "@/server/catalog";
import { visitorCurrency } from "@/server/currency";
import { priceStep } from "@/lib/currencies";
import { formatMoney } from "@/lib/money";
import { Sticker } from "@/components/ui/sticker";
import { TrackEvent } from "./consent";
import { FilterProvider, Results, Sidebar, Toolbar, type FilterGroup, type Params } from "./filters";
import { ProductGrid } from "./product-card";

export type Search = Record<string, string | string[] | undefined>;
/** The keys stay the same in every currency, so a filtered link still works after switching. */
const prices = (cur: string): Record<string, [string, number, number | undefined]> => { const a = priceStep(cur), m = (n: number) => formatMoney(n, cur).replace(/\.00$/, ""); return { free: ["Free", 0, 0], "under-5": [`Under ${m(a)}`, 1, a - 1], "5-10": [`${m(a)} to ${m(2 * a)}`, a, 2 * a], "over-10": [`Over ${m(2 * a)}`, 2 * a + 1, undefined] }; };
const KEYS = ["q", "category", "price", "age", "grade", "format", "occasion", "editable", "sort", "page"];
export const parse = (s: Search): Params => Object.fromEntries(KEYS.map((k) => [k, ([] as string[]).concat(s[k] ?? []).filter(Boolean).map((v) => v.slice(0, 80)).slice(0, 20)]));
export const isFiltered = (s: Search) => Object.entries(parse(s)).some(([k, v]) => k !== "page" && v.length > 0);

export async function Listing({ search, base = {}, hide = [], cols = "lg:grid-cols-3 2xl:grid-cols-4", path, listName }: { search: Search; base?: ListInput; hide?: string[]; cols?: string; path: string; listName: string }) {
  const PRICES = prices((await visitorCurrency()).current), p = parse(search), sort = (p.sort[0] in SORTS ? p.sort[0] : undefined) as Sort | undefined, price = PRICES[p.price[0]];
  const input: ListInput = {
    ...base, ...(p.q[0] ? { q: p.q[0] } : {}), ...(p.category[0] && !base.category ? { category: p.category[0] } : {}), ...(p.age.length ? { ages: p.age } : {}), ...(p.grade.length ? { grades: p.grade } : {}), ...(p.format.length ? { formats: p.format } : {}),
    ...(p.occasion.length ? { occasions: p.occasion } : {}), ...(["yes", "no"].includes(p.editable[0]) ? { editable: p.editable[0] as "yes" } : {}), ...(price ? { min: price[1], ...(price[2] != null ? { max: price[2] } : {}) } : {}), ...(sort ? { sort } : {}), page: Math.max(1, Math.floor(Number(p.page[0])) || 1),
  };
  const [res, facets, cats] = await Promise.all([listProducts(input), getFacets(), getCategories()]);
  const o = (v: string[]) => v.map((x) => ({ value: x, label: x }));
  const groups: FilterGroup[] = ([
    { key: "category", label: "Category", single: true, options: cats.filter((c) => !c.parentId && c.count).map((c) => ({ value: c.slug, label: c.name })) }, { key: "price", label: "Price", single: true, options: Object.entries(PRICES).map(([value, [label]]) => ({ value, label })) },
    { key: "occasion", label: "Occasion", options: o(facets.occasions) }, { key: "age", label: "Age", options: facets.ages.map((a) => ({ value: a, label: `${a} years` })) }, { key: "grade", label: "Grade", options: o(facets.grades) },
    { key: "editable", label: "Editing", single: true, options: [{ value: "yes", label: "Editable" }, { value: "no", label: "Print-ready only" }] }, { key: "format", label: "Format", options: o(facets.formats) },
  ] as FilterGroup[]).filter((g) => !hide.includes(g.key) && g.options.length > 1);
  const href = (n: number) => { const u = new URLSearchParams(); for (const k of KEYS) if (k !== "page") p[k].forEach((v) => u.append(k, v)); if (n > 1) u.set("page", String(n)); const s = u.toString(); return path + (s ? `?${s}` : ""); };
  const nums = [...new Set([1, res.page - 1, res.page, res.page + 1, res.pages])].filter((n) => n >= 1 && n <= res.pages);
  return (
    <FilterProvider params={p}>
      <TrackEvent key={href(res.page)} name="view_item_list" params={{ item_list_name: listName, items: res.items.slice(0, 24).map((i, index) => ({ item_id: i.id, item_name: i.name, price: i.price / 100, index })) }} />
      <div className="grid gap-x-10 lg:grid-cols-[14.5rem_1fr] xl:gap-x-14">
        <Sidebar groups={groups} />
        <div className="min-w-0">
          <Toolbar groups={groups} total={res.total} sorts={Object.entries(SORTS)} sort={sort ?? "featured"} />
          <Results>
            {res.items.length ? <ProductGrid items={res.items} className={cols} priorityCount={4} heading="h2" /> : <NothingFound q={p.q[0]} clear={path} />}
            {res.pages > 1 && (
              <nav aria-label="Pages" className="mt-9 flex sm:mt-14 items-center justify-center gap-1.5">
                {res.page > 1 && <Link rel="prev" href={href(res.page - 1)} className="btn btn-outline btn-sm">Previous</Link>}
                <ul className="flex gap-1">{nums.map((n, i) => <li key={n} className="flex items-center">{i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-muted">…</span>}<Link href={href(n)} aria-label={`Page ${n}`} aria-current={n === res.page ? "page" : undefined} className="grid h-11 min-w-11 place-items-center rounded-full border-[2.5px] border-transparent font-bold text-ink hover:bg-peach aria-[current]:border-ink aria-[current]:bg-orange">{n}</Link></li>)}</ul>
                {res.page < res.pages && <Link rel="next" href={href(res.page + 1)} className="btn btn-outline btn-sm">Next</Link>}
              </nav>
            )}
          </Results>
        </div>
      </div>
    </FilterProvider>
  );
}
async function NothingFound({ q, clear }: { q?: string; clear: string }) {
  const [{ items }, cats] = await Promise.all([listProducts({ perPage: 4 }), getCategories()]);
  return (
    <div>
      <div className="flex flex-col items-start gap-6 panel bg-peach p-7 sm:flex-row sm:items-center sm:p-9"><Sticker name="magnifier" size={116} tilt={-8} eager /><div><h2 className="t-h3">{q ? <>Nothing for &ldquo;{q}&rdquo;</> : "Nothing matches all of those filters"}</h2><p className="mt-2 max-w-prose">{q ? "Try fewer words or a different spelling, or start from a category." : "Take one off and see what comes back."}</p><p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><Link href={clear} className="btn btn-primary btn-sm">Clear everything</Link>{cats.filter((c) => !c.parentId && c.count).slice(0, 4).map((c) => <Link key={c.id} href={`/categories/${c.slug}`} className="link inline-flex min-h-11 items-center">{c.name}</Link>)}</p></div></div>
      <h2 className="t-h3 mb-5 mt-12">Popular in the studio</h2><ProductGrid items={items} className="lg:grid-cols-4" />
    </div>
  );
}
