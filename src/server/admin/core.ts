import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import type { FormState } from "@/app/actions";
import { formatDate } from "@/lib/util";
import { minorFactor, parseMoney } from "@/lib/money";
import { requireStaff, type CurrentUser, type Permission } from "../auth";
import { getSettings, refreshCatalog } from "../catalog";
import type { Sql } from "../db";
import { CheckoutError } from "../orders";

/** A message the owner can act on. Anything else is logged and shown as a generic error. */
export class Problem extends Error {}
/** The change was stored, but something still needs fixing. The page refreshes and the message stays. */
export class SavedBut extends Problem {}
const UNIQUE: Record<string, string> = { products_slug_key: "That web address is already used by another product.", products_sku_key: "That SKU is already used by another product.", categories_slug_key: "That web address is already used by another category.", collections_slug_key: "That web address is already used by another collection.", discount_codes_code_key: "That code already exists.", content_pages_pkey: "A page with that address already exists." };

/** Every admin change goes through here: permission check, friendly errors, fresh pages. */
export async function run(permission: Permission, fn: (u: CurrentUser) => Promise<string | void>): Promise<FormState> {
  const u = await requireStaff(permission);
  try {
    const note = await fn(u);
    refreshCatalog();
    revalidatePath("/admin", "layout");
    return { ok: true, note: note ?? "Saved" };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof SavedBut) { refreshCatalog(); revalidatePath("/admin", "layout"); }
    if (e instanceof Problem || e instanceof CheckoutError) return { ok: false, error: e.message };
    const pg = e as { code?: string; constraint?: string; message: string };
    if (pg.code === "23505") return { ok: false, error: UNIQUE[pg.constraint ?? ""] ?? "Something with that name or address already exists." };
    if (pg.code === "23503") return { ok: false, error: "Something else still uses this, so it cannot be removed." };
    console.error("Admin action failed:", pg.message);
    return { ok: false, error: "That did not save. Check the fields and try again." };
  }
}

export const str = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").replace(/\r/g, "").trim().slice(0, max);
export const opt = (f: FormData, k: string, max = 500) => str(f, k, max) || null;
export const on = (f: FormData, k: string) => ["on", "yes", "true"].includes(String(f.get(k)));
export const all = (f: FormData, k: string) => f.getAll(k).map(String).filter(Boolean);
export const words = (f: FormData, k: string) => [...new Set(str(f, k, 3000).split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 60);
export const lines = (f: FormData, k: string) => str(f, k, 6000).split("\n").map((x) => x.replace(/^[-*•]\s*/, "").trim()).filter(Boolean).slice(0, 60);
export const int = (f: FormData, k: string, label: string, min = 0, max = 1e9): number | null => {
  const s = str(f, k, 20);
  if (!s) return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n < min || n > max) throw new Problem(`${label} needs to be a whole number${min ? ` of ${min} or more` : ""}.`);
  return n;
};
export const money = (f: FormData, k: string, label: string, currency: string): number | null => {
  const s = str(f, k, 20);
  if (!s) return null;
  const n = parseMoney(s, currency);
  if (n === null) throw new Problem(`${label} needs to look like 4.50.`);
  if (n > 0 && n < 50 && minorFactor(currency) === 100) throw new Problem(`${label} is below 0.50, the smallest amount a card payment can be. Use 0 for a free printable.`);
  return n;
};
export const uuid = (v: unknown) => { const s = String(v ?? ""); if (!/^[0-9a-f-]{36}$/i.test(s)) throw new Problem("That item could not be found."); return s; };
export const slugOk = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);

/** Dates are typed and shown in the store's own time zone. */
export const zone = async () => (await getSettings()).store.timezone || "UTC";
/** formatDate, but in the store's time zone, so an order and the report it lands in agree on the day. */
export const dates = async () => { const tz = await zone(); return (d: string | Date, withTime?: boolean) => formatDate(d, withTime, tz); };
export const localTime = (f: FormData, k: string) => { const s = str(f, k, 25); if (s && !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s)) throw new Problem("Check the date and time."); return s || null; };
export const currency = async () => (await getSettings()).store.currency || "USD";

/** Keeps old links and search results working after an address changes. */
export async function redirectFrom(q: Sql, from: string, to: string) {
  await q("delete from slug_redirects where from_path = $1", [to]);
  await q("update slug_redirects set to_path = $2 where to_path = $1", [from, to]);
  await q("insert into slug_redirects (from_path, to_path) values ($1, $2) on conflict (from_path) do update set to_path = excluded.to_path", [from, to]);
}
export const position = async (q: Sql, table: "categories" | "collections") => ((await q(`select coalesce(max(position), 0) + 10 as n from ${table}`))[0].n as number);
