"use client";
import { useEffect, useId, useRef, useState } from "react";
import { formatMoney, minorFactor } from "@/lib/money";
const day = (d: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const nice = (max: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(max, 1) / 4)), s = [1, 2, 2.5, 5, 10].find((x) => x * p * 4 >= max)! * p; return s; };
/** Sales over time against the period before. Current is the one color; the past is context, so it stays grey. */
export function SalesChart({ data, currency, step }: { data: { date: string; prevDate: string; v: number; c: number; prev: number }[]; currency: string; step: number }) {
  const [i, setI] = useState<number | null>(null), box = useRef<SVGSVGElement>(null), id = useId();
  // Drawn at its real width, so the labels stay readable on a phone.
  const [W, setW] = useState(880);
  useEffect(() => { const ro = new ResizeObserver(([e]) => e.contentRect.width > 0 && setW(Math.round(e.contentRect.width))); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const f = minorFactor(currency), H = W < 600 ? 210 : 270, L = 40, R = 14, T = 14, B = 28, tick = nice(Math.max(...data.map((d) => Math.max(d.v, d.prev))) / f) , top = tick * 4;
  const x = (n: number) => L + (data.length === 1 ? (W - L - R) / 2 : (n * (W - L - R)) / (data.length - 1)), y = (v: number) => T + (H - T - B) * (1 - v / f / top), path = (k: "v" | "prev") => data.map((d, n) => `${n ? "L" : "M"}${x(n).toFixed(1)} ${y(d[k]).toFixed(1)}`).join("");
  const m = (v: number) => formatMoney(v, currency), every = Math.max(1, Math.ceil(data.length / (W < 600 ? 4 : 7))), at = i === null ? null : data[i];
  const pick = (cx: number) => { const r = box.current!.getBoundingClientRect(), px = ((cx - r.left) / r.width) * W; setI(Math.max(0, Math.min(data.length - 1, Math.round(((px - L) / (W - L - R)) * (data.length - 1))))); };
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap gap-x-5 text-sm text-text"><span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-[#c9561c]" />This period{step > 1 && ", by week"}</span><span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-[#8f8574]" />Period before</span></figcaption>
      <div className="relative">
        <svg ref={box} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full touch-pan-y select-none" role="img" aria-labelledby={id} tabIndex={0} onPointerMove={(e) => pick(e.clientX)} onPointerLeave={() => setI(null)} onBlur={() => setI(null)} onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); setI((n) => Math.min(data.length - 1, (n ?? -1) + 1)); } if (e.key === "ArrowLeft") { e.preventDefault(); setI((n) => Math.max(0, (n ?? data.length) - 1)); } }}>
          <title id={id}>Sales over time compared with the period before. The table below has every number.</title>
          {[0, 1, 2, 3, 4].map((n) => <g key={n}><line x1={L} x2={W - R} y1={y(n * tick * f)} y2={y(n * tick * f)} stroke="#e8dfcd" /><text x={L - 8} y={y(n * tick * f) + 4} textAnchor="end" fontSize="12" fill="#665d4e">{(n * tick).toLocaleString("en-US", { maximumFractionDigits: 1, notation: top >= 10000 ? "compact" : "standard" })}</text></g>)}
          {data.map((d, n) => n % every === 0 && <text key={d.date} x={x(n)} y={H - 6} textAnchor={n === 0 ? "start" : n > data.length - 3 ? "end" : "middle"} fontSize="12" fill="#665d4e">{day(d.date)}</text>)}
          <path d={`${path("v")}L${x(data.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="#ff9a68" opacity=".18" />
          <path d={path("prev")} fill="none" stroke="#8f8574" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <path d={path("v")} fill="none" stroke="#c9561c" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {at && <g><line x1={x(i!)} x2={x(i!)} y1={T} y2={H - B} stroke="#211d16" strokeWidth="1" /><circle cx={x(i!)} cy={y(at.prev)} r="4.5" fill="#8f8574" stroke="#fff" strokeWidth="2" /><circle cx={x(i!)} cy={y(at.v)} r="5" fill="#c9561c" stroke="#fff" strokeWidth="2" /></g>}
        </svg>
        {at && <div role="status" className="pointer-events-none absolute top-1 z-10 w-44 rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-small" style={{ left: `clamp(0px, calc(${(x(i!) / W) * 100}% + ${i! > data.length / 2 ? "-12rem" : "1rem"}), calc(100% - 11rem))` }}><p className="font-bold text-ink">{m(at.v)}</p><p className="text-muted">{step > 1 ? "Week of " : ""}{day(at.date)}, {at.c} {at.c === 1 ? "order" : "orders"}</p><p className="mt-1 text-muted">{m(at.prev)} on {day(at.prevDate)}</p></div>}
      </div>
      <details className="mt-2"><summary className="inline-flex min-h-9 items-center text-sm font-semibold text-rust">Show as a table</summary><div className="max-h-72 overflow-y-auto"><table className="tbl"><thead><tr><th>{step > 1 ? "Week of" : "Day"}</th><th className="num">Orders</th><th className="num">Sales</th><th className="num">Period before</th></tr></thead><tbody>{data.map((d) => <tr key={d.date}><td>{day(d.date)}</td><td className="num">{d.c}</td><td className="num">{m(d.v)}</td><td className="num">{m(d.prev)}</td></tr>)}</tbody></table></div></details>
    </figure>
  );
}
