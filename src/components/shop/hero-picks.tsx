"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { CardDTO } from "@/server/catalog";
import { Icon } from "@/components/ui/icons";
import { Sticker } from "@/components/ui/sticker";
import { formatMoney } from "@/lib/money";
import { productPath } from "@/lib/util";
import { Picture } from "./product-image";

type Pick = { p: CardDTO; image: number };

export function HeroPicks({ sheets }: { sheets: Pick[] }) {
  const [slide, setSlide] = useState({ index: 0, previous: -1 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const picks = sheets.filter(({ p }) => p.images.length).slice(0, 3);
  const count = picks.length;
  const playing = count > 1 && !paused && !hovered && !focused && touchStart === null && !reducedMotion;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      setSlide(current => ({ index: (current.index + 1) % count, previous: current.index }));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [playing, count, slide.index]);

  if (!count) return null;
  const active = slide.index % count;
  const product = picks[active].p;
  function move(step: number) {
    const next = (active + step + count) % count;
    if (active !== next) setSlide({ index: next, previous: active });
  }

  return (
    <div role="region" aria-label="Featured printables" aria-roledescription="carousel" className="pick-stage"
      onPointerEnter={e => { if (e.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={e => setFocused(e.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}>
      <div className="pick-stack" onTouchStart={e => setTouchStart(e.touches[0].clientX)}
        onTouchCancel={() => setTouchStart(null)}
        onTouchEnd={e => {
          if (touchStart === null) return;
          const distance = e.changedTouches[0].clientX - touchStart;
          if (Math.abs(distance) > 48) move(distance < 0 ? 1 : -1);
          setTouchStart(null);
        }}>
        {picks.map(({ p, image }, i) => (
          <div key={p.id} className="pick-paper" data-flip={i === slide.previous && i !== active || undefined} data-order={(i - active + picks.length) % picks.length} inert={i !== active}>
            <Link href={productPath(p)} aria-label={`View ${p.name}`} className="block rounded-xl">
              <Picture image={p.images[image] ?? p.images[0]} alt="" priority={i === 0}
                sizes="(min-width: 640px) 360px, 72vw" className="aspect-[5/4] w-full rounded-xl object-contain" />
              <div className="flex min-h-16 items-center gap-3 px-1 pt-2">
                <span className="line-clamp-2 flex-1 font-display text-sm leading-tight text-ink sm:text-lg">{p.name}</span>
                <span className="flex items-center gap-1 rounded-full bg-butter px-2.5 py-1.5 text-sm font-bold text-ink sm:px-3 sm:py-2">
                  {p.price ? formatMoney(p.price, p.currency) : "Free"} <Icon name="arrow" size={16} />
                </span>
              </div>
            </Link>
          </div>
        ))}
        <Sticker name="pencil" size={92} tilt={16} eager className="pointer-events-none absolute -right-[13%] -top-[9%] z-10 h-auto w-[23%]" />
      </div>
      {picks.length > 1 && <div className="mt-5 flex items-center justify-center gap-2 sm:mt-7">
        <button className="pick-arrow" aria-label="Previous printable" onClick={() => move(-1)}><Icon name="arrow" className="rotate-180" /></button>
        {picks.map(({ p }, i) => <button key={p.id} aria-label={`Show ${p.name}`} aria-pressed={i === active}
          onClick={() => move(i - active)} className="grid h-11 w-7 place-items-center">
          <span className={i === active ? "h-2.5 w-6 rounded-full bg-butter" : "size-2.5 rounded-full bg-white/70"} />
        </button>)}
        <button className="pick-arrow" aria-label="Next printable" onClick={() => move(1)}><Icon name="arrow" /></button>
        {!reducedMotion && <button className="grid size-11 place-items-center rounded-full text-white hover:bg-white/15"
          aria-label={paused ? "Resume rotation" : "Pause rotation"} onClick={() => setPaused(!paused)}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
            <path d={paused ? "M4 2L16 9L4 16Z" : "M3 2h4v14H3zM11 2h4v14h-4z"} />
          </svg>
        </button>}
        <span className="sr-only" aria-live={playing ? "off" : "polite"}>{product.name}, {active + 1} of {picks.length}</span>
      </div>}
    </div>
  );
}
