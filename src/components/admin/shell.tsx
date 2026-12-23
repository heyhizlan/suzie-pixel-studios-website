"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/actions";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
export function AdminNav({ groups, who }: { groups: { title: string; links: [string, string][] }[]; who: string }) {
  const p = usePathname(), [open, setOpen] = useState(false);
  const list = <div className="flex h-full flex-col"><nav aria-label="Admin" className="flex-1">{groups.map((g) => <div key={g.title} className="mb-3.5"><p className="mb-0.5 px-3 text-sm text-muted">{g.title}</p><ul>{g.links.map(([l, h]) => <li key={h}><Link href={h} onClick={() => setOpen(false)} aria-current={(h === "/admin" ? p === h : p.startsWith(h)) ? "page" : undefined} className="flex min-h-10 items-center rounded-lg px-3 lg:min-h-9 font-semibold text-ink hover:bg-peri aria-[current]:bg-ink aria-[current]:text-white">{l}</Link></li>)}</ul></div>)}</nav>
    <div className="border-t border-line px-3 pt-3 text-sm"><p className="truncate text-muted">{who}</p><p className="mt-1 flex gap-4"><Link href="/" className="inline-flex min-h-9 items-center font-semibold text-cobalt hover:underline">View shop</Link><button form="admin-out" className="min-h-9 font-semibold text-cobalt hover:underline">Sign out</button></p></div></div>;
  return (
    <>
      <form id="admin-out" action={signOut} />
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white px-4 lg:hidden"><Link href="/admin" aria-label="Admin overview"><Logo className="h-8 w-auto" /></Link><button type="button" className="icon-btn" aria-label="Open admin menu" onClick={() => setOpen(true)}><Icon name="menu" /></button></header>
      <Dialog open={open} onClose={() => setOpen(false)} kind="drawer" className="sm:max-w-xs" label="Admin menu"><div className="flex h-full flex-col p-4"><button type="button" className="icon-btn mb-2 self-end" aria-label="Close menu" onClick={() => setOpen(false)}><Icon name="close" /></button><div className="flex-1 overflow-y-auto">{list}</div></div></Dialog>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-line px-3 py-5 lg:flex"><Link href="/admin" aria-label="Admin overview" className="mb-5 block px-3"><Logo className="h-9 w-auto" /></Link><div className="flex-1">{list}</div></aside>
    </>
  );
}
