import Link from "next/link";
import type { Mystery } from "@/server/freebies";
import { Burst } from "@/components/ui/doodles";
import { Sticker } from "@/components/ui/sticker";
import { productPath } from "@/lib/util";
import { Countdown } from "./countdown";
import { Picture } from "./product-image";

export function MysteryFreebie({ m, month }: { m: Mystery; month: string }) {
  const p = m.product, im = p?.images[0];
  return (
    <section aria-labelledby="mystery" className="panel relative flex items-center gap-5 bg-lavender p-5 sm:gap-10 sm:p-8 lg:px-12">
      <div className="relative shrink-0">
        {im ? <span className="sheet block w-28 sm:w-52" style={{ rotate: "-3deg" }}><Picture image={im} alt="" sizes="(min-width: 640px) 208px, 112px" className="block h-auto w-full" /></span>
          : <><Sticker name="gift" size={170} tilt={-6} className="h-auto w-24 sm:w-44" /><Burst color="var(--color-pink)" tilt={12} className="absolute -right-4 -top-4 h-12 w-12 text-[1.6rem] sm:h-20 sm:w-20 sm:text-[2.5rem]">?</Burst></>}
      </div>
      <div className="min-w-0 flex-1">
        <h2 id="mystery" className="t-h2">{p ? "The mystery is out." : "Mystery freebie"}</h2>
        {p ? <><p className="mt-2 text-ink"><strong>{p.name}</strong> is free until the end of {month}.</p><Link href={productPath(p)} className="btn btn-ink mt-4">Get it free</Link></>
          : <><p className="mt-2 max-w-md text-ink">One more free printable is wrapped up in here. It opens for everyone at the same moment.</p><Countdown key={m.opensAt} opensAt={m.opensAt} leftMs={m.leftMs} /></>}
      </div>
    </section>
  );
}
