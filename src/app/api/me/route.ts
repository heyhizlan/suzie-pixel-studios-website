import { getUser } from "@/server/auth";
import { getCart } from "@/server/cart";
import { getOwned, getWishlistIds } from "@/server/account";
import { json } from "@/server/http";
export async function GET() {
  const user = await getUser();
  const cart = await getCart();
  return json({ user: user && { firstName: user.firstName, email: user.email }, cart, wishlist: user ? await getWishlistIds(user.id) : [], owned: user ? await getOwned(user.id) : {} });
}
