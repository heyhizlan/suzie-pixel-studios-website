import type { Metadata } from "next";
import { UnsubscribeForm } from "@/components/shop/unsubscribe-form";
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <div className="wrap max-w-2xl pt-12"><h1 className="t-h1">Unsubscribe</h1><UnsubscribeForm token={(await searchParams).token ?? ""} /></div>; }
