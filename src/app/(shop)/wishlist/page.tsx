import type { Metadata } from "next";
import Link from "next/link";
import { WishlistEmpty, WishlistGrid } from "@/components/shop/suggestions";
import { Sticker } from "@/components/ui/sticker";
export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };
export default function Wishlist() { return <div className="wrap pt-8 lg:pt-12"><h1 className="t-h1 mb-8">Wishlist</h1><WishlistGrid /><WishlistEmpty><div className="flex flex-col items-start gap-6 rounded-2xl bg-pink p-8 sm:flex-row sm:items-center"><Sticker name="heart" size={120} tilt={-7} eager /><div><h2 className="t-h3">Nothing saved yet</h2><p className="mt-2 max-w-md">Tap the heart on anything you want to come back to.</p><Link href="/shop" className="btn btn-primary mt-4">Explore printables</Link></div></div></WishlistEmpty></div>; }
