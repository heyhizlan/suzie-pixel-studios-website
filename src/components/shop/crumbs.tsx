import Link from "next/link";
import { siteUrl } from "@/server/env";
import { JsonLd } from "./json-ld";
export function Crumbs({ trail, className }: { trail: [string, string][]; className?: string }) {
  const all: [string, string][] = [["Home", "/"], ...trail];
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-2 text-sm text-ink/80">{all.map(([n, h], i) => <li key={h} className="flex items-center gap-x-2">{i > 0 && <span aria-hidden="true">/</span>}{i === all.length - 1 ? <span aria-current="page" className="text-ink">{n}</span> : <Link href={h} className="inline-flex min-h-8 items-center hover:text-cobalt hover:underline">{n}</Link>}</li>)}</ol>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: all.map(([name, h], i) => ({ "@type": "ListItem", position: i + 1, name, item: siteUrl() + h })) }} />
    </nav>
  );
}
export function PageHead({ title, text, sticker, tint = "#E3E8FF", children }: { title: string; text?: string; sticker?: React.ReactNode; tint?: string; children?: React.ReactNode }) {
  return <div className="overflow-hidden" style={{ backgroundColor: tint }}><div className="wrap flex items-center justify-between gap-8 py-8 lg:py-11"><div className="min-w-0">{children}<h1 className="t-h1 mt-3">{title}</h1>{text && <p className="mt-3 max-w-xl text-[1.0625rem]">{text}</p>}</div>{sticker && <div className="hidden shrink-0 pr-[4%] sm:block">{sticker}</div>}</div></div>;
}
