import { z } from "zod";
import { addToCart, getCart, removeFromCart, setCode } from "@/server/cart";
import { json, readBody } from "@/server/http";
import { allow, ipHash } from "@/server/security";
const Body = z.discriminatedUnion("action", [z.object({ action: z.literal("add"), variantId: z.uuid() }), z.object({ action: z.literal("remove"), variantId: z.uuid() }), z.object({ action: z.literal("code"), code: z.string().max(40).nullable() })]);
export async function POST(req: Request) {
  const b = await readBody(req, (v) => Body.parse(v));
  if (b instanceof Response) return b;
  if (!(await allow(`cart:${await ipHash()}`, 240, 600))) return json({ error: "That was a lot of clicks. Wait a minute and try again." }, 429);
  let extra = {};
  if (b.action === "add") extra = await addToCart(b.variantId);
  else if (b.action === "remove") await removeFromCart(b.variantId);
  else { if (b.code && !(await allow(`code:${await ipHash()}`, 20, 600))) return json({ error: "Too many codes tried. Wait a few minutes." }, 429); await setCode(b.code); }
  return json({ ...extra, cart: await getCart() });
}
