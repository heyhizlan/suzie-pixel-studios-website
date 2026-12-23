"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const L = [["Overview", "/account"], ["My downloads", "/account/downloads"], ["Orders", "/account/orders"], ["Wishlist", "/wishlist"], ["Settings", "/account/settings"]];
export function AccountNav() {
  const p = usePathname();
  return <nav aria-label="Account" className="scrollbar-none -mx-4 overflow-x-auto border-b border-line px-4 lg:mx-0 lg:border-0 lg:px-0"><ul className="flex gap-6 lg:block">{L.map(([l, h]) => <li key={h} className="shrink-0"><Link href={h} aria-current={(h === "/account" ? p === h : p.startsWith(h)) ? "page" : undefined} className="inline-flex min-h-12 items-center border-b-[3px] border-transparent font-semibold text-muted hover:text-ink aria-[current]:border-coral aria-[current]:text-ink lg:min-h-11 lg:text-[1.0625rem]">{l}</Link></li>)}</ul></nav>;
}
