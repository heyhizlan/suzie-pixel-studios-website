export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export const slugify = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const formatDate = (d: string | Date, withTime = false, timeZone?: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone, ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}) }).format(new Date(d));
/** Only same-site paths survive, so ?next= can never send someone to another site. */
export function safePath(p: unknown, fallback = "/") {
  return typeof p === "string" && /^\/(?![/\\])[\w\-./?=&%#+,~:@]*$/.test(p) ? p : fallback;
}
export const productPath = (p: { kind: string; slug: string }) => `/${p.kind === "bundle" ? "bundles" : "products"}/${p.slug}`;
/** Printables per bulk ZIP. Keeps one download from running for an hour. */
export const BULK_MAX = 25;
/** Projects already used, newest first, offered as suggestions. */
export const projectNames = (items: { licenses: { project: string; since: string }[] }[]) => [...new Set(items.flatMap((i) => i.licenses).sort((a, b) => b.since.localeCompare(a.since)).map((l) => l.project))].slice(0, 20);
