import type { Metadata } from "next";
import { CartPage } from "@/components/shop/cart-page";
export const metadata: Metadata = { title: "Your bag", robots: { index: false } };
export default async function Cart({ searchParams }: { searchParams: Promise<{ cancelled?: string }> }) { return <div className="wrap pt-8 lg:pt-12"><CartPage cancelled={!!(await searchParams).cancelled} /></div>; }
