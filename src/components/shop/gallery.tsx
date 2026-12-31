"use client";
import { useRef, useState } from "react";
import type { ImageDTO } from "@/server/catalog";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { cx } from "@/lib/util";
import { Picture } from "./product-image";

/** Desktop: every page laid out on the table, in its own proportions. Phone: swipe through them. */
export function Gallery({ images, name, fallback }: { images: ImageDTO[]; name: string; fallback: string }) {
  const [zoom, setZoom] = useState<number | null>(null), [at, setAt] = useState(0), [all, setAll] = useState(false), strip = useRef<HTMLUListElement>(null);
  if (!images.length) return <div className="grid aspect-[5/4] panel place-items-center text-muted" style={{ background: fallback }}>Pictures are on their way.</div>;
  const move = (d: number) => setZoom((z) => (z === null ? z : (z + d + images.length) % images.length)), z = zoom === null ? null : images[zoom], limit = all ? images.length : 5;
  const scrollTo = (i: number) => { const el = strip.current!; el.scrollTo({ left: el.clientWidth * i, behavior: "smooth" }); };
  return (
    <div className="min-w-0">
      <ul ref={strip} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} tabIndex={0} aria-label={`Pictures of ${name}`} className="scrollbar-none -mx-4 flex snap-x border-b-[3px] border-ink sm:max-lg:mx-0 sm:max-lg:rounded-(--radius-panel) sm:max-lg:border-[3px] lg:border-0 snap-mandatory overflow-x-auto bg-(--bg) lg:mx-0 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:overflow-visible lg:bg-transparent" style={{ "--bg": images[0].background ?? fallback } as React.CSSProperties}>
        {images.map((im, i) => (
          <li key={im.url} className={cx("flex w-full shrink-0 snap-center items-center lg:block", i === 0 && "lg:col-span-2", i >= limit && "lg:hidden")}>
            <button type="button" onClick={() => setZoom(i)} aria-label={`Zoom picture ${i + 1} of ${images.length}`} className="group relative flex aspect-[5/4] w-full cursor-zoom-in items-center lg:block lg:aspect-auto overflow-hidden lg:rounded-(--radius-panel) lg:border-[3px] lg:border-ink" style={{ background: im.background ?? fallback }}>
              <Picture image={im} alt={im.alt || `${name}, picture ${i + 1}`} priority={i === 0} sizes={i === 0 ? "(min-width: 1024px) 56vw, 100vw" : "(min-width: 1024px) 28vw, 100vw"} className="mx-auto block h-full w-full object-contain lg:h-auto lg:max-h-[46rem]" />
              <span className="absolute bottom-3 right-3 hidden rounded-full border-2 border-ink bg-butter p-2 text-ink opacity-0 transition-opacity group-hover:opacity-100 lg:block"><Icon name="zoom" size={20} /></span>
            </button>
          </li>
        ))}
      </ul>
      {images.length > 1 && <div className="mt-3 flex justify-center gap-1 lg:hidden">{images.map((im, i) => <button key={im.url} type="button" onClick={() => scrollTo(i)} aria-label={`Show picture ${i + 1}`} aria-current={at === i || undefined} className="grid h-7 w-6 place-items-center"><span className={cx("h-2.5 w-2.5 rounded-[3px] border-[1.5px] border-ink transition-colors", at === i ? "rotate-12 bg-tang" : "bg-white")} /></button>)}</div>}
      {images.length > limit && <button type="button" className="btn btn-outline mt-4 hidden w-full lg:flex" onClick={() => setAll(true)}>Show all {images.length} pictures</button>}
      <Dialog open={!!z} onClose={() => setZoom(null)} kind="modal" className="h-[100dvh] w-screen rounded-none! bg-cream" label={`${name}, enlarged`}>
        {z && <div className="relative h-full" onKeyDown={(e) => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); }}>
          <ZoomImage key={z.url} im={z} name={name} />
          <button type="button" autoFocus aria-label="Close picture" className="icon-btn absolute right-3 top-[max(.75rem,env(safe-area-inset-top))] border-2 border-ink bg-cream" onClick={() => setZoom(null)}><Icon name="close" /></button>
          {images.length > 1 && <div className="absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] flex items-center justify-center gap-3"><button type="button" aria-label="Previous picture" className="icon-btn border-2 border-ink bg-cream" onClick={() => move(-1)}><Icon name="arrow" className="rotate-180" /></button><span className="rounded-full border-2 border-ink bg-cream px-3 py-1 text-sm font-semibold tabular-nums shadow-md">{zoom! + 1} of {images.length}</span><button type="button" aria-label="Next picture" className="icon-btn border-2 border-ink bg-cream" onClick={() => move(1)}><Icon name="arrow" /></button></div>}
        </div>}
      </Dialog>
    </div>
  );
}
function ZoomImage({ im, name }: { im: ImageDTO; name: string }) {
  const [big, setBig] = useState(false);
  return <div className={cx("h-full w-full", big ? "overflow-auto" : "grid place-items-center overflow-hidden")}><button type="button" onClick={() => setBig(!big)} aria-label={big ? "Fit to screen" : "Zoom in"} className={big ? "block w-max cursor-zoom-out" : "h-full w-full cursor-zoom-in p-3"}><Picture image={im} alt={im.alt || name} sizes="1600px" priority className={big ? "h-auto w-[max(150vw,1400px)] max-w-none" : "h-full w-full object-contain"} /></button></div>;
}
