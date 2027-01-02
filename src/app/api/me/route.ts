import { plusLibrary } from "@/server/plus";
import { getUser } from "@/server/auth";
import { getCart } from "@/server/cart";
import { getOwned, getWishlistIds } from "@/server/account";
import { json } from "@/server/http";
export async function GET() {
  const user = await getUser();
  const cart = await getCart();
  const plus = user ? (await plusLibrary(user.id)).map(item => item.product_id) : [];
  return json({ plus, user: user && { firstName: user.firstName, email: user.email }, cart, wishlist: user ? await getWishlistIds(user.id) : [], owned: user ? await getOwned(user.id) : {} });
}
