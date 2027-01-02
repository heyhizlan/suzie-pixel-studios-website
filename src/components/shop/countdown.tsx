"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Counts down to a real moment. Starts from the server's clock, so the first paint matches. */
export function Countdown({ opensAt, leftMs }: { opensAt: string; leftMs: number }) {
  const r = useRouter(), [left, setLeft] = useState(leftMs), [when, setWhen] = useState("");
  const done = left <= 0;
  useEffect(() => {
    const end = Date.now() + leftMs, tick = () => { setLeft(Math.max(0, end - Date.now())); setWhen(new Date(opensAt).toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })); };
    const first = setTimeout(tick, 0), t = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [opensAt, leftMs]);
  useEffect(() => {
    if (!done) return;
    r.refresh();
    const t = setInterval(() => r.refresh(), 15000); // until the server agrees
    return () => clearInterval(t);
  }, [done, r]);
  if (done) return <p role="status" className="mt-4 font-display text-xl text-ink">Unwrapping it now…</p>;
  const s = Math.ceil(left / 1000), parts = [["days", Math.floor(s / 86400)], ["hrs", Math.floor(s / 3600) % 24], ["min", Math.floor(s / 60) % 60], ["sec", s % 60]] as const;
  return (
    <>
      <div aria-hidden="true" className="mt-4 flex gap-1.5 sm:gap-3">{parts.map(([l, n]) => <span key={l} className="grid w-12 place-items-center rounded-xl border-2 border-ink bg-white py-1.5 text-ink sm:w-18 sm:py-2.5"><span className="font-display text-xl leading-none tabular-nums sm:text-3xl">{String(n).padStart(2, "0")}</span><span className="mt-1 text-xs font-semibold">{l}</span></span>)}</div>
      <p className="mt-3 min-h-5 text-sm text-ink">{when && `Opens ${when}, your time.`}</p>
    </>
  );
}
