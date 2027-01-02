import "server-only";
import { cookies } from "next/headers";
import { getUser } from "./auth";
import { one, query, tx, type Sql } from "./db";
import { convert, type Fx } from "@/lib/currencies";
import { formatMoney } from "@/lib/money";
import { LIVE } from "./catalog";
import { monthlyFreeIds } from "./freebies";
import { CURRENCY, getFx, LIST_PRICE, PRICE_NOW, visitorCurrency } from "./currency";
import { price, type Discount, type PriceLine } from "./pricing";
import { randomToken, sha256 } from "./security";

const COOKIE = "sps_cart";
export interface CartLine extends PriceLine {
  slug: string; kind: string; name: string; variantName: string; licenseType: string; currency: string; image: string | null; background: string | null; owned: boolean; coveredBy: string | null;
}
export interface CartDTO {
  lines: CartLine[]; count: number; subtotal: number; discount: number; total: number; currency: string; code: string | null; codeMessage: string | null;
  appliedLabel: string | null; notices: string[]; hint: string | null;
}

/** Exported for tests: everything is re-read from the database, nothing from the browser. Prices follow the currency asked for, so a bag never mixes them. */
export async function loadLines(q: Sql, cartId: string, userId: string | null, fx: Fx = null): Promise<CartLine[]> {
  const rows = await q(
    `select v.id as variant_id, v.name as variant_name, v.license_type, ${LIST_PRICE("v", fx)} as price_minor, ${PRICE_NOW("v", fx)} as price_now, ${CURRENCY("v", fx)} as currency, p.id, p.slug, p.kind, p.name, p.image_background,
        array(select pc.category_id::text from product_categories pc where pc.product_id = p.id union select k.parent_id::text from product_categories pc join categories k on k.id = pc.category_id where pc.product_id = p.id and k.parent_id is not null) as cats,
        coalesce((select x ->> 'url' from product_images i, jsonb_array_elements(i.variants) x where i.product_id = p.id and x ->> 'fmt' = 'webp' order by i.position, (x ->> 'w')::int limit 1), (select url from product_images i where i.product_id = p.id order by position limit 1)) as image,
        ($2::uuid is not null and (case when p.kind = 'bundle' then
            exists (select 1 from bundle_items b where b.bundle_id = p.id) and not exists (select 1 from bundle_items b where b.bundle_id = p.id and not exists (select 1 from entitlements e where e.user_id = $2::uuid and e.product_id = b.product_id and e.status = 'active'))
          else exists (select 1 from entitlements e where e.user_id = $2::uuid and e.product_id = p.id and e.status = 'active' and e.license_type = v.license_type) end)) as owned,
        (select b.name from cart_items c2 join product_variants v2 on v2.id = c2.variant_id join products b on b.id = v2.product_id and b.kind = 'bundle' join bundle_items bi on bi.bundle_id = b.id
          where c2.cart_id = ci.cart_id and bi.product_id = p.id and v.license_type = 'personal' limit 1) as covered_by
     from cart_items ci join product_variants v on v.id = ci.variant_id and v.is_active join products p on p.id = v.product_id
     where ci.cart_id = $1 and ${LIVE} order by ci.created_at, p.name`, [cartId, userId]);
  return rows.map((r) => ({ variantId: r.variant_id, productId: r.id, categoryIds: r.cats, unit: r.price_now, list: r.price_minor, slug: r.slug, kind: r.kind, name: r.name, variantName: r.variant_name, licenseType: r.license_type, currency: r.currency.trim(), image: r.image, background: r.image_background, owned: r.owned, coveredBy: r.covered_by }));
}

const toDiscount = (r: Record<string, never>): Discount => ({ id: r.id, code: r.code, description: r.description, kind: r.kind, value: r.value, isAutomatic: r.is_automatic, minSubtotal: r.min_subtotal_minor, scope: r.scope, categoryIds: r.category_ids, productIds: r.product_ids });
/** Amounts are typed in the store's currency. Text that mentions one ("$3 off over $25") is rewritten to match what is really taken off. */
function localDiscount(d: Discount, fx: NonNullable<Fx>): Discount {
  const value = d.kind === "fixed" ? convert(d.value, fx) : d.value, minSubtotal = convert(d.minSubtotal, fx), m = (n: number) => formatMoney(n, fx.currency).replace(/\.00$/, "");
  const description = /([$€£]|\b(USD|SGD|MYR|EUR|RM))\s?\d/.test(d.description) ? `${d.kind === "fixed" ? m(value) : `${value}%`} off${d.scope === "all" ? "" : " selected printables"}${minSubtotal ? ` when you spend ${m(minSubtotal)}` : ""}` : d.description;
  return { ...d, value, minSubtotal, description };
}
const USABLE = `d.is_active and (d.starts_at is null or d.starts_at <= now()) and (d.ends_at is null or d.ends_at > now())
  and (d.max_redemptions is null or (select count(*) from discount_redemptions r where r.discount_id = d.id) < d.max_redemptions)
  and (d.per_customer_limit is null or $1::uuid is null or (select count(*) from discount_redemptions r where r.discount_id = d.id and r.user_id = $1::uuid) < d.per_customer_limit)`;
export async function usableDiscounts(q: Sql, userId: string | null, code: string | null, fx: Fx = null) {
  const rows = await q<Record<string, never>>(`select d.* from discount_codes d where ${USABLE} and (d.is_automatic or upper(d.code) = upper($2::text))`, [userId, code]);
  return rows.map(toDiscount).map((d) => (fx ? localDiscount(d, fx) : d));
}

