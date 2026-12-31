import { cx } from "@/lib/util";
export const STICKERS = ["apple", "pencil", "clock", "popper", "books", "planner", "worksheet", "bear", "certificate", "cupcake", "calendar", "gift", "magnifier", "download", "printer", "sun", "envelope", "bag", "heart", "pixel"] as const;
/** Our own die-cut sticker set (public/stickers). Decorative unless an alt is given. */
export function Sticker({ name, size = 96, tilt = 0, className, alt = "", eager }: { name: string; size?: number; tilt?: number; className?: string; alt?: string; eager?: boolean }) {
  return <img src={`/stickers/${(STICKERS as readonly string[]).includes(name) ? name : "sun"}.svg`} alt={alt} width={size} height={size} loading={eager ? "eager" : "lazy"} decoding="async" className={cx("sticker select-none", className)} style={{ rotate: `${tilt}deg` }} />;
}
