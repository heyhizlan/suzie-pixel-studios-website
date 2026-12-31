import { minorFactor, parseMoney } from "./money";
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
const cut = (s: string, n = 60) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") : s).replace(/[\s,&-]+$/, "");
const tidy = (s: string) => s.replace(/\b(certificate|worksheet)\s+templates\b/gi, "$1s").replace(FILLER, " ").replace(/\(\s*\)/g, " ").replace(/\b(\w+)(\s+\1\b)+/gi, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,&-]+|[\s,&-]+$/g, "").trim();
/** Splits on commas, bars and spaced dashes, so "2026–2027" stays whole. */
const parts = (title: string) => decode(title).replace(/\s+/g, " ").trim().split(/\s*[|•·,]\s*|\s+[-–—]\s+/).filter(Boolean);
/** Etsy titles are written for Etsy search. This suggests something short enough to read on a card; the original is always kept. */
export function shortTitle(title: string): string {
  const seg = parts(title);
  let first = seg[0] ?? "";
  for (let i = 1; first.length < 12 && i < seg.length; i++) first += `, ${seg[i]}`; // "Ready, Set, Learn Gift Tags"
  const t = tidy(first);
  return cut(t.length < 6 ? first : t);
}
/** Different listings can shorten to the same name. Adds the first part of the title that tells them apart. */
export function tellApart(titles: string[]): string[] {
  const names = titles.map(shortTitle), groups = new Map<string, number[]>();
  names.forEach((n, i) => { if (n) groups.set(n.toLowerCase(), [...(groups.get(n.toLowerCase()) ?? []), i]); });
  for (const g of groups.values()) {
    const segs = g.map((i) => parts(titles[i]).map(tidy).filter((x) => x.length > 2)), shared = (x: string) => segs.every((s) => s.some((y) => y.toLowerCase() === x.toLowerCase()));
    if (new Set(g.map((i) => key(titles[i]))).size > 1) g.forEach((i, k) => { const extra = segs[k].slice(1).find((x) => !shared(x)); if (extra) names[i] = cut(`${names[i]}, ${extra}`, 80); });
  }
  return names;
}
export const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const FOOD = "coffee|donut|latte|cookie|snack|food|candy|treat|popcorn|pizza|taco|bagel|juice";
/** First match wins, so the narrow ones come first. The second name is used when the shop has no such subcategory. */
const RULES: [RegExp, string, string][] = [
  [/gift tags?|gift cards?|thank you cards?|appreciation photo/i, "gift-printables", "teacher-appreciation"],
  [/all about (me\b|my (family|mom|dad|grand\w+))/i, "all-about-me-family", "classroom-resources"], [/all about my child\b/i, "childcare-documents", "childcare"],
  [/questionnaire|favou?rite things|all about my/i, "questionnaires", "teacher-appreciation"],
  [new RegExp(`appreciation signs?\\b|(${FOOD}).*\\b(signs?|bar|station)\\b`, "i"), "food-signs", "teacher-appreciation"],
  [/(first|last) day of .*(sign|banner)|100.*days? of school/i, "first-day-of-school-signs", "classroom-resources"], [/certificate|diploma|\bawards?\b/i, "certificates", "celebrations"],
  [/\bpt[ao]\b/i, "pta-pto", "pta-pto"], [/flyer/i, "event-flyers", "celebrations"], [/volunteer|fundrais|membership|sponsor|bake sale|carnival/i, "pta-pto", "pta-pto"],
  [/newsletter|classroom (rules|routine)|dismissal|conference|meet the teacher|welcome letter|data tracker|learning tracker/i, "classroom-resources", "classroom-resources"],
  [/end of school year/i, "school-year-worksheets", "classroom-resources"], [/craft|coloring (&|and) |coloring pack/i, "craft-printables", "celebrations"],
  [/daycare|child ?care|nanny|provider agreement|attendance sheet|daily report|(information|permission|contact|allergy) form/i, "childcare-documents", "childcare"],
  [/calendar/i, "calendars", "planners-calendars"], [/planner/i, "planners", "planners-calendars"],
  [/routine|chore|allowance|reward|visual schedule|bedtime|morning|potty|toilet|hygiene|(brush|wash|clean) your|feelings|emotions|listening skills|choices|behavior/i, "routine-social-skills", "daily-routines"],
  [/letters? (from|to) (santa|the tooth|the easter)|tooth fairy|santa letter/i, "letters", "celebrations"], [/teacher.*(apprec|thank|gift)|staff apprec|thank you teacher/i, "teacher-appreciation", "teacher-appreciation"],
  [/worksheet|tracing|flash ?cards?|phonics/i, "worksheets", "classroom-resources"], [/poster|classroom|back to school|alphabet|math|reading/i, "classroom-resources", "classroom-resources"],
  [/birthday|baby shower|christmas|halloween|easter|valentine|graduation|party|holiday/i, "celebrations", "celebrations"],
];
/** Pass the most telling text first: the start of the title says what a thing is, the tags only what it might be found by. */
export const guessCategory = (texts: string[], slugs: string[]) => { for (const text of texts) for (const [r, s, parent] of RULES) if (r.test(text)) { const hit = [s, parent].find((x) => slugs.includes(x)); if (hit) return hit; } return ""; };
/** Etsy files hold prices in the seller's currency. `rate` is how much of it one unit of the shop's currency buys. Rounded to the nearest half. */
export function convertPrice(minor: number, from: string, to: string, rate: number): number {
  const v = (minor / minorFactor(from) / rate) * minorFactor(to), step = minorFactor(to) === 100 ? 50 : 1;
  return minor === 0 ? 0 : Math.max(step, Math.round(v / step) * step);
}
const RULE = /^[+=_*\-~]{4,}$/, BULLET = /^(?:[✅✔❤•▪]\uFE0F?|[-*](?=\s))\s*/u, sentence = (s: string) => (s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase().replace(/\b(canva|pdf|pta|pto|png|us|a4|adhd|sel|google|sheets)\b/g, (w) => (["canva", "google", "sheets"].includes(w) ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase())) : s);
/**
 * Etsy descriptions are plain text with "+++" underlines, "." spacers, a block of search words, and directions that only make sense on Etsy.
 * This keeps the wording, turns the layout into what the shop's description field understands, and drops the Etsy-only parts.
 */
