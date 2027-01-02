import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { libraryTotal, plans } from "@/server/plus";

/** Prices come from the plan itself. Suzie+ is charged in USD whatever currency the shopper browses in, so the note says so. */
export async function PromoBar() {
  const total = await libraryTotal(), usd = (cents: number) => formatMoney(cents).replace(/\.00$/, "");
  const points = [...(total > 1 ? [`${total.toLocaleString("en-US")} printables`] : []), "Print at home or school", "Digital files, no shipping"];
  return (
    <aside aria-label="About the shop" className="bg-ink pt-[env(safe-area-inset-top)] text-white">
      <div className="wrap flex flex-wrap items-center justify-center gap-x-7 py-1 text-center text-xs leading-snug sm:text-[.8125rem] lg:min-h-9 lg:justify-between lg:text-sm">
        <ul className="flex gap-x-7 max-lg:hidden">{points.map((point) => <li key={point}>{point}</li>)}</ul>
        <p className="lg:hidden">{points.slice(0, 2).join(", ").replace(", Print", ", print")}</p>
        <Link href="/suzie-plus" className="group inline-flex min-h-6 flex-wrap items-center justify-center gap-x-1.5 rounded-sm sm:gap-x-2 focus-visible:outline-butter max-lg:w-full">
          <span className="font-bold text-butter underline decoration-2 underline-offset-[3px] group-hover:text-white">Suzie+ from {usd(plans.yearly.cents / 12)} a month*</span>
          <span className="text-[.6875rem] sm:text-xs">*{usd(plans.yearly.cents)} USD billed yearly</span>
        </Link>
      </div>
    </aside>
  );
}
