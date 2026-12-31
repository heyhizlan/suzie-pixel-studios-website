"use client";
import { CURRENCIES, CURRENCY_COOKIE, isCode } from "@/lib/currencies";
import { cx } from "@/lib/util";

export interface CurrencyChoice { current: string; options: string[] }
/** Remembers the pick for a year and reloads, so every price on the page and in the bag changes together. */
export function CurrencyPicker({ current, options, dark, className }: CurrencyChoice & { dark?: boolean; className?: string }) {
  if (options.length < 2) return null;
  return (
    <label className={cx("inline-flex items-center gap-2 text-sm font-semibold", className)}>
      Currency
      <select value={current} className={cx("min-h-11 cursor-pointer rounded-lg border-2 px-2.5 font-semibold", dark ? "border-white/50 bg-cobalt text-white" : "border-line bg-white text-ink")}
        onChange={(e) => { document.cookie = `${CURRENCY_COOKIE}=${e.target.value}; path=/; max-age=31536000; samesite=lax`; location.reload(); }}>
        {options.map((c) => <option key={c} value={c}>{isCode(c) ? `${c}, ${CURRENCIES[c].name}` : c}</option>)}
      </select>
    </label>
  );
}
