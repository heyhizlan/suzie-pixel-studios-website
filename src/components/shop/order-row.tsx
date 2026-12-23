import Link from "next/link";
import type { Row } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { cx, formatDate } from "@/lib/util";
export const ORDER_STATUS: Record<string, [string, string]> = { pending: ["Not paid", "bg-line text-ink"], processing: ["Waiting for the bank", "bg-[#fff3c9] text-ink"], paid: ["Paid", "bg-mint text-leaf"], failed: ["Payment failed", "bg-[#ffe9e5] text-brick"], cancelled: ["Cancelled", "bg-line text-ink"], refunded: ["Refunded", "bg-line text-ink"], partially_refunded: ["Partly refunded", "bg-[#fff3c9] text-ink"], disputed: ["Disputed", "bg-[#ffe9e5] text-brick"] };
export function StatusTag({ status, map = ORDER_STATUS }: { status: string; map?: Record<string, [string, string]> }) { const [l, c] = map[status] ?? [status, "bg-line text-ink"]; return <span className={cx("inline-block whitespace-nowrap rounded px-2 py-0.5 text-[.8125rem] font-bold", c)}>{l}</span>; }
export function OrderRow({ o }: { o: Row }) {
  return (
    <li className="border-t border-line"><Link href={`/account/orders/${o.id}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 py-4 sm:grid-cols-[8rem_1fr_auto_6rem]">
      <span><span className="font-bold text-ink group-hover:text-cobalt">{o.number}</span><span className="block text-sm text-muted">{formatDate(o.created_at)}</span></span>
      <span className="order-3 col-span-2 truncate text-muted sm:order-none sm:col-span-1">{(o.items ?? []).map((i: { name: string }) => i.name).join(", ")}</span><StatusTag status={o.status} /><span className="hidden text-right font-bold text-ink sm:block">{formatMoney(o.total_minor, o.currency.trim())}</span></Link></li>
  );
}
