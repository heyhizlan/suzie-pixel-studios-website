import { expect, it, vi } from "vitest";
import { addToCart } from "@/server/cart";
import { getLibrary } from "@/server/account";
import { one, query } from "@/server/db";
import { drawFreebies, getFreebies, monthlyFreeIds } from "@/server/freebies";
import { claimFree } from "@/server/orders";

vi.unmock("@/server/freebies");
const picks = async (m: string) => (await drawFreebies(m)).map((p) => p.id);
it("draws five different printables a month and keeps them", async () => {
  const [a, b] = await Promise.all([picks("2030-01"), picks("2030-01")]);
  expect(new Set(a).size).toBe(5); expect(b).toEqual(a); expect(await picks("2030-01")).toEqual(a);
  const next = await picks("2030-02");
  expect(next.some((id) => a.includes(id))).toBe(false);
});
it("swaps a pick that was unpublished, and one without a file once another has one", async () => {
  const [a, b, ...rest] = await picks("2030-03");
  await query("update products set status = 'draft' where id = $1", [a]);
  const after = await picks("2030-03");
  expect(after).toHaveLength(5); expect(after).not.toContain(a); expect(after.slice(1)).toEqual([b, ...rest]);
  await query("update products set status = 'published' where id = $1", [a]);
  await query("update product_file_versions set is_current = false where product_file_id in (select id from product_files where product_id = $1)", [b]);
  expect(await picks("2030-03")).not.toContain(b);
  await query("update product_file_versions set is_current = true where product_file_id in (select id from product_files where product_id = $1)", [b]);
});
it("keeps its picks when nothing has a file yet", async () => {
  await query("create table saved as select id from product_file_versions where is_current");
  await query("update product_file_versions set is_current = false");
  const a = await picks("2030-04");
  expect(a).toHaveLength(5); expect(await picks("2030-04")).toEqual(a);
  await query("update product_file_versions set is_current = true where id in (select id from saved)");
  await query("drop table saved");
});
it("hides the mystery until the 15th in the store's time zone", async () => {
  const tz = (await one("select value ->> 'timezone' as t from site_settings where key = 'store'"))!.t;
  expect(tz).toBe("Asia/Kuala_Lumpur");
  const before = new Date("2030-05-14T15:59:59Z"), after = new Date("2030-05-14T16:00:00Z"), mystery = (await picks("2030-05"))[0];
  const shut = await getFreebies(before), open = await getFreebies(after);
  expect(shut).toMatchObject({ month: "May", mystery: { product: null, leftMs: 1000 } });
  expect(JSON.stringify(shut)).not.toContain(mystery); expect(await monthlyFreeIds(before)).not.toContain(mystery);
  expect(open.mystery!.product).toMatchObject({ id: mystery, price: 0 }); expect(open.mystery!.product!.was).toBeGreaterThan(0);
  expect((await getFreebies(new Date("2030-05-31T16:00:00Z"))).month).toBe("June");
});
it("lets a customer claim this month's picks only, and download them", async () => {
  const u = (await one("insert into auth.users (email) values ('freebie@example.com') returning id"))!.id, [id] = await monthlyFreeIds();
  const other = (await one("select p.id from products p join product_variants v on v.product_id = p.id where p.kind = 'single' and v.price_minor > 0 and not p.id = any($1::uuid[]) and p.id not in (select product_id from freebies where month < '2030-01-01') limit 1", [await monthlyFreeIds()]))!.id;
  await expect(claimFree(u, other)).rejects.toThrow(/not free/);
  await claimFree(u, id);
  expect(await one("select source, license_type from entitlements where user_id = $1", [u])).toEqual({ source: "free", license_type: "personal" });
  const [item] = await getLibrary(u); expect(item).toMatchObject({ productId: id, source: "free" }); expect(item.files.some((f) => f.ready)).toBe(true);
  expect((await addToCart((await one("select id from product_variants where product_id = $1 and license_type = 'personal'", [id]))!.id)).reason).toMatch(/free this month/);
});
