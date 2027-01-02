import "server-only";
import { unstable_cache } from "next/cache";
import { getCardsById, getSettings, type CardDTO } from "./catalog";
import { one, tx } from "./db";

const SLOTS = [1, 2, 3, 4, 0]; // 0 is the mystery one
const MYSTERY_DAY = 15;
/** Something with a price, a picture and a personal license. */
const PICKABLE = `p.kind = 'single' and p.status = 'published' and exists (select 1 from product_images i where i.product_id = p.id)
  and exists (select 1 from product_variants v where v.product_id = p.id and v.is_active and v.license_type = 'personal' and v.price_minor > 0)`;
export const HAS_FILE = "exists (select 1 from product_files f join product_file_versions fv on fv.product_file_id = f.id and fv.is_current where f.product_id = p.id)";

/**
 * Draws this month's freebies the first time anyone asks, so no timer has to run. Everything gets a turn before anything repeats.
 * A pick that was unpublished, or has no file while another printable does, is swapped.
 */
export async function drawFreebies(month: string): Promise<{ slot: number; id: string }[]> {
  const first = `${month}-01`;
  if (!(await one("select to_regclass('public.freebies') as relation"))?.relation) return []; // code can go live before the migration
  return tx(async (q) => {
    await q("select pg_advisory_xact_lock(hashtext('freebies'))"); // two first visitors, one draw
    const have = await q<{ slot: number; id: string; ok: boolean; ready: boolean }>(`select b.slot, p.id, (${PICKABLE}) as ok, ${HAS_FILE} as ready from freebies b join products p on p.id = b.product_id where b.month = $1::date`, [first]);
    if (SLOTS.some((s) => !have.some((h) => h.slot === s && h.ok && h.ready))) {
      const next = await q<{ id: string; ready: boolean }>(`select p.id, ${HAS_FILE} as ready from products p where ${PICKABLE} and not exists (select 1 from freebies b where b.product_id = p.id and b.month = $1::date)
        order by ready desc, (select max(b.month) from freebies b where b.product_id = p.id) nulls first, random() limit ${SLOTS.length}`, [first]);
      for (const slot of SLOTS) {
        const now = have.find((h) => h.slot === slot), pick = next[0];
        if (!pick || (now?.ok && (now.ready || !pick.ready))) continue;
        next.shift();
        await q("insert into freebies (month, slot, product_id) values ($1::date, $2, $3) on conflict (month, slot) do update set product_id = excluded.product_id", [first, slot, pick.id]);
      }
    }
    return q<{ slot: number; id: string }>(`select b.slot, p.id from freebies b join products p on p.id = b.product_id where b.month = $1::date and ${PICKABLE} order by b.slot`, [first]);
  });
}

const load = unstable_cache(async (month: string, tz: string) => ({
  picks: await drawFreebies(month),
  opensAt: new Date((await one("select ($1::date + $2::int)::timestamp at time zone $3 as t", [`${month}-01`, MYSTERY_DAY - 1, tz]))!.t).toISOString(),
}), ["v1", "freebies"], { tags: ["catalog"], revalidate: 120 });

async function thisMonth(now: Date) {
  const tz = (await getSettings()).store.timezone || "UTC", part = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit" }).formatToParts(now), get = (t: string) => part.find((p) => p.type === t)!.value;
  const { picks, opensAt } = await load(`${get("year")}-${get("month")}`, tz), open = now >= new Date(opensAt);
  return { open, opensAt, name: new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "long" }).format(now), monthly: picks.filter((p) => p.slot).map((p) => p.id), mystery: picks.find((p) => !p.slot)?.id ?? null };
}

/** Free right now because of the month. A mystery that is still closed is not in here. */
export async function monthlyFreeIds(now = new Date()): Promise<string[]> {
  const m = await thisMonth(now);
  return m.open && m.mystery ? [...m.monthly, m.mystery] : m.monthly;
}

export interface Mystery { opensAt: string; leftMs: number; product: CardDTO | null }
const asFree = (c: CardDTO): CardDTO => ({ ...c, price: 0, was: c.was ?? c.price });
/** For the shop. Never says what a closed mystery is, only when it opens. */
export async function getFreebies(now = new Date()): Promise<{ month: string; items: CardDTO[]; mystery: Mystery | null }> {
  const m = await thisMonth(now), cards = (await getCardsById(await monthlyFreeIds(now))).map(asFree);
  return {
    month: m.name, items: cards.filter((c) => c.id !== m.mystery),
    mystery: m.mystery ? { opensAt: m.opensAt, leftMs: Math.max(0, +new Date(m.opensAt) - +now), product: cards.find((c) => c.id === m.mystery) ?? null } : null,
  };
}
