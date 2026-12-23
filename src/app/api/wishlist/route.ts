import { z } from "zod";
import { getUser } from "@/server/auth";
import { getWishlistIds, setWish } from "@/server/account";
import { json, readBody } from "@/server/http";
import { query } from "@/server/db";
const Body = z.union([z.object({ productId: z.uuid(), on: z.boolean() }), z.object({ merge: z.array(z.uuid()).max(200) })]);
export async function POST(req: Request) {
  const b = await readBody(req, (v) => Body.parse(v));
  if (b instanceof Response) return b;
  const u = await getUser();
  if (!u) return json({ error: "Sign in to save this to your account." }, 401);
  if ("merge" in b) await query("insert into wishlists (user_id, product_id) select $1, id from products where id = any($2::uuid[]) on conflict do nothing", [u.id, b.merge]);
  else await setWish(u.id, b.productId, b.on);
  return json({ wishlist: await getWishlistIds(u.id) });
}
