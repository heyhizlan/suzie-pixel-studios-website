import "server-only";
import { asUser, query, tx } from "./db";
import { plusLibrary } from "./plus";

export interface Owned { product_id: string; license_type: string; source: string; granted_at: string; number: string | null; order_id: string | null; paid: boolean }

/** Everything this customer may use, one row per printable. `paid` is false only when a free claim is all they have. */
export async function ownedBy(userId: string): Promise<Owned[]> {
  // Asked as the customer, so Row Level Security answers.
  const owned = await asUser(userId, (q) => q<Owned>(`select distinct on (e.product_id) e.product_id, e.license_type, e.source, e.granted_at, o.number, o.id as order_id, bool_or(e.source <> 'free') over (partition by e.product_id) as paid
     from entitlements e left join orders o on o.id = e.order_id where e.status = 'active' order by e.product_id, (e.license_type = 'extended') desc, (e.source <> 'free') desc, e.granted_at`));
  const member = new Map((await plusLibrary(userId)).map((m) => [m.product_id, { ...m, paid: true } as Owned]));
  // A bought or claimed copy stays as it is. Membership only lifts the free-claim limits.
  const out = owned.map((o) => ({ ...o, paid: o.paid || member.has(o.product_id) }));
  for (const o of owned) member.delete(o.product_id);
  return [...out, ...member.values()];
}

const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no look-alikes: 0 O 1 I L
const licenseNumber = () => { const c = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => LETTERS[x % LETTERS.length]).join(""); return `SPL-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`; };
export const cleanProject = (x: unknown) => String(x ?? "").replace(/\s+/g, " ").trim();

/**
 * Registers one project for each printable they own. Free of charge: if a new project should ever cost money, this is the place to ask for it.
 * Registering the same project again changes nothing. Returns false if any of the printables is not theirs.
 */
export async function registerLicenses(userId: string, productIds: string[], project: string): Promise<boolean> {
  const owned = new Map((await ownedBy(userId)).map((o) => [o.product_id, o])), ids = [...new Set(productIds)];
  if (!ids.length || ids.some((id) => !owned.has(id))) return false;
  await tx(async (q) => {
    for (const id of ids) await q("insert into licenses (number, user_id, product_id, project, license_type) values ($1,$2,$3,$4,$5) on conflict (user_id, product_id, lower(project)) do nothing", [licenseNumber(), userId, id, project, owned.get(id)!.license_type]);
  });
  return true;
}
/** Of these printables, the ones with at least one registered project. */
export const licensed = async (userId: string, productIds: string[]) => new Set((await query<{ product_id: string }>("select distinct product_id from licenses where user_id = $1 and product_id = any($2::uuid[])", [userId, productIds])).map((r) => r.product_id));
