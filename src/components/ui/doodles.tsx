import { cx } from "@/lib/util";

const BURST = Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2, r = i % 2 ? 40 : 46.5; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; }).join("L");
/** Starburst price-tag sticker with a handwritten word. Decorative, so screen readers skip it. */
export function Burst({ children, color = "var(--color-sky)", tilt = -10, className }: { children: React.ReactNode; color?: string; tilt?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cx("badge pointer-events-none grid select-none place-items-center text-center font-hand leading-[.9] text-ink", className)} style={{ rotate: `${tilt}deg` }}>
      <svg viewBox="0 0 100 100" className="col-start-1 row-start-1 h-full w-full"><path d={`M${BURST}Z`} fill={color} stroke="#fff" strokeWidth="5" strokeLinejoin="round" style={{ paintOrder: "stroke" }} /></svg>
      <span className="relative col-start-1 row-start-1 max-w-[74%]">{children}</span>
    </span>
  );
}
/** Paper ticket with notched corners and an inner line. */
export function Ticket({ top, children, color = "var(--color-mint)", tilt = -7, className }: { top: string; children: React.ReactNode; color?: string; tilt?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cx("badge pointer-events-none grid w-40 select-none place-items-center text-center text-ink", className)} style={{ rotate: `${tilt}deg` }}>
      <svg viewBox="0 0 160 92" className="col-start-1 row-start-1 h-auto w-full" strokeLinejoin="round"><path d="M14 3h132a11 11 0 0 0 11 11v64a11 11 0 0 0-11 11H14A11 11 0 0 0 3 78V14A11 11 0 0 0 14 3z" fill={color} stroke="#fff" strokeWidth="6" /><path d="M19 10h122a14 14 0 0 0 9 9v54a14 14 0 0 0-9 9H19a14 14 0 0 0-9-9V19a14 14 0 0 0 9-9z" fill="none" stroke="var(--color-ink)" strokeOpacity=".45" strokeWidth="1.6" /></svg>
      <span className="relative col-start-1 row-start-1 grid gap-1"><span className="text-[.8125rem] font-bold uppercase leading-none tracking-[.12em]">{top}</span><span className="font-hand text-[1.75rem] leading-none">{children}</span></span>
    </span>
  );
}
