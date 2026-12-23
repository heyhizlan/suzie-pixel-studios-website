import { notFound, redirect } from "next/navigation";
import { demoAllowed, env } from "@/server/env";
import { one } from "@/server/db";
import { sendDemoEvent, type DemoOutcome } from "@/server/payments/demo";
import { formatMoney } from "@/lib/money";
export const metadata = { title: "Demo payment", robots: { index: false } };
const OUTCOMES: [DemoOutcome, string][] = [["paid", "Pay successfully"], ["failed", "Card declined"], ["delayed", "Bank transfer, confirm later"], ["expired", "Let the session expire"]];
export default async function DemoCheckout({ params, searchParams }: { params: Promise<{ session: string }>; searchParams: Promise<{ declined?: string }> }) {
  if (!demoAllowed() || env.stripe().mode !== "demo") notFound();
  const { session } = await params, p = await one("select p.*, o.number, o.id as oid, o.status as ostatus from payments p join orders o on o.id = p.order_id where p.checkout_session_id = $1", [session]);
  if (!p) notFound();
  async function act(f: FormData) {
    "use server";
    if (!demoAllowed()) notFound();
    const outcome = String(f.get("outcome")) as DemoOutcome;
    if (!OUTCOMES.some(([o]) => o === outcome)) notFound();
    const r = await sendDemoEvent(session, outcome);
    if (!r.ok) throw new Error(`The webhook answered ${r.status}`);
    redirect(outcome === "failed" ? `/dev/checkout/${session}?declined=1` : outcome === "expired" ? "/cart?cancelled=1" : `/checkout/success?order=${p!.oid}`);
  }
  return <div className="mx-auto max-w-md rounded-2xl border border-line p-7"><p className="font-semibold text-brick">Simulated payment page. No money moves.</p><h1 className="mt-2 text-3xl">Order {p.number}</h1><p className="mt-1 text-2xl font-bold text-ink">{formatMoney(p.amount_minor, p.currency.trim())}</p>{(await searchParams).declined && <p role="alert" className="mt-4 rounded-lg bg-[#ffe9e5] px-4 py-3 font-semibold text-ink">Your card was declined. Try again.</p>}<p className="mt-4 text-muted">Each button sends a signed, Stripe-shaped event to the real webhook.</p><form action={act} className="mt-5 grid gap-2.5">{OUTCOMES.map(([o, l], i) => <button key={o} name="outcome" value={o} className={`btn ${i ? "btn-outline" : "btn-primary"}`}>{l}</button>)}</form></div>;
}
