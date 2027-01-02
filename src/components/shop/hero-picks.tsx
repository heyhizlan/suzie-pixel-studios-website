"use client";

import Link from "next/link";
import { useState } from "react";
import type { CardDTO } from "@/server/catalog";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";
import { formatMoney } from "@/lib/money";
import { productPath } from "@/lib/util";
import { Picture } from "./product-image";

type Pick = { p: CardDTO; image: number };

export function HeroPicks({ sheets }: { sheets: Pick[] }) {
  const [index, setIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const picks = sheets.filter(({ p }) => p.images.length).slice(0, 3);
  if (!picks.length) return null;
  const active = index % picks.length;
  const product = picks[active].p;
  function move(step: number) {
    setIndex(current => (current + step + picks.length) % picks.length);
  }

  return (
    <div role="region" aria-label="Featured printables" aria-roledescription="carousel" className="pick-stage">
      <div className="pick-stack" onTouchStart={e => setTouchStart(e.touches[0].clientX)}
        onTouchEnd={e => {
          if (touchStart === null) return;
          const distance = e.changedTouches[0].clientX - touchStart;
          if (Math.abs(distance) > 48) move(distance < 0 ? 1 : -1);
          setTouchStart(null);
        }}>
        {picks.map(({ p, image }, i) => (
          <div key={p.id} className="pick-paper" data-order={(i - active + picks.length) % picks.length} inert={i !== active}>
            <Link href={productPath(p)} aria-label={`View ${p.name}`} className="block rounded-xl">
              <Picture image={p.images[image] ?? p.images[0]} alt="" priority={i === 0}
                sizes="(min-width: 640px) 360px, 72vw" className="aspect-[5/4] w-full rounded-xl object-contain" />
              <div className="flex min-h-16 items-center gap-3 px-1 pt-2">
                <span className="line-clamp-2 flex-1 font-display text-base leading-tight text-ink sm:text-lg">{p.name}</span>
                <span className="flex items-center gap-1 rounded-full bg-butter px-3 py-2 text-sm font-bold text-ink">
                  {p.price ? formatMoney(p.price, p.currency) : "Free"} <Icon name="arrow" size={16} />
                </span>
              </div>
            </Link>
          </div>
        ))}
        <Sticker name="pencil" size={92} tilt={16} eager className="pointer-events-none absolute -right-[13%] -top-[9%] z-10 h-auto w-[23%]" />
      </div>
      {picks.length > 1 && <div className="mt-7 flex items-center justify-center gap-2">
        <button className="pick-arrow" aria-label="Previous printable" onClick={() => move(-1)}><Icon name="arrow" className="rotate-180" /></button>
        {picks.map(({ p }, i) => <button key={p.id} aria-label={`Show ${p.name}`} aria-pressed={i === active}
          onClick={() => setIndex(i)} className="grid h-11 w-7 place-items-center">
          <span className={i === active ? "h-2.5 w-6 rounded-full bg-butter" : "size-2.5 rounded-full bg-white/70"} />
        </button>)}
        <button className="pick-arrow" aria-label="Next printable" onClick={() => move(1)}><Icon name="arrow" /></button>
        <span className="sr-only" aria-live="polite">{product.name}, {active + 1} of {picks.length}</span>
      </div>}
    </div>
  );
}