export function cleanDescription(text: string): string {
  const src = decode(text).replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim());
  while (src.length && (!src.at(-1) || /^\.+$/.test(src.at(-1)!))) src.pop();
  if (src.length > 3 && (src.at(-1)!.match(/,/g)?.length ?? 0) >= 8 && !/[.!?](\s|$)/.test(src.at(-1)!)) src.pop();
  const out: string[] = [], lastText = () => { let i = out.length - 1; while (i >= 0 && !out[i]) i--; return i; };
  for (const raw of src) {
    if (/https?:\/\/\S*etsy\.com/i.test(raw)) { const i = lastText(); if (/^https?:\S+$/i.test(raw) && i >= 0 && /:\s*-?$/.test(out[i])) out.length = i; continue; }
    if (/etsy/i.test(raw) && /(mobile )?app\b|etsy account/i.test(raw)) continue;
    if (RULE.test(raw)) { const i = out.length - 1; const t = (out[i] ?? "").replace(/^[^\p{L}\p{N}]+/u, ""); if (raw[0] === "+" && t && !out[i].startsWith("## ") && (!out[i].startsWith("- ") || t === t.toUpperCase())) { out[i] = `## ${sentence(t)}`; out.splice(i, 0, ""); } out.push(""); continue; }
    if (/^\.*$/.test(raw)) { out.push(""); continue; }
    const l = raw.replace(/\s+(?:(?:instantly|provided)\s+)?(?:from|by)\s+Etsy\b/gi, "").replace(/^\*\*(?!.*\*\*)/, "").replace(/^(\d+)\)\s+/, "$1. ");
    out.push(BULLET.test(l) && !(/^❤/.test(l) && !out.at(-1) && l.length > 60) ? `- ${l.replace(BULLET, "")}` : /^❌/.test(l) ? `- ${l}` : l);
  }
  // A list only shows as a list when nothing else shares its block.
  const kind = (l: string) => (l.startsWith("## ") ? "h" : l.startsWith("- ") ? "ul" : /^\d+\. /.test(l) ? "ol" : "p"), lines: string[] = [];
  let gap = false;
  for (const l of out) {
    if (!l) { gap = true; continue; }
    const prev = lines.at(-1), k = kind(l), same = prev !== undefined && kind(prev) === k;
    if (prev !== undefined && (!same || k === "h" || (gap && k === "p"))) lines.push("");
    lines.push(l); gap = false;
  }
  return lines.join("\n");
}
export const mentionsEtsy = (s: string) => /etsy/i.test(s);
/** "PDF" unless the listing says it is something you open and edit. */
export function guessFormat(title: string, description: string): { format: string; editable: boolean } {
  if (/google sheets/i.test(title)) return { format: "Google Sheets", editable: true };
  const fixed = /not editable|cannot be edited/i.test(description);
  const editable = !fixed && (/\beditable\b|canva|templett|corjl/i.test(title) || /editable canva|(canva|editable) template (access )?link|edit (it |the text |your \w+ )?in canva/i.test(description));
  return { format: editable ? "Canva template" : "PDF", editable };
}
export interface ImportRow { row: number; sourceTitle: string; name: string; description: string; sourceDescription: string; price: number | null; sourcePrice: number | null; currency: string; tags: string[]; materials: string; sku: string; images: string[]; category: string; format: string; editable: boolean; errors: string[]; warnings: string[]; duplicate: boolean }
export interface Listing { title: string; sku: string; images: string[] }
export type Known = Listing[];
export const key = (s: string) => decode(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** A picture's file name, which stays the same when Etsy's address for it changes. */
export const pictureId = (url: string) => url.split(/[?#]/)[0].split("/").pop() ?? "";
/** Etsy lets several listings share one title. With the same title, it is the same listing only if a picture matches too, or if there are no pictures to compare. */
export const samePictures = (a: string[], b: string[]) => { const ids = new Set(a.map(pictureId)); return !a.length || !b.length || b.some((u) => ids.has(pictureId(u))); };
const list = (s: string) => [...new Set(s.split(",").map((x) => decode(x).replace(/_/g, " ").trim()).filter(Boolean))];
/** The first currency in the file that is not the shop's own, if any. */
export const foreignCurrency = (rows: string[][], m: Mapping, storeCurrency: string) => (m.currency < 0 ? undefined : rows.map((r) => (r[m.currency] ?? "").trim().toUpperCase()).find((c) => /^[A-Z]{3}$/.test(c) && c !== storeCurrency));
export function toRows(rows: string[][], m: Mapping, categories: string[], known: Known, storeCurrency: string, fx?: { from: string; rate: number }): ImportRow[] {
  const titles = new Map<string, string[][]>(), skus = new Set<string>();
  const remember = (l: Listing) => { const k = key(l.title); titles.set(k, [...(titles.get(k) ?? []), l.images]); if (l.sku) skus.add(l.sku.toLowerCase()); };
  known.forEach(remember);
  const names = tellApart(rows.map((r) => (m.title >= 0 ? (r[m.title] ?? "") : "").trim()));
  const res = rows.map((r, i) => {
    const g = (k: number) => (k >= 0 ? (r[k] ?? "").trim() : ""), sourceTitle = decode(g(m.title)), tags = list(g(m.tags)), sku = g(m.sku).split(",")[0].trim().slice(0, 80), cur = g(m.currency).toUpperCase() || storeCurrency;
    const sourcePrice = parseMoney(g(m.price), cur), images = m.images.map(g).filter((u) => /^https:\/\//.test(u)), sourceDescription = decode(g(m.description)), description = cleanDescription(sourceDescription);
    const rate = cur === storeCurrency ? 1 : fx && fx.from === cur && fx.rate > 0 ? fx.rate : 0, price = sourcePrice === null || !rate ? null : cur === storeCurrency ? sourcePrice : convertPrice(sourcePrice, cur, storeCurrency, rate);
    const errors: string[] = [], warnings: string[] = [];
    if (!sourceTitle) errors.push("No title");
    if (sourcePrice === null) errors.push(g(m.price) ? "Price is not a number" : "No price");
    else if (!rate) errors.push(`Price is in ${cur}. Add an exchange rate`);
    else if (price! > 0 && price! < 50) errors.push("Price is below 0.50");
    if (!description) warnings.push("No description");
    else if (mentionsEtsy(description)) warnings.push("Description still mentions Etsy");
    if (mentionsEtsy(sourceTitle)) warnings.push("Title mentions Etsy");
    if (!images.length) warnings.push("No pictures");
    if (!tags.length) warnings.push("No tags");
    const category = guessCategory([parts(sourceTitle)[0] ?? "", sourceTitle, tags.join(" ")], categories);
    if (!category) warnings.push("Pick a category");
    const twin = titles.get(key(sourceTitle)), duplicate = !!sourceTitle && ((twin?.some((x) => samePictures(x, images)) ?? false) || (!!sku && skus.has(sku.toLowerCase())));
    remember({ title: sourceTitle, sku, images });
    return { row: i + 2, sourceTitle, name: names[i], description, sourceDescription, price, sourcePrice, currency: cur, tags, materials: decode(g(m.materials)), sku, images, category, ...guessFormat(sourceTitle, sourceDescription), errors, warnings, duplicate };
  });
  const count = new Map<string, number>();
  for (const r of res) if (!r.duplicate && r.name) count.set(r.name.toLowerCase(), (count.get(r.name.toLowerCase()) ?? 0) + 1);
  for (const r of res) { const n = count.get(r.name.toLowerCase()) ?? 0; if (!r.duplicate && n > 1) r.warnings.push(`${n} listings share this name`); }
  return res;
}