async function currentCart(create = false): Promise<{ id: string; code: string | null; userId: string | null } | null> {
  const user = await getUser(), jar = await cookies(), token = jar.get(COOKIE)?.value;
  if (user) {
    const c = await one("select id, discount_code from carts where user_id = $1", [user.id]) ?? (create ? await one("insert into carts (user_id) values ($1) on conflict (user_id) do update set updated_at = now() returning id, discount_code", [user.id]) : null);
    return c && { id: c.id, code: c.discount_code, userId: user.id };
  }
  if (token) {
    const c = await one("select id, discount_code from carts where guest_token_hash = $1", [await sha256(token)]);
    if (c) return { id: c.id, code: c.discount_code, userId: null };
  }
  if (!create) return null;
  const t = randomToken();
  const c = await one("insert into carts (guest_token_hash) values ($1) returning id", [await sha256(t)]);
  jar.set(COOKIE, t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 180 * 86400 });
  return { id: c!.id, code: null, userId: null };
}

const EMPTY: CartDTO = { lines: [], count: 0, subtotal: 0, discount: 0, total: 0, currency: "USD", code: null, codeMessage: null, appliedLabel: null, notices: [], hint: null };

export async function summarise(q: Sql, cartId: string, userId: string | null, code: string | null, fx: Fx = null): Promise<CartDTO> {
  const lines = await loadLines(q, cartId, userId, fx), ds = await usableDiscounts(q, userId, code, fx), t = price(lines, ds);
  const entered = code ? ds.find((d) => d.code?.toUpperCase() === code.toUpperCase()) : null;
  const next = ds.filter((d) => d.isAutomatic && d.minSubtotal > t.subtotal && t.subtotal > 0).sort((a, b) => a.minSubtotal - b.minSubtotal)[0];
  return {
    lines, count: lines.length, subtotal: t.subtotal, discount: t.discount, total: t.total, currency: lines[0]?.currency ?? fx?.currency ?? "USD", code,
    codeMessage: !code ? null : !entered ? "This code is not valid right now." : t.applied?.id === entered.id ? null : t.applied ? "You already have a better discount, so we kept that one." : entered.minSubtotal > t.subtotal ? "Your bag has not reached the minimum for this code yet." : "This code does not apply to anything in your bag.",
    appliedLabel: t.applied ? t.applied.code ?? t.applied.description : null,
    notices: [...lines.filter((l) => l.owned).map((l) => `You already own ${l.name}. Remove it to continue.`), ...lines.filter((l) => l.coveredBy).map((l) => `${l.name} is already part of the ${l.coveredBy}.`)],
    hint: next && !t.applied ? `${next.description}|${next.minSubtotal - t.subtotal}` : null,
  };
}
export async function getCart(): Promise<CartDTO> {
  const c = await currentCart(), { fx, current } = await visitorCurrency();
  return c ? summarise(query, c.id, c.userId, c.code, fx) : { ...EMPTY, currency: current };
}
export async function addToCart(variantId: string): Promise<{ added: boolean; reason?: string }> {
  const ok = await one<{ price: number; product_id: string; license_type: string }>(`select ${PRICE_NOW("v", await getFx())} as price, p.id as product_id, v.license_type from product_variants v join products p on p.id = v.product_id where v.id = $1 and v.is_active and ${LIVE}`, [variantId]);
  if (!ok) return { added: false, reason: "This printable is not available any more." };
  if (ok.price === 0) return { added: false, reason: "This one is free. Claim it from its page." };
  if (ok.license_type === "personal" && (await monthlyFreeIds()).includes(ok.product_id)) return { added: false, reason: "This one is free this month. Claim it from its page." };
  const c = (await currentCart(true))!;
  if (c.userId && (await one("select 1 from entitlements where user_id = $1 and product_id = $2 and license_type = $3 and status = 'active'", [c.userId, ok.product_id, ok.license_type])))
    return { added: false, reason: "You already own this. It is waiting in My downloads." };
  const r = await query("insert into cart_items (cart_id, variant_id) values ($1, $2) on conflict do nothing returning 1", [c.id, variantId]);
  await query("update carts set updated_at = now() where id = $1", [c.id]);
  return r.length ? { added: true } : { added: false, reason: "Already in your bag. One copy is all you need." };
}
export async function removeFromCart(variantId: string) {
  const c = await currentCart();
  if (c) await query("delete from cart_items where cart_id = $1 and variant_id = $2", [c.id, variantId]);
}
export async function setCode(code: string | null) {
  const c = await currentCart(!!code);
  if (c) await query("update carts set discount_code = $2 where id = $1", [c.id, code?.trim().slice(0, 40) || null]);
}
export const cartRef = () => currentCart();

/** Called straight after sign-in: moves the guest bag into the customer's bag and drops the cookie. */
export async function mergeGuestCart(userId: string) {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  if (!token) return;
  const hash = await sha256(token);
  await tx((q) => mergeCarts(q, hash, userId));
  jar.delete(COOKIE);
}
export async function mergeCarts(q: Sql, guestHash: string, userId: string) {
  const [g] = await q("select id, discount_code from carts where guest_token_hash = $1 for update", [guestHash]);
  if (!g) return;
  const [u] = await q("insert into carts (user_id) values ($1) on conflict (user_id) do update set updated_at = now() returning id", [userId]);
  await q("insert into cart_items (cart_id, variant_id, created_at) select $1, variant_id, created_at from cart_items where cart_id = $2 on conflict do nothing", [u.id, g.id]);
  await q("update carts set discount_code = coalesce(discount_code, $2) where id = $1", [u.id, g.discount_code]);
  await q("delete from carts where id = $1", [g.id]);
}
