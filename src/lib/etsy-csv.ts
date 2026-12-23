import { parseMoney } from "./money";
/** Pure helpers for the one-time catalogue import. Used by the browser preview and checked again on the server. */
export function parseCsv(text: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim())) out.push(row); row = []; }
    else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) out.push(row);
  return out;
}
export const FIELDS = { title: "Title", description: "Description", price: "Price", currency: "Currency", tags: "Tags", sku: "SKU", materials: "Materials", images: "Pictures" } as const;
export type Field = keyof typeof FIELDS;
export type Mapping = Record<Exclude<Field, "images">, number> & { images: number[] };
const norm = (h: string) => h.toUpperCase().replace(/[^A-Z0-9]/g, "");
export function guessMapping(head: string[]): Mapping {
  const h = head.map(norm), find = (...n: string[]) => h.findIndex((x) => n.includes(x));
  return { title: find("TITLE", "NAME", "LISTINGTITLE"), description: find("DESCRIPTION"), price: find("PRICE"), currency: find("CURRENCYCODE", "CURRENCY"), tags: find("TAGS"), sku: find("SKU"), materials: find("MATERIALS"), images: h.flatMap((x, i) => (/^(IMAGE|PHOTO|PICTURE)\d*(URL)?$/.test(x) ? [i] : [])) };
}
const FILLER = /\b(instant|digital)\s+downloads?\b|\bprintables?\b|\bdownloadable\b|\bpdf\b|\bcanva\b|\btemplates?\b|\beditable\b|\bdigital\b|\bdownload\b/gi;
/** Etsy titles are written for Etsy search. This suggests something short enough to read on a card; the original is always kept. */
export function shortTitle(title: string): string {
  const clean = decode(title).replace(/\s+/g, " ").trim(), first = clean.split(/\s*[|•·,–—]\s*|\s+-\s+/)[0];
  let t = first.replace(FILLER, " ").replace(/\s{2,}/g, " ").replace(/^[\s,&-]+|[\s,&-]+$/g, "").trim();
  if (t.length < 6) t = first;
  if (t.length > 60) t = t.slice(0, 60).replace(/\s+\S*$/, "");
  return t || clean.slice(0, 60);
}
export const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const RULES: [RegExp, string][] = [
  [/pt[ao]\b|fundrais|membership|volunteer|carnival|bake sale/i, "pta-pto"], [/(coffee|donut|latte|cookie|snack|food|candy|treat|popcorn|pizza|taco|bagel|juice).*(sign|bar|station|appreciation)|food sign/i, "food-signs"], [/teacher.*(apprec|thank|gift|week)|staff apprec|thank you teacher/i, "teacher-appreciation"],
  [/first day|last day|back to school|100.*days? of school/i, "first-day-of-school-signs"], [/routine|chore|visual schedule|bedtime|morning chart|reward chart/i, "daily-routines"], [/daycare|childcare|toddler report|nanny/i, "childcare"], [/planner|calendar/i, "planners-calendars"],
  [/certificates?\b|award/i, "certificates"], [/birthday|baby shower|christmas|halloween|easter|valentine|graduation|party|holiday/i, "celebrations"], [/worksheet|tracing|flash ?cards?|poster|classroom|alphabet|math|phonics|reading/i, "classroom-resources"],
];
export const guessCategory = (text: string, slugs: string[]) => { for (const [r, s] of RULES) if (r.test(text)) { const hit = slugs.find((x) => x === s) ?? slugs.find((x) => x.includes(s.split("-")[0])); if (hit) return hit; } return ""; };
export interface ImportRow { row: number; sourceTitle: string; name: string; description: string; price: number | null; currency: string; tags: string[]; materials: string; sku: string; images: string[]; category: string; errors: string[]; warnings: string[]; duplicate: boolean }
export interface Known { titles: string[]; skus: string[] }
export const key = (s: string) => decode(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const list = (s: string) => [...new Set(s.split(",").map((x) => decode(x).replace(/_/g, " ").trim()).filter(Boolean))];
export function toRows(rows: string[][], m: Mapping, categories: string[], known: Known, storeCurrency: string): ImportRow[] {
  const titles = new Set(known.titles.map(key)), skus = new Set(known.skus.map((s) => s.toLowerCase()));
  return rows.map((r, i) => {
    const g = (k: number) => (k >= 0 ? (r[k] ?? "").trim() : ""), sourceTitle = decode(g(m.title)), tags = list(g(m.tags)), sku = g(m.sku).split(",")[0].trim().slice(0, 80), cur = g(m.currency).toUpperCase() || storeCurrency;
    const price = parseMoney(g(m.price), cur), images = m.images.map(g).filter((u) => /^https:\/\//.test(u)), description = decode(g(m.description));
    const errors: string[] = [], warnings: string[] = [];
    if (!sourceTitle) errors.push("No title");
    if (price === null) errors.push(g(m.price) ? "Price is not a number" : "No price");
    else if (price > 0 && price < 50) errors.push("Price is below 0.50");
    if (cur !== storeCurrency) warnings.push(`Price is in ${cur}, the shop sells in ${storeCurrency}`);
    if (!description) warnings.push("No description");
    if (!images.length) warnings.push("No pictures");
    if (!tags.length) warnings.push("No tags");
    const category = guessCategory(`${sourceTitle} ${tags.join(" ")}`, categories);
    if (!category) warnings.push("Pick a category");
    const k = key(sourceTitle), duplicate = !!k && (titles.has(k) || (!!sku && skus.has(sku.toLowerCase())));
    titles.add(k); if (sku) skus.add(sku.toLowerCase());
    return { row: i + 2, sourceTitle, name: shortTitle(sourceTitle), description, price, currency: cur, tags, materials: decode(g(m.materials)), sku, images, category, errors, warnings, duplicate };
  });
}
